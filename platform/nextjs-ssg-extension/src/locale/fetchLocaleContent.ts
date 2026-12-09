import fs from 'node:fs/promises';
import path from 'node:path';
import AdmZip from 'adm-zip';

export const LOCALE_TOC_PATH = 'table-of-contents/toc.json';

export const getLocaleRepo = (locale: string): string => `10gen/docs-mdx-${locale}`;

export const fetchLocaleContent = async ({
	locale,
	scope,
	token,
	destDir,
	ref = 'main',
}: {
	locale: string;
	scope: string;
	token: string;
	destDir: string;
	ref?: string;
}): Promise<{
	repo: string;
	ref: string;
	fileCount: number;
	tocJson: string | null;
}> => {
	const repo = getLocaleRepo(locale);
	// GitHub's /tarball/ endpoint returns a gzipped tar that AdmZip cannot read;
	// /zipball/ returns a zip wrapped in one `<owner>-<repo>-<sha>/` directory.
	const url = `https://api.github.com/repos/${repo}/zipball/${ref}`;
	const response = await fetch(url, {
		headers: { Authorization: `Bearer ${token}` },
	});
	if (!response.ok) {
		throw new Error(
			`Failed to download ${repo} (${response.status} ${response.statusText}) for scope "${scope}" from ${url}`,
		);
	}
	const archive = Buffer.from(await response.arrayBuffer());

	const marker = `content-mdx/${scope}/`;
	const scopeDir = path.resolve(destDir, scope);
	const entries: { relativePath: string; data: Buffer }[] = [];
	let tocJson: string | null = null;

	for (const entry of new AdmZip(archive).getEntries()) {
		if (entry.isDirectory) continue;
		// The zipball wraps everything in a single top-level directory, so match
		// the scope only at the root of the tree, not anywhere in the path.
		const segments = entry.entryName.split('/');
		if (segments.length < 2) continue;
		const withoutTopLevel = segments.slice(1).join('/');
		if (withoutTopLevel === LOCALE_TOC_PATH) {
			tocJson = entry.getData().toString('utf-8');
			continue;
		}
		if (!withoutTopLevel.startsWith(marker)) continue;
		const relativePath = withoutTopLevel.slice(marker.length);
		if (!relativePath) continue;
		entries.push({ relativePath, data: entry.getData() });
	}

	if (entries.length === 0) {
		throw new Error(`Found no files for scope "${scope}" in ${repo}`);
	}

	// Drop any pre-existing content in the scope directory so stale English MDX
	// (or pages deleted from the locale repo) cannot survive into a locale build.
	await fs.rm(scopeDir, { recursive: true, force: true });

	let fileCount = 0;
	for (const { relativePath, data } of entries) {
		const destPath = path.resolve(scopeDir, relativePath);
		if (!destPath.startsWith(`${scopeDir}${path.sep}`)) {
			throw new Error(
				`Refusing to write "${relativePath}" outside scope "${scope}"`,
			);
		}
		await fs.mkdir(path.dirname(destPath), { recursive: true });
		await fs.writeFile(destPath, data);
		fileCount += 1;
	}

	return { repo, ref, fileCount, tocJson };
};
