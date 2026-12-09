import path from "node:path";
import fs from "node:fs/promises";
import type { ConfigEnvironmentVariables } from "./util/configEnvironment";
import type { StaticEnvVars } from "./util/assertDbEnvVars";
import type { BuildRunner, BuildUtils } from "./util/buildUtils";
import { updateConfig } from "./contentMetadata/config";
import { findAllContentPaths } from "./contentMetadata/findContentPaths";
import type { Environments } from "./util/databaseConnection/types";
import { getParser } from "./github/getParser";
import {
	getParserVersion,
	runPrebuildModules,
} from "./parse/runModules";
import {
	getAllProjectNames,
	type ProjectNames,
} from "./contentMetadata/readSnootyToml";
import { loadVersioningFromCheckout } from "./contentMetadata/loadVersioningFromCheckout";
import {
	processContentMetadata,
	type AllContentData,
} from "./contentMetadata/processContentMetadata";
import { getRepoPaths } from "./paths";
import { buildUnifiedTOC } from "./util/buildTOC/generateJSON";
import { buildPrefixList } from "./prefix-map/buildPrefixList";
import { getDirNameToPrefix } from "./prefix-map/mapFilesToUrlPaths";
import { runMdxConversionForContentPaths } from "./parse/runMdxConversion";
import { resolvePathsToBuild } from "./util/resolvePathsToBuild";
import { APP_DIR } from "./constants";
import { isLocaleBuild, shouldPublishArtifacts } from "./handleEnvs";
import { logDiskMetrics } from "./util/diskMetrics";
import {
	fetchLocaleContent,
	LOCALE_TOC_PATH,
} from "./locale/fetchLocaleContent";

const TOML_SEARCH_MAX_DEPTH = 5;

export const createAllContentData = (): AllContentData => ({
	docsetsByProject: {},
	pathsToBuild: [],
	docsPaths: {},
});

/** The locale content to fetch instead of parsing RST, or null for an English
 *  build. `scope` is the top-level content directory, which the locale repo
 *  mirrors (`content-mdx/<scope>/...`). */
export const resolveLocaleScope = (config: {
	DOCS_PROJECT?: string;
	DOCS_LOCALE?: string;
}): { locale: string; scope: string } | null => {
	if (!isLocaleBuild(config.DOCS_LOCALE)) return null;
	const locale = config.DOCS_LOCALE as string;
	if (!config.DOCS_PROJECT) {
		throw new Error(
			`DOCS_LOCALE is set to "${locale}" but DOCS_PROJECT is missing; a locale build needs DOCS_PROJECT to resolve the content scope.`,
		);
	}
	return { locale, scope: config.DOCS_PROJECT.split("/")[0] };
};

export type LocaleToc = {
	locale: string;
	json: string | null;
	source: string;
};

// build-toc.sh keeps data.copied.ts when it starts with this line.
export const localeTocHeader = (locale: string) =>
	`// Auto-generated from toc.json (locale build: ${locale})`;

const writeTocModule = async (
	tocDataDir: string,
	tocJsonContent: string,
	locale: string | undefined,
) => {
	await fs.mkdir(tocDataDir, { recursive: true });
	const outputPath = path.join(tocDataDir, "data.copied.ts");
	const header = locale
		? localeTocHeader(locale)
		: "// Auto-generated from toc.json";
	// TypeScript rejects a line break before `as`, so a trailing newline in
	// toc.json would make the module unparseable.
	const tsContent = `${header}\nexport const tocData = ${tocJsonContent.trimEnd()} as const;\n`;
	await fs.writeFile(outputPath, tsContent, "utf-8");
	return outputPath;
};

// A malformed locale TOC fails the build instead of falling back: it means the
// translation job is broken, and an English fallback would hide that.
export const writeTocData = async ({
	run,
	tableOfContentsCWD,
	tocDataDir,
	localeToc,
}: {
	run: BuildRunner;
	tableOfContentsCWD: string;
	tocDataDir: string;
	localeToc?: LocaleToc;
}): Promise<void> => {
	if (localeToc?.json != null) {
		let parsed: unknown;
		try {
			parsed = JSON.parse(localeToc.json);
		} catch (error) {
			throw new Error(
				`${LOCALE_TOC_PATH} in ${localeToc.source} is not valid JSON: ${(error as Error).message}`,
			);
		}
		if (!Array.isArray(parsed) || parsed.length === 0) {
			throw new Error(
				`${LOCALE_TOC_PATH} in ${localeToc.source} is not a non-empty array of TOC entries`,
			);
		}
		const outputPath = await writeTocModule(
			tocDataDir,
			localeToc.json,
			localeToc.locale,
		);
		console.log(
			`[ssg-extension] Wrote ${outputPath} from the translated TOC in ${localeToc.source}`,
		);
		return;
	}

	if (localeToc) {
		console.warn(
			`[ssg-extension] WARNING: ${localeToc.source} has no ${LOCALE_TOC_PATH}; falling back to the English TOC built from the monorepo. Sidebar, breadcrumb and previous/next labels will be in English.`,
		);
	}

	await buildUnifiedTOC({ run, tableOfContentsCWD });

	try {
		const tocJsonPath = path.join(tableOfContentsCWD, "output", "toc.json");
		const tocJsonContent = await fs.readFile(tocJsonPath, "utf-8");
		const outputPath = await writeTocModule(
			tocDataDir,
			tocJsonContent,
			localeToc?.locale,
		);
		console.log(`[ssg-extension] Successfully created ${outputPath}`);
	} catch (error) {
		// English builds are rebuilt again by docs-site's postinstall; a locale
		// build skips that rebuild, so a failure here must not pass silently.
		if (localeToc) {
			throw new Error(
				`[ssg-extension] Failed to write the English fallback TOC for ${localeToc.source}: ${(error as Error).message}`,
			);
		}
		console.error("[ssg-extension] Error creating tocData export:", error);
	}
};

/** Parses content, converts it to MDX, and writes the prefix maps and TOC
 *  that docs-site's `next build` reads. Mutates `configEnvironment` and
 *  `allContentData` in place. */
export const prepare = async ({
	configEnvironment,
	dbEnvVars,
	utils,
	allContentData,
}: {
	configEnvironment: ConfigEnvironmentVariables;
	dbEnvVars: StaticEnvVars;
	utils: BuildUtils;
	allContentData: AllContentData;
}) => {
	if (!process.env.BUILD_START_TIME) {
		process.env.BUILD_START_TIME = Date.now().toString();
	}

	await logDiskMetrics(
		"onPreBuild:start",
		"build start, before any content work",
	);

	await updateConfig({ configEnvironment, dbEnvVars });

	const localeScope = resolveLocaleScope(configEnvironment);

	const parserVersion = await getParserVersion({
		buildEnvironment: configEnvironment.ENV as string,
		dbEnvVars,
	});

	const { contentDir } = getRepoPaths(undefined, APP_DIR);
	const contentDirectories = await findAllContentPaths(
		contentDir,
		TOML_SEARCH_MAX_DEPTH,
		contentDir,
	);

	if (!contentDirectories.length) {
		console.warn("No snooty.toml files found");
	} else {
		console.log(`Found ${contentDirectories.length} snooty.toml files`);
	}

	let localeToc: LocaleToc | undefined;
	if (localeScope) {
		const token = process.env.DOCS_MDX_REPO_TOKEN;
		if (!token) {
			throw new Error(
				`DOCS_MDX_REPO_TOKEN is missing; a locale build ("${localeScope.locale}") must fetch translated MDX from the locale repo.`,
			);
		}
		const { mdxOutputDir } = getRepoPaths(undefined, APP_DIR);
		const { repo, ref, fileCount, tocJson } = await fetchLocaleContent({
			locale: localeScope.locale,
			scope: localeScope.scope,
			token,
			destDir: mdxOutputDir,
		});
		console.log(
			`[ssg-extension] Fetched ${fileCount} MDX file(s) from ${repo}@${ref} for locale "${localeScope.locale}" (scope "${localeScope.scope}")`,
		);
		localeToc = {
			locale: localeScope.locale,
			json: tocJson,
			source: `${repo}@${ref}`,
		};
	} else {
		await getParser({
			run: utils.run,
			cache: utils.cache,
			expectedParserVersion: parserVersion,
			environment: configEnvironment.ENV as Environments,
		});

		await logDiskMetrics(
			"onPreBuild:after-parser",
			"parser fetched and cached",
		);
	}

	const projectNames: ProjectNames =
		await getAllProjectNames(contentDirectories);
	console.log("Retrieved all project names for content paths");

	allContentData.docsetsByProject = await loadVersioningFromCheckout({
		run: utils.run,
	});

	Object.assign(
		allContentData,
		await processContentMetadata({
			projectNames,
			docsetsByProject: allContentData.docsetsByProject,
			clearCache: false,
		}),
	);

	await resolvePathsToBuild({
		contentDirectories,
		allContentData,
		run: utils.run,
	});

	await logDiskMetrics(
		"onPreBuild:after-metadata",
		`content metadata processed; ${allContentData.pathsToBuild.length} content path(s) queued`,
	);

	if (allContentData.pathsToBuild) {
		if (!localeScope) {
			await runPrebuildModules({
				netlifyPluginUtils: utils,
				allContentData,
				docsetsByProject: allContentData.docsetsByProject,
				branchName: configEnvironment.BRANCH as string,
				prId: configEnvironment.REVIEW_ID
					? Number.parseInt(configEnvironment.REVIEW_ID, 10)
					: undefined,
				shouldRunPersistence: shouldPublishArtifacts(configEnvironment),
			});

			await logDiskMetrics(
				"onPreBuild:after-prebuild-modules",
				`prebuild modules ran for ${allContentData.pathsToBuild.length} path(s)`,
			);

			const { mdxOutputDir: mdxOutputPath } = getRepoPaths(undefined, APP_DIR);
			await runMdxConversionForContentPaths({
				allContentData,
				mdxOutputPath,
			});

			await logDiskMetrics(
				"onPreBuild:after-mdx-conversion",
				"AST→MDX conversion complete",
			);
		}

		const { generatedDir } = getRepoPaths(undefined, APP_DIR);
		await fs.mkdir(generatedDir, { recursive: true });

		const sortedProjectPrefixes = buildPrefixList(allContentData);
		await fs.writeFile(
			path.join(generatedDir, "prefix-map.json"),
			JSON.stringify(sortedProjectPrefixes, null, 2),
		);
		console.log(
			"[ssg-extension] prefix-map.json written:",
			sortedProjectPrefixes,
		);

		const dirNameToPrefix = getDirNameToPrefix(allContentData);
		await fs.writeFile(
			path.join(generatedDir, "dir-name-to-prefix.json"),
			JSON.stringify(dirNameToPrefix, null, 2),
		);
		console.log(
			"[ssg-extension] dir-name-to-prefix.json written:",
			Object.keys(dirNameToPrefix).length,
			"entries",
		);
	}

	const { absoluteContentPath, tocDataDir } = getRepoPaths(
		undefined,
		APP_DIR,
	);
	await writeTocData({
		run: utils.run,
		tableOfContentsCWD: absoluteContentPath("table-of-contents"),
		tocDataDir,
		localeToc,
	});

	await logDiskMetrics(
		"onPreBuild:after-toc",
		localeToc?.json != null
			? "translated TOC data written"
			: "unified TOC built and toc data written",
	);
};
