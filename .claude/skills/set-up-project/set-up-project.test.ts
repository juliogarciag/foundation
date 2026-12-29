import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const projectFolders: string[] = [];

afterEach(() => {
  projectFolders.splice(0).forEach((folder) => rmSync(folder, { recursive: true, force: true }));
});

describe('setting up a project', () => {
  it.each([
    {
      languages: 'typescript',
      keptFile: 'package.json',
      removedFile: 'Gemfile',
      foreignWords: /ruby|rubocop|\brspec|rails|gemfile|bundle /i,
    },
    {
      languages: 'ruby',
      keptFile: 'Gemfile',
      removedFile: 'package.json',
      foreignWords: /typescript|pnpm|eslint|prettier|playwright|vitest|\.test\.ts/i,
    },
  ])('keeps nothing about the other language with only $languages', (project) => {
    const folder = createFoundationCopy();

    expect(runSetup(folder, ['--languages', project.languages, '--reviews', '1']).status).toBe(0);

    expect(existsSync(path.join(folder, project.keptFile))).toBe(true);
    expect(existsSync(path.join(folder, project.removedFile))).toBe(false);
    const foreignLines = readRules(folder)
      .split('\n')
      .filter((line) => project.foreignWords.test(line));
    expect(foreignLines).toEqual([]);
  });

  it.each(['typescript', 'ruby', 'typescript,ruby'])(
    'leaves no marker, no notice and no setup with %s',
    (languages) => {
      const folder = createFoundationCopy();

      runSetup(folder, ['--languages', languages, '--reviews', '2']);

      const rules = readRules(folder);
      expect(rules).toContain('Every ticket gets two independent reviews');
      expect(rules).not.toMatch(/only: |end only|Set up first|<independent reviews>/);
      expect(existsSync(path.join(folder, '.claude/skills/set-up-project'))).toBe(false);
    },
  );

  it('changes nothing when an answer is wrong or a block is never closed', () => {
    const folder = createFoundationCopy();
    const foundationRules = readRules(folder);

    expect(runSetup(folder, ['--languages', 'python', '--reviews', '1']).status).toBe(1);
    expect(runSetup(folder, ['--languages', 'ruby', '--reviews', '9']).status).toBe(1);
    expect(readRules(folder)).toBe(foundationRules);

    appendFileSync(path.join(folder, 'README.md'), '<!-- only: ruby -->\n');
    const brokenRules = readRules(folder);
    expect(runSetup(folder, ['--languages', 'ruby', '--reviews', '1']).status).toBe(1);
    expect(readRules(folder)).toBe(brokenRules);
    expect(existsSync(path.join(folder, 'package.json'))).toBe(true);
  });

  it('refuses to run while origin is still the foundation', () => {
    const folder = createFoundationCopy();
    const origin = 'git@github.com:juliogarciag/foundation.git';
    spawnSync('git', ['init', '-q'], { cwd: folder });
    spawnSync('git', ['remote', 'add', 'origin', origin], { cwd: folder });

    const setup = runSetup(folder, ['--languages', 'ruby', '--reviews', '1']);

    expect(setup.status).toBe(1);
    expect(setup.stderr).toContain('origin is still the foundation');
  });
});

// ---- Helpers ----

function createFoundationCopy() {
  const folder = mkdtempSync(path.join(tmpdir(), 'foundation-'));
  projectFolders.push(folder);
  const listing = spawnSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' });
  const filePaths = listing.stdout.trim().split('\n');
  filePaths.forEach((filePath) => cpSync(filePath, path.join(folder, filePath)));
  return folder;
}

function runSetup(folder: string, options: string[]) {
  const script = '.claude/skills/set-up-project/set-up-project.ts';
  return spawnSync('node', [script, ...options], { cwd: folder, encoding: 'utf8' });
}

function readRules(folder: string) {
  const filePaths = [
    'AGENTS.md',
    'README.md',
    '.gitattributes',
    '.github/workflows/ci.yml',
    '.github/pull_request_template.md',
    '.claude/skills/cleanup-comments/SKILL.md',
    '.claude/skills/clean-worktrees/SKILL.md',
  ];
  return filePaths.map((filePath) => readFileSync(path.join(folder, filePath), 'utf8')).join('\n');
}
