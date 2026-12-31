# Improving machine translations for a language: measure first

Use this process when native speakers report recurring problems in one language's machine translations. It turns their feedback into something you can count, so you can fix the problem in the prompt and prove the fix worked without breaking anything else. The steps work for any language and any kind of error.

Part 1 is a one-screen summary. Part 2 has the detail a teammate or an AI agent needs to follow the process exactly. Notes marked **Example** show what each step looked like in the first use of this process, for Brazilian Portuguese (pt-br) in December 2026 (DOP-7561).

## Part 1: At a glance

![The four stages, the work that is often repeated inside each one, and the loop from native review back to the start](eval-process.png)

| Stage | The question it answers | Done when |
|---|---|---|
| 1. Build and check the judge | Can a model find the errors your native reviewer found? | It finds most of the reviewer's errors (about 80% is enough) and flags almost nothing on a page the reviewer found clean. |
| 2. Measure where you are | How many of those errors do today's translations have? | Several runs of the current prompt, plus the live site, are scored, and a written success target is agreed. |
| 3. Change the prompt | Can rules in the prompt fix the most common error? | The rules are written and reviewed, other languages' prompts are unchanged, and fresh runs are scored. |
| 4. Compare and decide | Did it work without breaking anything else? | Every point of the success target is checked, and the result is accepted or sent back to stage 3. |

**Five rules**

1. Write the success target before the new run, with numbers, so the result cannot move the goalposts.
2. Decide on error counts, not percentage scores. A percentage averages pages equally, so a short page weighs as much as a long one.
3. Say what a paid run will cost and get a yes before starting it.
4. A judge that finds about 80% of a native reviewer's errors is good enough to compare two prompts. Do not tune it toward 100%.
5. Native reviewers have the final word. The judge tells you whether a change helped; people tell you whether the translation is right.

## Part 2: In detail

### Words used in this guide

| Word | Meaning |
|---|---|
| Judge | A language model, different from the one that translates, that reads the English page and the translation and reports problems. You set one judge model (`judge:` in the suite file), and it is asked two ways: the **general judge** checks meaning and fluency for every language, and the **review judge** looks for the error types you define for your language. |
| Scorer | Code that runs for each page during an eval and records numbers in Braintrust. A judge-based scorer calls the judge. |
| Suite | A YAML file that sets the pages, locales, translators, judge and number of repeats. Write one suite per setup you want to compare. |
| Run | One fresh translation of every page in the suite, followed by scoring. Each translator runs once per repeat, so one translator with `repeats: 3` makes three runs. |
| Experiment | The Braintrust record of one run: one row per page, with scores and fields. |
| Flagged error | One error the judge reported and at least 2 of its 3 attempts agreed on. |
| Production baseline | The translations on the live site today, scored the same way for comparison. |
| Hold-out set | Part of the native reviewer's comments kept aside while writing the judge's instructions, to test it fairly afterward. |
| Glossary | The shared list of terms and their approved translations for every language, in `platform/tools/translation-service/src/glossary.json`. The translator receives the terms that appear in each batch. For Spanish, a scorer also checks they were used. |

### Stage 1: Build and check the judge

**Goal:** a judge that finds the errors your native reviewer cares about, proven against that reviewer's own comments before you trust its numbers.

**Steps**

1. Sort the reviewer's comments into a small set of error types, each with a one-line definition. Add one type for going too far (for example, a fix applied where it does not belong), so stage 4 can catch a rule that overcorrects.
2. Write the judge's instructions: the types, a short definition of each, and invented examples. Do not copy the reviewer's sentences into the instructions. A copied hold-out sentence makes the hold-out test worthless, and a copied dev sentence makes the dev result look better than it is.
3. Turn the reviewer's comments into an answer key: page, line, error type, and whether the comment is in the dev set or the hold-out set. Keep about a third aside as the hold-out set. Add test pages that check the judge from other sides:
   - one or more reviewed pages with the reviewer's fixes applied (the judge should stop flagging those lines);
   - a page the reviewer found clean (the judge should flag almost nothing);
   - that clean page with the "going too far" error planted in it (the judge should flag it);
   - new sentences that repeat each error in other wording (the judge should catch the pattern, not memorize lines).
4. Run the judge 3 times on every test page, keep only findings that at least 2 attempts agree on, and compare with the answer key.
5. Revise the instructions and the answer key, and repeat, until the judge finds about 80% of the reviewer's errors and very little on the clean page.

**Cost:** writing the judge and the answer key is free. Each check run is paid: one judge call per test page per attempt.

**Done when:** the judge meets the bar in step 5, including on the hold-out set.

**Example:** the pt-br review had 61 comments on 7 of 8 pages; the eighth page had none and became the clean page. The comments gave five error types (missing article, missing type noun such as "o estágio $match", English word order, an operator name used as a verb, and inconsistent form of address), and we added a sixth for going too far (an article added where it does not belong). The judge found 49 of 61 errors on the exact line and 51 within 2 lines, 18 of 19 in the hold-out set, 3 findings on the clean page and 5 of 8 planted errors. Each check run was 16 test pages × 3 attempts = 48 judge calls. The Portuguese instructions quote five dev-set comments as examples, so the dev result is slightly flattering; the hold-out result is the fair one.

**Common reasons to go back**

- **A script is not enough.** Pattern matching caught only about half the pt-br errors once they were reworded. A judge generalizes; validate it instead of avoiding it.
- **Overlapping error types.** If the judge often finds the error but picks the wrong type, check the answer key before blaming the judge, then sharpen the two definitions. If two types still blur, report them together and keep the separate labels underneath.
- **Chasing the last misses.** Stop at about 80%. Tuning a judge to its own test set makes the test meaningless.

**Pitfalls**

- Once you have looked at the hold-out comments while revising, they no longer test anything.
- Check each reported miss against the page. Some will be mistakes in the answer key.

### Stage 2: Measure where you are

**Goal:** know the current error count before changing anything, and agree in writing what success looks like.

**Steps**

1. Write a suite for the current prompt, with the production baseline turned on:

   ```yaml
   name: <language>-<pages>-baseline   # one name per setup
   project: manual/manual
   pages: pages/manual.txt
   locales: [<language>]
   judge: <judge model>                # must differ from the translator
   repeats: 3                          # three fresh translations
   production_baseline: true           # also score the live site once
   translators:
     - { backend: <backend>, model: <translator model> }
   ```

2. Save it in `platform/tools/translation-evals/suites/`, then check the plan without spending anything: `pnpm suite --config suites/<file>.yaml --dry-run`.
3. Run it: `pnpm suite --config suites/<file>.yaml`. Each run becomes one Braintrust experiment. The suite prints each experiment's name when it finishes; write the names down, because they are how you find the runs again in stage 4.
4. Add up flagged errors across all pages for each run, overall and per error type (Appendix C). Compare the runs with each other to see how much results move on their own.
5. Write the success target (Appendix D) and get it agreed before stage 3.

**Cost:** paid. Each run translates every page and calls the review judge 3 times per page, plus the general judge once per page. The production baseline adds judge calls but no translation. The dry run is free.

**Done when:** all runs and the production baseline are scored, and the target is written down and agreed.

**Example:** 126, 126 and 129 flagged errors on the three pt-br runs (about 2% variation) and 121 on the live site.

**Common reasons to go back**

- **The percentage misleads.** Two pt-br runs with the same 126 errors scored 71.65% and 68.76%. Make every decision on counts.
- **Early estimates were wrong.** Variation and the gap to production first read from the percentage were 11% and 15–25%; counts showed about 2% and 5%. Recount from counts before setting the target.
- **The numbers are hard to read.** Put the counts on every page row (Appendix C) so they can be filtered and added up.
- **A field nobody uses.** Remove any number that does not help someone decide. A "share of clean lines" score was dropped because it read about 95% on every run.

**Pitfalls**

- Use a suite for every run you plan to compare. A suite restores the original English content before each run; running the stages by hand can leave the previous run's translation in place and contaminate the next one.
- Port 3000 must be free; the suite serves the docs site there.

### Stage 3: Change the prompt

**Goal:** add rules for the language that fix the most common error, without changing any other language's prompt.

**Steps**

1. Write the rules in your language's list in `platform/tools/translation-service/src/backends/llm/locale-prompts.ts` (for example `JAPANESE_LANGUAGE_RULES`; empty lists are waiting for Japanese, Korean and Mandarin). The lookup `LANGUAGE_RULES_BY_LOCALE` in `prompt.ts` adds the list to the start of every request for that language, before the glossary instructions.
2. Have the rules reviewed twice, independently: once for the language, once for ways the rules could break the output (placeholders, headings, code). Check every claim a reviewer makes against the glossary and the code before acting on it.
3. Add tests that pin every other language's prompt byte for byte, so the change cannot leak.
4. Copy the stage 2 suite, change only the `name` (for example add `-rules-v1`) and turn the production baseline off; production does not change between runs.
5. Before the paid run, confirm the English source pages are clean English, then run the suite.

**Cost:** writing and reviewing the rules is free. The run costs the same as stage 2 without the production baseline.

**Done when:** the rules are in the translation service you run from, tests pass, and fresh runs are scored.

**Example:** eleven Portuguese rules, mostly about articles before product names and code. The run took about 30 minutes.

**Common reasons to go back**

- **A reviewer finds a rule that cannot work.** For pt-br, a rule about product names could never apply, because names like "MongoDB Atlas" reach the model as one protected token.
- **A rule conflicts with the glossary.** Check every example in your rules against the glossary for your language.
- **A rule breaks the output.** For pt-br, adding a letter to a protected token ("Atlas" + "s") silently came back as "Atlass", so a rule was added to never change placeholders.
- **An interrupted run.** If a paid run stops partway, restart every run from scratch so none mixes old and new translations.

**Pitfalls**

- Batches without glossary terms get no glossary instructions, so rules placed inside the glossary block never reach them. That is why language rules have their own place in the request.
- Product names, code and link text reach the model as placeholders such as `__PROT1__`. Rules must tell the model to read a placeholder as the word it replaces and never change it.
- Check what the judge counts as an error before writing a rule. For pt-br, headings stayed without added articles because the judge flags those.

### Stage 4: Compare and decide

**Goal:** check the new runs against every point of the success target, and accept or go back.

**Steps**

1. Add up flagged errors per run and per error type for the new runs, and compare with stage 2 (Appendix C).
2. Check that no other score fell below the lowest of the stage 2 runs, and that no single page got much worse.
3. Check the output for mistakes the rules could cause: leftover or altered placeholders (`__PROT1__`), product names joined to other words, grammar the rules touched. There is no script for this in the repo; search the translated files or read the pages.
4. Investigate anything that got worse before deciding. Look at individual words and pages, not just the totals.
5. Accept, or go back to stage 3 with what you learned. Then send the new translations to native speakers; their comments start the next round.

**Cost:** free. Everything is read from Braintrust and the saved output.

**Done when:** every point of the target has a pass or fail, and the decision is recorded.

**Example:** pt-br went from 126 / 126 / 129 to 82 / 87 / 83 flagged errors. Missing articles fell from about 65 to 24; missing type nouns did not change and were left for native review.

**Common reasons to go back**

- **A small dip somewhere else.** For pt-br (before the glossary scores were limited to Spanish), the glossary score fell slightly (about 238 to 244 wrong out of about 2,031 term uses per run). Word by word, it was natural wording ("saber mais" rather than the glossary's "aprender mais") and plurals the check does not recognize, not meaning errors, so it was accepted.
- **The comparison lives only in a chat.** Save each experiment's totals in its Braintrust metadata, so the comparison sits next to the runs.

### Appendix A: What you write for a new language, and what you reuse

| Write for your language | Reuse as it is |
|---|---|
| A native review of translated pages | The suite runner and every pipeline stage |
| Your error types and the judge's instructions (for Portuguese, `src/eval/pt-br-review/prompt.ts`) | The judge mechanics: 3 attempts, majority vote, errors per 1,000 characters (`src/eval/pt-br-review/judge.ts`) |
| The answer key (one entry per comment: `n`, `category`, `split`, `page`, `line`, the translated text and the suggestion) and reworded sentences, in the format of `accuracy-check/fixtures/reviewer-comments.json` and `variants.json` on the reference branch | The row fields and Braintrust wiring (`src/eval/pt-br-review/page-fields.ts`, `src/eval/scorers/index.ts`) |
| Your language rules (your list in `locale-prompts.ts`) | The single rule lookup and the tests that pin other languages' prompts |
| Your suite files and success target | The general scores, as the "nothing else got worse" check |
| Output checks that suit your language (none exist in the repo yet) | The accuracy-check scripts in the reference branch [`dop-7561-pt-review-fixtures`](https://github.com/10gen/docs-mongodb-internal/tree/dop-7561-pt-review-fixtures/platform/tools/translation-evals/src/eval/pt-br-review/accuracy-check), which check the judge, not the translations |

The judge and scorer in the repo today are the Portuguese ones, in `src/eval/pt-br-review/`. For another language, change three things:

- **Names:** the scorer is `pt_review` and every row field and score starts with `pt_`. Give yours your language's prefix.
- **Language checks:** `REVIEW_LOCALE` in `page-fields.ts` limits the row fields and the scorer to pt-br. Widen it to your language.
- **Score scale:** the 0–1 score is `1 − errors per 1,000 characters ÷ 4` (`PT_REVIEW_DIVISOR` in `judge.ts`), chosen so Portuguese pages, at about 1 error per 1,000 characters, stay well above 0. If your language has more errors per page, raise it so scores are not stuck at 0. Decisions still use the counts.

The first language after Portuguese should also split the folder: move the shared mechanics (`judge.ts`, `page-fields.ts`) to `src/eval/review/`, and keep only the language's own instructions and accuracy check in `src/eval/<language>-review/`, so the shared code is not copied.

Scores built for one language stay off for the others until someone checks they fit. The glossary scores (`glossary_terms_used`, `terms_exact`, `terms_plural`) run for Spanish only: their word matching was written for Spanish endings and assumes spaces between words. Reviewing and adapting them is part of adding a language. Grammatical agreement is empty for languages without grammatical gender.

### Appendix B: Commands and cost

Run from `platform/tools/translation-evals`.

| Command | What it does | Cost |
|---|---|---|
| `pnpm suite --config suites/<file>.yaml --dry-run` | Shows the plan | Free |
| `pnpm suite --config suites/<file>.yaml` | Translates, serves, scrapes and scores every run | Paid |
| `pnpm exec tsx src/eval/pt-br-review/accuracy-check/fixtures-cli.ts [review branch]` | Builds the judge's test pages from the reviewed pages on a git branch and writes `data/pt-review/cases.json` | Free |
| `pnpm exec tsx src/eval/pt-br-review/accuracy-check/validate-cli.ts` | Shows how many test pages would be sent. Needs `cases.json` from the line above | Free |
| `pnpm exec tsx src/eval/pt-br-review/accuracy-check/validate-cli.ts --run` | Runs the judge on every test page 3 times and writes `data/pt-review/results-<judge model>.json` | Paid |
| `pnpm exec tsx src/eval/pt-br-review/accuracy-check/validate-cli.ts --rescore <results file>` | Reports a saved results file again | Free |

The last four commands exist only on the reference branch [`dop-7561-pt-review-fixtures`](https://github.com/10gen/docs-mongodb-internal/tree/dop-7561-pt-review-fixtures/platform/tools/translation-evals/src/eval/pt-br-review/accuracy-check), which is kept as a draft and never merged. They read the Portuguese answer key. `fixtures-cli.ts` reads the reviewed pages from `platform/tools/translation-evals/reviews/phase-1/` on the branch you pass (default `origin/portuguese-translation-review`).

Each run's `eval/judge-usage.json` totals the tokens and cost of every judge call in the run, review judge included, so you can check what a run cost. It is written when scoring finishes; it is not in the experiment metadata.

### Appendix C: Where the numbers are in Braintrust

All experiments are in the `docs-translations` project. Field names below are the Portuguese scorer's; a scorer for another language uses its own prefix.

- **Each page row:** `pt_flagged_errors`, `pt_flagged_errors_per_1000_chars`, `pt_summary` and `pt_findings` (one line per error: line number, type, quote and suggested fix). Add them as columns or filter on them.
- **Each page's scorer step** (open the row's trace): the count per error type, the character count and the full findings. Error types appear under their code names, for pt-br `missing_article`, `missing_classifier_noun` (missing type noun), `english_word_order`, `operator_as_verb`, `over_application` and `person_inconsistency`.
- **Each experiment's metadata:** any totals you saved.
- **Total flagged errors for one run** (Braintrust SQL):

  ```sql
  SELECT SUM(CAST(json_extract_string(metadata, '$.pt_review.flagged_errors') AS INTEGER))
  FROM experiment('<experiment id>')
  WHERE span_attributes.name = 'pt_review'
  ```

### Appendix D: Success target template

Fill this in and get it agreed before stage 3. The pt-br values are shown as an example.

1. Flagged errors across all pages fall by at least ___% (pt-br: 25%, from about 127 to 96 or fewer).
2. The error type you are targeting falls to ___ or fewer (pt-br: missing article and type noun together, from about 105 to 66).
3. No other error type gets worse, and "going too far" errors stay near zero.
4. No other score falls below the lowest of the stage 2 runs.
5. No page is more than 25% worse and also worse by at least 2 errors.
6. Every other language's prompt stays byte for byte the same.
7. Native speakers review the new translations.

### Appendix E: Mistakes to avoid

| Mistake | How to avoid it |
|---|---|
| Reading variation or a comparison from the percentage score | Recount from flagged-error counts; for pt-br, 11% variation became about 2% |
| Removing a field in one place but not another | Check the experiment in Braintrust after the change, not just the code |
| Counting the judge's extra findings as things the reviewer said | Match each one against the reviewer's comments before reporting it |
| Adopting a new score on paper | Compute it on real results first; a candidate that reads the same everywhere tells you nothing |
| Moving rules to a new place in the prompt and assuming nothing changes | Have the move reviewed; a rule can depend on the text around it |
