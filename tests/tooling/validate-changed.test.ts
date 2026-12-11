import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

const script = resolve('scripts/validate-changed.mjs');
const directories: string[] = [];

// A fake `pnpm` first on PATH: logs every call, writes output for the stage log and exits
// with the code FAKE_PNPM_FAIL names for that stage. The import-drift fixture
// opts into a real TypeScript check.
const fakePnpm = `#!/usr/bin/env node
const { appendFileSync } = require('node:fs')
const args = process.argv.slice(2)
appendFileSync(process.env.FAKE_PNPM_LOG, JSON.stringify(args) + '\\n')
if (args.includes('--listTests')) {
  const suites = {
    test: ['tests/lib/example.test.ts', 'tests/lib/theme/theme-colors.test.ts',
      'tests/components/ui/typography-weight.test.ts'],
    'test:native': ['tests/native/android-release-config.test.ts'],
    'test:tooling': ['tests/tooling/create-issue.test.ts', 'tests/tooling/validate-changed.test.ts']
  }[args[1]]
  const selected = args.includes('--findRelatedTests')
    ? args.includes('src/example.ts') && args[1] === 'test' ? suites.slice(0, 1) : []
    : suites
  process.stdout.write(JSON.stringify(selected))
  process.exit(0)
}
process.stdout.write('child output ' + args.join(' ') + '\\n')
const stage = args[1]
if (stage === 'ts-check' && process.env.FIXTURE_TSC) {
  const result = require('node:child_process').spawnSync(
    process.execPath,
    [process.env.FIXTURE_TSC, '--noEmit', '--strict', '--lib', 'es5', 'a.ts'],
    { stdio: 'inherit' }
  )
  process.exit(result.status ?? 1)
}
const [failing, code] = (process.env.FAKE_PNPM_FAIL || '').split(':')
process.exit(failing === stage ? Number(code) : 0)
`;

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'validate-changed-'));
  directories.push(dir);
  const work = join(dir, 'repo');
  const bin = join(dir, 'bin');
  mkdirSync(work);
  mkdirSync(bin);
  writeFileSync(join(bin, 'pnpm'), fakePnpm);
  chmodSync(join(bin, 'pnpm'), 0o755);
  const git = (...args: string[]) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=test',
        '-c',
        'user.email=test@example.com',
        '-c',
        'commit.gpgsign=false',
        ...args
      ],
      { cwd: work, encoding: 'utf8' }
    ).trim();
  const write = (file: string, text = file) =>
    writeFileSync(join(work, file), text);
  git('init', '-q');

  for (const file of ['a.ts', 'b.md', 'c.ts']) {
    write(file);
  }

  git('add', '.');
  git('commit', '-qm', 'initial');

  return { dir, work, git, write };
}

function validate(
  { dir, work }: { dir: string; work: string },
  args: string[] = [],
  fail = '',
  fixtureTsc = ''
) {
  const log = join(dir, 'calls.log');
  writeFileSync(log, '');
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: work,
    encoding: 'utf8',
    env: {
      ...process.env,
      TMPDIR: dir,
      PATH: `${join(dir, 'bin')}${delimiter}${process.env.PATH}`,
      FAKE_PNPM_LOG: log,
      FAKE_PNPM_FAIL: fail,
      FIXTURE_TSC: fixtureTsc
    }
  });
  const calls = readFileSync(log, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line) as string[]);

  return {
    ...result,
    calls: calls.filter(args => !args.includes('--listTests'))
  };
}

const tsCheck = ['run', 'ts-check'];
const eslint = (...files: string[]) => [
  'exec',
  'eslint',
  '--no-warn-ignored',
  ...files
];
const prettier = (...files: string[]) => [
  'exec',
  'prettier',
  '--check',
  '--ignore-unknown',
  ...files
];
const knip = ['run', 'knip'];
const appTests = ['run', 'test'];
const toolingTests = ['run', 'test:tooling'];

afterEach(() => {
  for (const dir of directories.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Passing changed files to eslint and prettier by hand broke on shell word splitting and
// on deleted paths; the runner must pick the files and stage order itself.
test('runs every stage in order on changed and untracked files, never deleted ones', () => {
  const setup = repo();
  setup.write('a.ts', 'changed');
  setup.write('b.md', 'changed');
  setup.write('d.tsx');
  rmSync(join(setup.work, 'c.ts'));

  const { status, calls, stdout } = validate(setup);

  assert.equal(status, 0, stdout);
  assert.deepEqual(calls, [
    tsCheck,
    eslint('a.ts', 'd.tsx'),
    prettier('a.ts', 'b.md', 'd.tsx'),
    knip,
    appTests
  ]);
});

test('--base includes files committed since that commit', () => {
  const setup = repo();
  const base = setup.git('rev-parse', 'HEAD');
  setup.write('e.ts');
  setup.git('add', 'e.ts');
  setup.git('commit', '-qm', 'second');

  assert.deepEqual(validate(setup).calls, []);
  assert.deepEqual(validate(setup, ['--base', base]).calls, [
    tsCheck,
    eslint('e.ts'),
    prettier('e.ts'),
    knip,
    appTests
  ]);
});

test('the first failing stage stops the run with its exit code', () => {
  const setup = repo();
  setup.write('a.ts', 'changed');

  const { status, calls, stdout } = validate(setup, [], 'eslint:3');

  assert.equal(status, 3);
  assert.deepEqual(calls, [tsCheck, eslint('a.ts')]);
  assert.match(stdout, /^SKIP prettier$/m);
  assert.match(stdout, /^SKIP test$/m);
});

test('a Markdown-only change runs prettier alone', () => {
  const setup = repo();
  setup.write('b.md', 'changed');

  const { status, calls } = validate(setup);

  assert.equal(status, 0);
  assert.deepEqual(calls, [prettier('b.md')]);
});

// Removing a file can orphan another file, export or dependency, and knip is the only stage
// that sees it.
test('a code deletion alone runs knip', () => {
  const setup = repo();
  rmSync(join(setup.work, 'c.ts'));

  const { status, calls } = validate(setup);

  assert.equal(status, 0);
  assert.ok(
    calls.some(args => args.join(' ') === knip.join(' ')),
    JSON.stringify(calls)
  );
});

test('prints START and PASS or FAIL with a log per stage, then a summary', () => {
  const setup = repo();
  setup.write('a.ts', 'changed');

  const { stdout } = validate(setup, [], 'test:1');
  const lines = stdout.trim().split('\n');
  const result = (stage: string, outcome: string) => {
    const line = lines.find(text => text.startsWith(`${outcome} ${stage} `));
    assert.ok(line, `${outcome} ${stage} in:\n${stdout}`);
    const log = line.split(' ').at(-1) as string;
    assert.ok(existsSync(log), log);

    return readFileSync(log, 'utf8');
  };

  assert.deepEqual(
    lines.filter(line => line.startsWith('START ')),
    [
      'START ts-check',
      'START eslint',
      'START prettier',
      'START knip',
      'START test'
    ]
  );
  assert.match(result('ts-check', 'PASS'), /child output run ts-check/);
  assert.match(result('eslint', 'PASS'), /child output exec eslint/);
  assert.match(result('prettier', 'PASS'), /child output exec prettier/);
  assert.match(result('test', 'FAIL'), /child output run test/);
  assert.doesNotMatch(stdout, /child output/);
  assert.match(
    lines.at(-1) as string,
    /^Summary: FAIL - ts-check PASS, eslint PASS, prettier PASS, knip PASS, test FAIL \(exit 1\)$/
  );
});

// Tooling tests live in their own Jest project, so `pnpm run test` alone let a broken
// device stack or ticket script pass the done gate.
test.each([
  ['scripts/device-stack.mjs', true],
  ['tests/tooling/device-stack.test.ts', true],
  ['scripts/notes.md', true],
  ['src/a.ts', false]
])('a change to %s runs the tooling stage: %s', (file, tooling) => {
  const setup = repo();
  const dir = file.split('/').slice(0, -1).join('/');
  mkdirSync(join(setup.work, dir), { recursive: true });
  setup.write(file);

  const { status, calls, stdout } = validate(setup);

  assert.equal(status, 0, stdout);
  assert.equal(
    calls.some(args => args[1] === toolingTests[1]),
    tooling
  );
  assert.equal(/^START tooling$/m.test(stdout), tooling);
});

const releaseSuite = 'tests/native/android-release-config.test.ts';
const themeSuite = 'tests/lib/theme/theme-colors.test.ts';
const typographySuite = 'tests/components/ui/typography-weight.test.ts';
const issueSuite = 'tests/tooling/create-issue.test.ts';

function writePath(setup: ReturnType<typeof repo>, file: string) {
  mkdirSync(resolve(setup.work, file, '..'), { recursive: true });
  setup.write(file);
}

function jestRuns(result: ReturnType<typeof validate>) {
  expect(result.status).toBe(0);

  return result.calls.filter(
    args => /^test(?::|$)/.test(args[1]) && !args.includes('--listTests')
  );
}

test('selects related app suites and includes the suites that read CSS and source from disk', () => {
  const setup = repo();
  writePath(setup, 'src/example.ts');
  const related = validate(setup);
  expect(jestRuns(related)).toEqual([
    [
      ...appTests,
      '--runTestsByPath',
      typographySuite,
      'tests/lib/example.test.ts'
    ]
  ]);
  expect(related.stdout).toMatch(/^SELECT test .*related.*2 suites/m);

  writePath(setup, 'global.css');
  const mapped = validate(setup);
  expect(jestRuns(mapped)[0]).toContain(themeSuite);
});

test('selects mapped tooling suites and direct tests in their own project', () => {
  const setup = repo();
  writePath(setup, 'scripts/create-issue.mjs');
  writePath(setup, 'tests/tooling/validate-changed.test.ts');
  writePath(setup, releaseSuite);
  writePath(setup, themeSuite);
  const result = validate(setup);
  expect(jestRuns(result)).toEqual([
    [...appTests, '--runTestsByPath', themeSuite],
    [
      ...toolingTests,
      '--runTestsByPath',
      issueSuite,
      'tests/tooling/validate-changed.test.ts'
    ],
    ['run', 'test:native', '--runTestsByPath', releaseSuite]
  ]);
  expect(result.stdout).toMatch(/^SELECT tooling .*mapped.*2 suites/m);
});

test.each([
  'plugins/with-android-release-signing.js',
  'scripts/verify-android-release.sh'
])('selects the release suite for %s', file => {
  const setup = repo();
  writePath(setup, file);
  expect(jestRuns(validate(setup))).toContainEqual([
    'run',
    'test:native',
    '--runTestsByPath',
    releaseSuite
  ]);
});

test.each([
  ['jest.config.js', [appTests, toolingTests, ['run', 'test:native']]],
  ['pnpm-lock.yaml', [appTests, toolingTests, ['run', 'test:native']]],
  ['tests/mocks/example.ts', [appTests, ['run', 'test:native']]],
  ['tests/tooling/helper.ts', [toolingTests]],
  ['scripts/unknown.mjs', [toolingTests]]
])('runs full affected projects when %s is ambiguous', (file, expected) => {
  const setup = repo();
  writePath(setup, file);
  const result = validate(setup);
  expect(jestRuns(result)).toEqual(expected);
  expect(result.stdout).toMatch(/^SELECT .*full.*[1-3] suites?/m);
});

test('a deleted or renamed shared input still selects full suites', () => {
  const setup = repo();
  writePath(setup, 'tests/support/time-zone.global-setup.js');
  setup.git('add', '.');
  setup.git('commit', '-qm', 'shared setup');
  rmSync(join(setup.work, 'tests/support/time-zone.global-setup.js'));
  expect(jestRuns(validate(setup))).toEqual([appTests]);
  setup.write('renamed.md', 'tests/support/time-zone.global-setup.js');
  expect(jestRuns(validate(setup))).toEqual([appTests]);
});

test('--full expands only the applicable projects', () => {
  const setup = repo();
  writePath(setup, 'scripts/create-issue.mjs');
  writePath(setup, 'global.css');
  expect(jestRuns(validate(setup, ['--full']))).toEqual([
    appTests,
    toolingTests
  ]);
});

function rebasedIssue(
  upstreamFile: string,
  {
    baseText,
    upstreamText = 'upstream\n',
    issueText = 'issue\n',
    fixtureTsc = ''
  }: {
    baseText?: string;
    upstreamText?: string;
    issueText?: string;
    fixtureTsc?: string;
  } = {}
) {
  const setup = repo();

  if (baseText !== undefined) {
    setup.write(upstreamFile, baseText);
    setup.git('add', upstreamFile);
    setup.git('commit', '-qm', 'upstream input baseline');
  }

  const base = setup.git('rev-parse', 'HEAD');
  const remote = join(setup.dir, 'remote.git');
  execFileSync('git', ['init', '--bare', '-q', remote]);
  setup.git('remote', 'add', 'origin', remote);
  setup.git('push', '-q', 'origin', 'HEAD:main');
  setup.git('switch', '-qc', 'upstream');
  setup.write(upstreamFile, upstreamText);
  setup.git('add', '.');
  setup.git('commit', '-qm', 'upstream');
  setup.git('push', '-q', 'origin', 'HEAD:main');
  setup.git('switch', '-qc', 'issue', base);
  setup.write('a.ts', issueText);
  const check = (base: string) =>
    validate(setup, ['--base', base], '', fixtureTsc);
  expect(check(base).status).toBe(0);
  setup.git('add', '.');
  setup.git('commit', '-qm', 'issue');
  setup.git('rebase', '-q', '-X', 'theirs', 'origin/main');

  const pushLog = join(setup.work, '.git', 'push.log');
  const hook = join(setup.work, '.git', 'hooks', 'pre-push');
  setup.git('config', 'core.hooksPath', join(setup.work, '.git', 'hooks'));
  writeFileSync(hook, '#!/bin/sh\ntouch .git/push.log\n', { mode: 0o755 });
  const ship = () =>
    spawnSync(process.execPath, [resolve('scripts/ship-issue.mjs')], {
      cwd: setup.work,
      encoding: 'utf8'
    });

  const remoteMain = () =>
    setup.git('ls-remote', 'origin', 'refs/heads/main').split('\t')[0];

  return { ...setup, ship, pushLog, check, remoteMain };
}

test('shipping requires fresh validation when a disjoint import breaks the rebased type check', () => {
  const setup = rebasedIssue('c.ts', {
    baseText: 'export const value = 1;\n',
    upstreamText: 'export const value = "upstream";\n',
    issueText:
      "import { value } from './c';\nexport const count: number = value;\n",
    fixtureTsc: resolve('node_modules/typescript/bin/tsc')
  });
  const base = setup.remoteMain();
  const validation = setup.check(base);
  const result = setup.ship();

  expect(validation.status).toBe(2);
  expect(validation.stdout).toContain('FAIL ts-check');
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(
    `Run pnpm run validate:changed --base ${base}`
  );
  expect(existsSync(setup.pushLog)).toBe(false);
  expect(setup.remoteMain()).toBe(base);
});

test('shipping an overlapping rebase lists the paths and never attempts a push', () => {
  const setup = rebasedIssue('a.ts');
  const result = setup.ship();

  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/overlap/i);
  expect(result.stderr).toContain('a.ts');
  expect(existsSync(setup.pushLog)).toBe(false);
});

test('shipping after a README-only rebase reuses the last successful validation', () => {
  const setup = rebasedIssue('README.md', {
    baseText: '# LiftLog\n',
    upstreamText: '# LiftLog updated\n'
  });
  const result = setup.ship();

  expect({ status: result.status, stderr: result.stderr }).toEqual({
    status: 0,
    stderr: expect.any(String)
  });
  expect(existsSync(setup.pushLog)).toBe(true);
  expect(setup.remoteMain()).toBe(setup.git('rev-parse', 'HEAD'));
});

test('shipping requires fresh validation after an edit to shared Jest configuration', () => {
  const setup = rebasedIssue('jest.config.js', {
    baseText: 'module.exports = { testTimeout: 5000 };\n',
    upstreamText: 'module.exports = { testTimeout: 10000 };\n'
  });
  const base = setup.remoteMain();
  const result = setup.ship();

  expect(result.status).toBe(1);
  expect(result.stderr).toContain('jest.config.js');
  expect(result.stderr).toContain(
    `Run pnpm run validate:changed --base ${base}`
  );
  expect(existsSync(setup.pushLog)).toBe(false);
  expect(setup.remoteMain()).toBe(base);
});

test('shipping an overlapping rebase succeeds after validation on the new base', () => {
  const setup = rebasedIssue('a.ts');
  expect(setup.ship().status).toBe(1);

  const base = setup.git('rev-parse', 'origin/main');
  expect(validate(setup, ['--base', base], 'eslint:3').status).toBe(3);
  expect(setup.ship().status).toBe(1);
  expect(existsSync(setup.pushLog)).toBe(false);

  expect(validate(setup, ['--base', base]).status).toBe(0);
  const result = setup.ship();
  expect({ status: result.status, stderr: result.stderr }).toEqual({
    status: 0,
    stderr: expect.any(String)
  });
  expect(existsSync(setup.pushLog)).toBe(true);
  expect(setup.git('rev-parse', 'origin/main')).toBe(
    setup.git('rev-parse', 'HEAD')
  );
});

test('shipping preserves a competing update to main during the push', () => {
  const setup = repo();
  const base = setup.git('rev-parse', 'HEAD');
  const remote = join(setup.dir, 'remote.git');
  execFileSync('git', ['init', '--bare', '-q', remote]);
  setup.git('remote', 'add', 'origin', remote);
  setup.git('push', '-q', 'origin', 'HEAD:main');

  const competing = setup.git(
    `--git-dir=${remote}`,
    'commit-tree',
    `${base}^{tree}`,
    '-p',
    base,
    '-m',
    'competing update'
  );
  setup.write('a.ts', 'issue\n');
  expect(validate(setup, ['--base', base]).status).toBe(0);
  setup.git('add', '.');
  setup.git('commit', '-qm', 'issue');

  const hooks = join(setup.work, '.git', 'hooks');
  setup.git('config', 'core.hooksPath', hooks);
  writeFileSync(
    join(hooks, 'pre-push'),
    `#!/bin/sh\nexec git --git-dir="$2" update-ref refs/heads/main ${competing} ${base}\n`,
    { mode: 0o755 }
  );

  const result = spawnSync(
    process.execPath,
    [resolve('scripts/ship-issue.mjs')],
    {
      cwd: setup.work,
      encoding: 'utf8'
    }
  );

  expect(result.status).toBe(1);
  expect(setup.git(`--git-dir=${remote}`, 'rev-parse', 'refs/heads/main')).toBe(
    competing
  );
});
