#!/usr/bin/env python3
"""Check a DOP PR description against the limits in the dop-pr skill.

Usage: check-body.py [--title TITLE] [FILE]

Reads the PR body from FILE, or from stdin when FILE is omitted or "-".
Prints one line per finding (ERROR or WARN) and a final prose-word count.
Exits 1 if there is any ERROR, 0 otherwise. Standard library only.
"""
import argparse
import re
import sys

MAX_PROSE_WORDS = 200
# Soft target: above this the checker warns, so 200 reads as a ceiling.
SOFT_PROSE_WORDS = 150
MAX_DETAILS_BLOCKS = 1
MAX_DETAILS_WORDS = 200
MAX_TITLE_CHARS = 72

# Section headings the diff or Jira already covers. The platform PR template's
# own headings (Stories/Links, Notes, README updates) and Testing are fine.
PADDING_HEADINGS = {
    "summary", "overview", "background", "context", "objective", "changes",
    "considerations", "decisions", "limitations", "next steps", "future work",
}

HTML_OK = {"details", "summary", "br", "img", "kbd", "code", "a", "sub", "sup"}
FENCE = re.compile(r"^```.*?^```", re.S | re.M)
DETAILS = re.compile(r"<details\b.*?</details>", re.S | re.I)
HTML_COMMENT = re.compile(r"<!--.*?-->", re.S)
CHECKBOX_ITEM = re.compile(r"^[ \t]*(?:[-*][ \t]*)+\[[ xX]\]", re.M)
MAX_VISIBLE_CHECKBOXES = 3
IMAGE = re.compile(r"!\[[^\]]*\]\([^)]*\)|<img\b[^>]*>", re.I)
LINK = re.compile(r"\[([^\]]+)\]\([^)]*\)")
BARE_URL = re.compile(r"https?://\S+")
CHECKBOX = re.compile(r"^[ \t]*(?:[-*][ \t]*)+\[[ xX]\].*(?:\n[ \t]+\S.*)*", re.M)
HEADING = re.compile(r"^#{1,6}\s*(.*?)\s*:?\s*$", re.M)
INLINE_CODE = re.compile(r"`[^`\n]*`")
PLACEHOLDER = re.compile(r"\bTODO\b|\bTBD\b|\bFIXME\b|\bDOP-N+\b|\bDOP-0000\b")
TAG = re.compile(r"<(/?)([A-Za-z][\w-]*)([^>]*)>")


def words(text):
    return len(re.findall(r"\S+", text))


def prose(text):
    """Return the text a reviewer has to read, minus links, code, and boilerplate."""
    text = HTML_COMMENT.sub("", text)
    text = DETAILS.sub("", text)
    text = FENCE.sub("", text)
    text = text.replace("|", " ")
    text = IMAGE.sub("", text)
    text = LINK.sub(r"\1", text)
    text = BARE_URL.sub("", text)
    text = CHECKBOX.sub("", text)
    text = HEADING.sub("", text)
    return text


def testing_section(text):
    match = re.search(r"^#{1,6}\s*testing\b.*?$(.*?)(?=^#{1,6}\s|\Z)", text, re.S | re.M | re.I)
    return match.group(1) if match else None


def check(body, title=None):
    body = body.replace("\r\n", "\n")
    findings = []

    if title is not None:
        if not re.match(r"^DOP-\d+: \S", title):
            findings.append(("ERROR", "title must look like 'DOP-1234: verb phrase'"))
        if len(title) > MAX_TITLE_CHARS:
            findings.append(("ERROR", f"title is {len(title)} chars (limit {MAX_TITLE_CHARS})"))

    count = words(prose(body))
    if count > MAX_PROSE_WORDS:
        findings.append(("ERROR", f"{count} prose words (limit {MAX_PROSE_WORDS}); cut, or split the PR"))
    elif count > SOFT_PROSE_WORDS:
        findings.append(("WARN", f"{count} prose words; the limit is {MAX_PROSE_WORDS} but aim for {SOFT_PROSE_WORDS} or fewer"))

    blocks = DETAILS.findall(body)
    if len(blocks) > MAX_DETAILS_BLOCKS:
        findings.append(("ERROR", f"{len(blocks)} <details> blocks (limit {MAX_DETAILS_BLOCKS})"))
    for block in blocks:
        n = words(HEADING.sub("", CHECKBOX.sub("", FENCE.sub("", block))))
        if n > MAX_DETAILS_WORDS:
            findings.append(("ERROR", f"<details> block has {n} words (limit {MAX_DETAILS_WORDS})"))

    outside = DETAILS.sub("", HTML_COMMENT.sub("", body))
    boxes = len(CHECKBOX_ITEM.findall(outside))
    if boxes > MAX_VISIBLE_CHECKBOXES:
        findings.append(("ERROR", f"{boxes} checklist lines are visible (limit {MAX_VISIBLE_CHECKBOXES}); collapse them in the <details> block"))
    for row in re.findall(r"^\|.*\|[ \t]*$", outside, re.M):
        cells = [c.strip() for c in row.strip().strip("|").split("|")]
        if not set("".join(cells)) <= set("-: ") and sum(c == "" for c in cells) >= 2:
            findings.append(("WARN", "table has empty cells; fill it in or drop it"))
            break

    visible = INLINE_CODE.sub("", FENCE.sub("", HTML_COMMENT.sub("", body)))
    if PLACEHOLDER.search(visible):
        findings.append(("ERROR", "placeholder left in body (TODO, TBD, DOP-NNNN)"))
    for m in TAG.finditer(visible):
        name = m.group(2).lower()
        if name not in HTML_OK and "=" not in m.group(3):
            findings.append(("ERROR", f"placeholder-looking tag <{m.group(2)}> left in body"))
            break

    # The Testing section is optional. When present it must carry evidence.
    testing = testing_section(body)
    if testing is not None:
        has_evidence = (
            re.search(r"https?://", testing)
            or "```" in testing
            or re.search(r"not verified|pending", testing, re.I)
        )
        if not has_evidence:
            if re.fullmatch(r"\W*(n/?a|none|no (runtime|behaviou?r) change)\W*", testing.strip(), re.I):
                findings.append(("WARN", "Testing section is filler; omit it when there is nothing to show running"))
            else:
                findings.append(("ERROR", "Testing has no link, command, 'Pending', or 'Not verified'"))
        if re.search(r"\b\d+\s+tests?\s+pass|typecheck|\blint\b|\btests? pass", testing, re.I) and not re.search(r"https?://", testing):
            findings.append(("WARN", "Testing cites unit tests, typecheck, or lint with no link to a real run; CI already shows those"))

    if not re.search(r"review focus", body, re.I):
        findings.append(("WARN", "no 'Review focus' line; only tiny PRs (3 files or fewer, 30 changed lines or fewer) may skip it"))

    for heading in HEADING.findall(body):
        if heading.strip("*_ ").lower() in PADDING_HEADINGS:
            findings.append(("WARN", f"heading '{heading.strip()}' usually repeats the diff or Jira; cut it or fold it into Notes"))

    wrapped = re.search(r"^(?![-*>#|\s]|\d+\.).{60,}[^.:!?)\]`]\n(?![-*>#|\s]|\d+\.)[a-z]", FENCE.sub("", DETAILS.sub("", HTML_COMMENT.sub("", body))), re.M)
    if wrapped:
        findings.append(("WARN", "possible hard-wrapped paragraph; keep each paragraph on one line"))

    return count, findings


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("file", nargs="?", default="-")
    parser.add_argument("--title")
    args = parser.parse_args()

    body = sys.stdin.read() if args.file == "-" else open(args.file, encoding="utf-8").read()
    count, findings = check(body, args.title)

    for level, message in findings:
        print(f"{level}: {message}")
    print(f"prose_words={count} (limit {MAX_PROSE_WORDS})")
    sys.exit(1 if any(level == "ERROR" for level, _ in findings) else 0)


if __name__ == "__main__":
    main()
