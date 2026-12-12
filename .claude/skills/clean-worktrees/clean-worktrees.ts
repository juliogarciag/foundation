import { spawnSync } from 'node:child_process';
import { realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const USAGE = 'usage: node clean-worktrees.ts [--age-days N] [--remove -- <slug>...]';
// We read every PR and issue in one call each. If a list comes back this full, some are missing
// and a missing PR would look like no PR, so we stop instead.
const LIST_LIMIT = 2000;
const SECONDS_PER_DAY = 86400;
// The preview prints a command that the agent runs through a shell, so every slug in it has to
// be safe to paste there as is.
const SAFE_NAME = /^[A-Za-z0-9._-]+$/;

type Worktree = {
  slug: string;
  branch: string | null;
  directory: string;
  head: string;
  isLocked: boolean;
  isPrunable: boolean;
};

type PullRequest = {
  number: number;
  state: string;
  headRefName: string;
  headRefOid: string;
  isCrossRepository: boolean;
};

type Issue = { number: number; state: string };

type Context = {
  root: string;
  ageDays: number;
  pullRequests: PullRequest[];
  issueStates: Map<number, string>;
  processDirectories: Map<string, string> | null;
  currentDirectory: string;
  now: number;
};

type Verdict = { worktree: Worktree; isRemovable: boolean; reason: string };

type Tracker = { isFinished: boolean; description: string };

try {
  runCleanup();
} catch (error) {
  stopWith(error instanceof Error ? error.message : String(error));
}

function runCleanup() {
  const options = readOptions();
  const root = findRoot();
  const context: Context = {
    root,
    ageDays: options.ageDays,
    pullRequests: readPullRequests(root),
    issueStates: readIssueStates(root),
    processDirectories: readProcessDirectories(),
    currentDirectory: realpathSync(process.cwd()),
    now: Math.floor(Date.now() / 1000),
  };
  const verdicts = readWorktrees(root).map((worktree) => buildVerdict(worktree, context));
  if (options.slugsToRemove.length > 0) {
    removeWorktrees(options.slugsToRemove, verdicts, context);
  } else {
    showPreview(verdicts, context);
  }
}

function readOptions() {
  const parsed = parseArgs({
    options: { 'age-days': { type: 'string', default: '7' }, remove: { type: 'boolean' } },
    allowPositionals: true,
  });
  const ageText = parsed.values['age-days'];
  const isAgeValid = /^[0-9]{1,4}$/.test(ageText);
  const isRemoving = parsed.values.remove ?? false;
  const hasSlugs = parsed.positionals.length > 0;
  const isUsageValid = isAgeValid && isRemoving === hasSlugs;
  if (!isUsageValid) {
    stopWith(USAGE);
  }
  return { ageDays: Number(ageText), slugsToRemove: parsed.positionals };
}

function findRoot() {
  const commonDirectory = readCommand('git', [
    'rev-parse',
    '--path-format=absolute',
    '--git-common-dir',
  ]);
  return realpathSync(path.dirname(commonDirectory));
}

function readWorktrees(root: string) {
  const output = readCommand('git', ['-C', root, 'worktree', 'list', '--porcelain', '-z']);
  const worktreesDirectory = path.join(root, '.worktrees');
  const entries: Map<string, string>[] = [];
  let entry = new Map<string, string>();
  for (const line of output.split('\0')) {
    if (line === '') {
      if (entry.size > 0) {
        entries.push(entry);
      }
      entry = new Map();
      continue;
    }
    const separator = line.indexOf(' ');
    const key = separator === -1 ? line : line.slice(0, separator);
    entry.set(key, separator === -1 ? '' : line.slice(separator + 1));
  }

  const worktrees: Worktree[] = [];
  // The first entry is the main checkout, which is never ours to remove.
  for (const listedEntry of entries.slice(1)) {
    const directory = getRealPath(listedEntry.get('worktree') ?? '');
    const slug = path.basename(directory);
    // Worktrees elsewhere, like the ones agents make in temporary folders, are left alone.
    if (directory !== path.join(worktreesDirectory, slug)) {
      continue;
    }
    const branchRef = listedEntry.get('branch');
    worktrees.push({
      slug,
      branch: branchRef === undefined ? null : branchRef.replace(/^refs\/heads\//, ''),
      directory,
      head: listedEntry.get('HEAD') ?? '',
      isLocked: listedEntry.has('locked'),
      isPrunable: listedEntry.has('prunable'),
    });
  }
  return worktrees.sort((left, right) =>
    left.slug.localeCompare(right.slug, 'en', { numeric: true }),
  );
}

function readPullRequests(root: string) {
  const fields = 'number,state,headRefName,headRefOid,isCrossRepository';
  const limit = String(LIST_LIMIT);
  const output = readCommand(
    'gh',
    ['pr', 'list', '--state', 'all', '--limit', limit, '--json', fields],
    root,
  );
  const pullRequests = JSON.parse(output) as PullRequest[];
  checkListSize(pullRequests, 'pull requests');
  return pullRequests.filter((pullRequest) => !pullRequest.isCrossRepository);
}

function readIssueStates(root: string) {
  const limit = String(LIST_LIMIT);
  const output = readCommand(
    'gh',
    ['issue', 'list', '--state', 'all', '--limit', limit, '--json', 'number,state'],
    root,
  );
  const issues = JSON.parse(output) as Issue[];
  checkListSize(issues, 'issues');
  return new Map(issues.map((issue) => [issue.number, issue.state]));
}

// Returns each directory some process of ours is working in, with that process's id, or null
// when lsof could not give us the whole list.
function readProcessDirectories() {
  const result = spawnSync('lsof', ['-nP', '-d', 'cwd', '-Fpn'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status !== 0) {
    return null;
  }
  const directories = new Map<string, string>();
  let pid = '?';
  for (const line of result.stdout.split('\n')) {
    if (line.startsWith('p')) {
      pid = line.slice(1);
    } else if (line.startsWith('n')) {
      directories.set(line.slice(1), pid);
    }
  }
  return directories;
}

// A worktree we cannot check is kept, without stopping the checks of the others.
function buildVerdict(worktree: Worktree, context: Context): Verdict {
  try {
    return buildCheckedVerdict(worktree, context);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { worktree, isRemovable: false, reason: `could not check (${message})` };
  }
}

function buildCheckedVerdict(worktree: Worktree, context: Context): Verdict {
  const reasonToKeep = findReasonToKeep(worktree, context);
  if (reasonToKeep !== null) {
    return { worktree, isRemovable: false, reason: reasonToKeep };
  }
  const trackers = findTrackers(worktree, context);
  if (trackers.length === 0) {
    return buildUntrackedVerdict(worktree, context);
  }
  const unfinished = trackers.filter((tracker) => !tracker.isFinished);
  const finished = trackers.filter((tracker) => tracker.isFinished);
  const descriptions = [...unfinished, ...finished].map((tracker) => tracker.description);
  if (unfinished.length > 0) {
    return { worktree, isRemovable: false, reason: descriptions.join(', ') };
  }
  return {
    worktree,
    isRemovable: true,
    reason: addUnpushedNote(descriptions.join(', '), worktree),
  };
}

function findReasonToKeep(worktree: Worktree, context: Context) {
  if (worktree.isPrunable) {
    return 'its folder is gone (run git worktree prune)';
  }
  if (worktree.isLocked) {
    return 'locked';
  }
  if (worktree.branch === null) {
    return 'detached HEAD';
  }
  if (!SAFE_NAME.test(worktree.slug)) {
    return 'unusual name';
  }
  if (worktree.branch !== worktree.slug) {
    return `branch ${formatText(worktree.branch)} has another name`;
  }
  if (isInside(context.currentDirectory, worktree.directory)) {
    return 'current directory';
  }
  if (context.processDirectories === null) {
    return 'could not check for running processes';
  }
  const pid = findProcessInside(worktree.directory, context.processDirectories);
  if (pid !== null) {
    return `running process (pid ${formatText(pid)}); stop it to let this be cleaned`;
  }
  const status = readCommand('git', [
    '-C',
    worktree.directory,
    'status',
    '--porcelain',
    '--untracked-files=all',
  ]);
  if (status !== '') {
    return 'uncommitted changes';
  }
  return null;
}

function findTrackers(worktree: Worktree, context: Context) {
  const trackers: Tracker[] = context.pullRequests
    .filter((pullRequest) => pullRequest.headRefName === worktree.branch)
    .map((pullRequest) => buildPullRequestTracker(pullRequest, worktree, context));
  const ticketNumber = findTicketNumber(worktree.slug);
  if (ticketNumber !== null) {
    const ticketState = context.issueStates.get(ticketNumber);
    if (ticketState !== undefined) {
      trackers.push(buildTicketTracker(ticketNumber, ticketState));
    }
  }
  return trackers;
}

function buildPullRequestTracker(
  pullRequest: PullRequest,
  worktree: Worktree,
  context: Context,
): Tracker {
  const label = `PR ${pullRequest.state.toLowerCase()} (#${pullRequest.number})`;
  if (pullRequest.state === 'OPEN') {
    return { isFinished: false, description: label };
  }
  const isEnded = pullRequest.state === 'MERGED' || pullRequest.state === 'CLOSED';
  if (!isEnded) {
    return { isFinished: false, description: `unknown state of ${formatText(label)}` };
  }
  // A finished PR only covers the commits it was finished with. If the branch moved on after
  // the PR, the worktree holds work the PR never saw.
  const ancestry = findAncestry(worktree.head, pullRequest.headRefOid, context.root);
  if (ancestry === 'unknown') {
    return { isFinished: false, description: `${label} but could not verify its commit` };
  }
  if (ancestry === 'outside') {
    return { isFinished: false, description: `${label} but HEAD is not in it` };
  }
  return { isFinished: true, description: label };
}

function buildTicketTracker(ticketNumber: number, state: string): Tracker {
  const label = `ticket ${state.toLowerCase()} (#${ticketNumber})`;
  if (state === 'CLOSED') {
    return { isFinished: true, description: label };
  }
  if (state === 'OPEN') {
    return { isFinished: false, description: label };
  }
  return { isFinished: false, description: `unknown state of ${formatText(label)}` };
}

function buildUntrackedVerdict(worktree: Worktree, context: Context): Verdict {
  const ageDays = measureAgeDays(worktree, context.now);
  if (ageDays < context.ageDays) {
    const reason = `no PR or ticket, ${ageDays}d old (< ${context.ageDays}d)`;
    return { worktree, isRemovable: false, reason };
  }
  const reason = addUnpushedNote(`no PR or ticket, ${ageDays}d old`, worktree);
  return { worktree, isRemovable: true, reason };
}

// A worktree cut today from an old commit is new, so its age is the later of its last commit
// and the day it was made.
function measureAgeDays(worktree: Worktree, now: number) {
  const commitTime = Number(
    readCommand('git', ['-C', worktree.directory, 'log', '-1', '--format=%ct', 'HEAD']),
  );
  const createdTime = Math.floor(statSync(path.join(worktree.directory, '.git')).mtimeMs / 1000);
  return Math.floor((now - Math.max(commitTime, createdTime)) / SECONDS_PER_DAY);
}

// Removing a worktree keeps its branch, so its commits survive. Commits that are on no remote
// survive only on this machine, which is worth knowing before saying yes.
function addUnpushedNote(reason: string, worktree: Worktree) {
  const countText = readCommand('git', [
    '-C',
    worktree.directory,
    'rev-list',
    '--count',
    'HEAD',
    '--not',
    '--remotes',
  ]);
  const count = Number(countText);
  if (count === 0) {
    return reason;
  }
  return `${reason}; ${count} commit${count === 1 ? '' : 's'} on no remote`;
}

function findAncestry(commit: string, containerCommit: string, root: string) {
  const isEachCommitValid = [commit, containerCommit].every((value) =>
    /^[0-9a-f]{40,64}$/.test(value),
  );
  if (!isEachCommitValid) {
    return 'unknown';
  }
  const result = spawnSync('git', [
    '-C',
    root,
    'merge-base',
    '--is-ancestor',
    commit,
    containerCommit,
  ]);
  if (result.status === 0) {
    return 'inside';
  }
  if (result.status === 1) {
    return 'outside';
  }
  return 'unknown';
}

function showPreview(verdicts: Verdict[], context: Context) {
  const removable = verdicts.filter((verdict) => verdict.isRemovable);
  const kept = verdicts.filter((verdict) => !verdict.isRemovable);
  const width = Math.max(0, ...verdicts.map((verdict) => formatText(verdict.worktree.slug).length));
  for (const verdict of [...removable, ...kept]) {
    const label = verdict.isRemovable ? 'REMOVE' : 'keep  ';
    const slug = formatText(verdict.worktree.slug).padEnd(width);
    console.log(`${label}  .worktrees/${slug}  ${formatText(verdict.reason)}`);
  }
  console.log(`${removable.length} to remove, ${kept.length} to keep.`);
  if (removable.length === 0) {
    return;
  }
  console.log(
    'Removing a worktree deletes its ignored files too (node_modules, .env, logs). Branches stay.',
  );
  const slugs = removable.map((verdict) => verdict.worktree.slug).join(' ');
  const relativeScript = path.relative(process.cwd(), import.meta.filename);
  const script = relativeScript.startsWith('..') ? import.meta.filename : relativeScript;
  const command = `node ${escapeForShell(script)} --age-days ${context.ageDays} --remove -- ${slugs}`;
  console.log(`To remove them: ${command}`);
}

// Each slug is decided again from scratch, so a worktree that changed since the preview is kept.
function removeWorktrees(slugs: string[], verdicts: Verdict[], context: Context) {
  let failures = 0;
  for (const slug of slugs) {
    const verdict = verdicts.find((candidate) => candidate.worktree.slug === slug);
    if (verdict === undefined) {
      console.log(`skipped: ${formatText(slug)} (not a worktree under .worktrees/)`);
      continue;
    }
    const name = `.worktrees/${formatText(slug)}`;
    if (!verdict.isRemovable) {
      console.log(`skipped: ${name} (${formatText(verdict.reason)})`);
      continue;
    }
    const result = spawnSync(
      'git',
      ['-C', context.root, 'worktree', 'remove', '--', verdict.worktree.directory],
      { encoding: 'utf8' },
    );
    if (result.status === 0) {
      console.log(`removed: ${name} (its branch stays)`);
    } else {
      failures += 1;
      const firstLine = (result.stderr || 'unknown error').split('\n')[0];
      console.log(`failed: ${name} (${formatText(firstLine)})`);
    }
  }
  if (failures > 0) {
    process.exitCode = 1;
  }
}

function findTicketNumber(slug: string) {
  const match = /^([1-9][0-9]*)-/.exec(slug);
  return match === null ? null : Number(match[1]);
}

function findProcessInside(directory: string, processDirectories: Map<string, string>) {
  for (const [processDirectory, pid] of processDirectories) {
    if (isInside(processDirectory, directory)) {
      return pid;
    }
  }
  return null;
}

function isInside(candidate: string, directory: string) {
  return candidate === directory || candidate.startsWith(directory + path.sep);
}

function getRealPath(listedPath: string) {
  try {
    return realpathSync(listedPath);
  } catch {
    return path.resolve(listedPath);
  }
}

function checkListSize(items: unknown[], name: string) {
  if (items.length >= LIST_LIMIT) {
    throw new Error(`More than ${LIST_LIMIT} ${name}; raise LIST_LIMIT to check them all.`);
  }
}

// Runs a command with its arguments as a list, so no value is ever read by a shell.
function readCommand(command: string, args: string[], directory?: string) {
  const result = spawnSync(command, args, { encoding: 'utf8', cwd: directory });
  if (result.status !== 0) {
    const firstLine = (result.stderr || String(result.error ?? 'unknown error')).split('\n')[0];
    throw new Error(`${command} ${args.slice(0, 2).join(' ')} failed: ${formatText(firstLine)}`);
  }
  return result.stdout.trim();
}

function escapeForShell(text: string) {
  if (SAFE_NAME.test(text.replaceAll('/', ''))) {
    return text;
  }
  return `'${text.replaceAll("'", "'\\''")}'`;
}

// Names and messages come from git and GitHub. We print them without control characters and cut
// long ones, so nothing they hold can rewrite the terminal or drown the table.
function formatText(text: string) {
  const printable = text.replace(/[^\x20-\x7e]/g, '?');
  return printable.length > 120 ? `${printable.slice(0, 117)}...` : printable;
}

function stopWith(message: string): never {
  console.error(formatText(message));
  process.exit(2);
}
