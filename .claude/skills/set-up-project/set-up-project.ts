import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

type Language = 'typescript' | 'ruby';

type Answers = { languages: Language[]; reviewCount: number };

const LANGUAGE_FILES: Record<Language, string[]> = {
  typescript: [
    '.prettierignore',
    '.prettierrc.json',
    'eslint.config.js',
    'knip.jsonc',
    'package.json',
    'pnpm-lock.yaml',
    'tsconfig.json',
    'vitest.config.ts',
    'vitest.integration.config.ts',
  ],
  ruby: [
    '.rspec',
    '.rubocop.yml',
    'Gemfile',
    'Gemfile.lock',
    'bin/check-ruby',
    'spec',
    'tools/rubocop',
  ],
};
const LANGUAGES = Object.keys(LANGUAGE_FILES) as Language[];
const SETUP_FOLDER = '.claude/skills/set-up-project';
const SKIPPED_FOLDERS = ['.git', '.worktrees', 'node_modules', 'worktrees'];

const REVIEWS_PLACEHOLDER = '<independent reviews>';
const REVIEWS_BY_COUNT = new Map([
  [1, 'one independent review'],
  [2, 'two independent reviews, by different reviewers'],
  [3, 'three independent reviews, by different reviewers'],
]);

const COMMENT_START = String.raw`^\s*(?:<!--|#|//)\s*`;
const COMMENT_END = String.raw`\s*(?:-->)?\s*$`;
const BLOCK_START = new RegExp(`${COMMENT_START}only: (\\w+)(?: without (\\w+))?${COMMENT_END}`);
const BLOCK_END = new RegExp(`${COMMENT_START}end only${COMMENT_END}`);
const FOUNDATION_REPOSITORY = /[:/]juliogarciag\/foundation(?:\.git)?\/?$/;

function readAnswers(): Answers {
  const { values } = parseArgs({
    options: { languages: { type: 'string' }, reviews: { type: 'string' } },
  });
  const requestedNames = (values.languages ?? '').split(',').map((name) => name.trim());
  const languages = LANGUAGES.filter((language) => requestedNames.includes(language));
  const hasOnlyKnownLanguages = languages.length === requestedNames.length;
  if (!hasOnlyKnownLanguages) {
    throw new Error(`--languages takes one or more of ${LANGUAGES.join(',')}, each once.`);
  }

  const reviewCount = Number(values.reviews);
  if (!REVIEWS_BY_COUNT.has(reviewCount)) {
    throw new Error(`--reviews takes one of ${[...REVIEWS_BY_COUNT.keys()].join(', ')}.`);
  }
  return { languages, reviewCount };
}

function assertProjectFolder() {
  if (!existsSync(SETUP_FOLDER)) {
    throw new Error('Run this from the root of a project that was not set up yet.');
  }
  const origin = spawnSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' });
  if (FOUNDATION_REPOSITORY.test((origin.stdout ?? '').trim())) {
    throw new Error("origin is still the foundation. Point it at the new project's repository.");
  }
}

function findTextFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const filePath = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      return SKIPPED_FOLDERS.includes(entry.name) ? [] : findTextFiles(filePath);
    }
    return entry.isFile() ? [filePath] : [];
  });
}

function isBlockKept(blockStart: RegExpMatchArray, languages: string[]) {
  const [, included, excluded] = blockStart;
  return languages.includes(included) && !languages.includes(excluded);
}

function buildProjectText(filePath: string, foundationText: string, answers: Answers) {
  const keptLines: string[] = [];
  let isInsideBlock = false;
  let isKept = true;

  for (const [index, line] of foundationText.split('\n').entries()) {
    const blockStart = line.match(BLOCK_START);
    const isBlockEnd = BLOCK_END.test(line);
    const isNested = blockStart !== null && isInsideBlock;
    const isUnopened = isBlockEnd && !isInsideBlock;
    const isMisplaced = isNested || isUnopened;
    if (isMisplaced) {
      throw new Error(`${filePath}:${index + 1} has a marker out of place: ${line.trim()}`);
    }

    if (blockStart) {
      isInsideBlock = true;
      isKept = isBlockKept(blockStart, answers.languages);
    } else if (isBlockEnd) {
      isInsideBlock = false;
      isKept = true;
    } else if (isKept) {
      keptLines.push(line);
    }
  }

  if (isInsideBlock) {
    throw new Error(`${filePath} has a block that is never closed.`);
  }
  const reviews = REVIEWS_BY_COUNT.get(answers.reviewCount) ?? '';
  return keptLines.join('\n').replaceAll(REVIEWS_PLACEHOLDER, reviews);
}

function setUpProject(answers: Answers) {
  const removedLanguages = LANGUAGES.filter((language) => !answers.languages.includes(language));
  const removedPaths = [
    SETUP_FOLDER,
    ...removedLanguages.flatMap((language) => LANGUAGE_FILES[language]),
  ];
  const isRemoved = (filePath: string) =>
    removedPaths.some((removed) => filePath === removed || filePath.startsWith(`${removed}/`));

  // Every new text is ready before the first write, so a bad marker leaves the project untouched.
  const changedFiles = findTextFiles('.')
    .filter((filePath) => !isRemoved(filePath))
    .map((filePath) => {
      const foundationText = readFileSync(filePath, 'utf8');
      const projectText = buildProjectText(filePath, foundationText, answers);
      return { filePath, foundationText, projectText };
    })
    .filter((file) => file.projectText !== file.foundationText);

  changedFiles.forEach((file) => writeFileSync(file.filePath, file.projectText));
  removedPaths.forEach((removed) => rmSync(removed, { recursive: true, force: true }));
}

function findPlaceholders() {
  return readFileSync('AGENTS.md', 'utf8')
    .split('\n')
    .flatMap((line, index) => {
      const placeholder = line.match(/<(?:Fill in|Two or three|url|bundler)[^>]*>/);
      return placeholder ? [`AGENTS.md:${index + 1} ${placeholder[0]}`] : [];
    });
}

try {
  const answers = readAnswers();
  assertProjectFolder();
  setUpProject(answers);
  console.log(`Set up for ${answers.languages.join(' and ')}. Left to fill in:`);
  console.log(findPlaceholders().join('\n'));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
