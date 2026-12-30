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
  it('keeps nothing about Ruby with a TypeScript backend', () => {
    const folder = createFoundationCopy();

    expect(runSetup(folder, ['--backend', 'typescript', '--reviews', '1']).status).toBe(0);

    const rubyLines = readRules(folder)
      .split('\n')
      .filter((line) => /ruby|rubocop|\brspec|rails|gemfile|bundle /i.test(line));
    expect(rubyLines).toEqual([]);
    expect(existsSync(path.join(folder, 'Gemfile'))).toBe(false);
  });

  it('keeps TypeScript and Playwright next to a Ruby backend', () => {
    const folder = createFoundationCopy();

    expect(runSetup(folder, ['--backend', 'ruby', '--reviews', '1']).status).toBe(0);

    expect(readRules(folder)).toContain('Playwright specs in `tests/e2e/`');
    expect(readRules(folder)).toContain('In Ruby, follow');
    expect(existsSync(path.join(folder, 'Gemfile'))).toBe(true);
    expect(existsSync(path.join(folder, 'package.json'))).toBe(true);
  });

  it.each(['typescript', 'ruby'])(
    'leaves no marker, no notice and no setup with a %s backend',
    (backend) => {
      const folder = createFoundationCopy();

      runSetup(folder, ['--backend', backend, '--reviews', '2']);

      const rules = readRules(folder);
      expect(rules).toContain('Every ticket gets two independent reviews');
      expect(rules).not.toMatch(/only: |end only|Set up first|<independent reviews>/);
      expect(existsSync(path.join(folder, '.claude/skills/set-up-project'))).toBe(false);
    },
  );

  it('changes nothing when an answer is wrong or a block is never closed', () => {
    const folder = createFoundationCopy();
    const foundationRules = readRules(folder);

    expect(runSetup(folder, ['--backend', 'python', '--reviews', '1']).status).toBe(1);
    expect(runSetup(folder, ['--backend', 'ruby', '--reviews', '9']).status).toBe(1);
    expect(readRules(folder)).toBe(foundationRules);

    appendFileSync(path.join(folder, 'README.md'), '<!-- only: ruby backend -->\n');
    const brokenRules = readRules(folder);
    expect(runSetup(folder, ['--backend', 'ruby', '--reviews', '1']).status).toBe(1);
    expect(readRules(folder)).toBe(brokenRules);
    expect(existsSync(path.join(folder, 'Gemfile'))).toBe(true);
  });

  it('refuses to run while origin is still the foundation', () => {
    const folder = createFoundationCopy();
    const origin = 'git@github.com:juliogarciag/foundation.git';
    spawnSync('git', ['init', '-q'], { cwd: folder });
    spawnSync('git', ['remote', 'add', 'origin', origin], { cwd: folder });

    const setup = runSetup(folder, ['--backend', 'ruby', '--reviews', '1']);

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
