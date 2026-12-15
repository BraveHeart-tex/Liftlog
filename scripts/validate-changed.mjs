import { spawnSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative } from 'node:path';

// eslint-disable-next-line no-restricted-imports
import {
  changedPaths,
  changes,
  git,
  validationRecord,
  workingTree
} from './validation-state.mjs';

const baseFlag = process.argv.indexOf('--base');
const base = baseFlag === -1 ? 'HEAD' : process.argv[baseFlag + 1];
const baseCommit = git('rev-parse', '--verify', `${base}^{commit}`);
const tree = workingTree();
const files = changedPaths(baseCommit, tree, '--diff-filter=d').sort();
// Git reports both sides of a rename as separate paths. Keep removed inputs for Jest.
const paths = changedPaths(baseCommit, tree);
const present = new Set(files);
const removed = new Set(paths.filter(file => !present.has(file)));
const full = process.argv.includes('--full');

function recordSuccess() {
  if (workingTree() !== tree) {
    process.stderr.write(
      'Files changed during validation. Run validate:changed again.\n'
    );

    return 1;
  }

  writeFileSync(
    validationRecord(),
    JSON.stringify({
      base: baseCommit,
      paths,
      changes: changes(baseCommit, tree)
    })
  );

  return 0;
}

if (paths.length === 0) {
  process.stdout.write(`No changed files since ${base}.\n`);
  process.exit(recordSuccess());
}

const codePattern = /\.(ts|tsx|js|mjs|cjs)$/;
const code = files.filter(file => codePattern.test(file));
const projects = {
  test: {
    command: 'test',
    suites:
      /^tests\/(?:compat\/app|components|db|features|lib)\/.+\.test\.tsx?$/,
    support:
      /^(?:tests\/(?:compat\/app|components|db|features|lib|support|mocks)\/|src\/db\/migrations\/)/
  },
  tooling: {
    command: 'test:tooling',
    suites: /^tests\/tooling\/.+\.test\.ts$/,
    support:
      /^(?:tests\/tooling\/|scripts\/|(?:eslint\.config\.mjs|fingerprint\.config\.js)$)/
  },
  native: {
    command: 'test:native',
    suites: /^tests\/(?:compat\/native\/.+\.test\.tsx?|native\/.+\.test\.ts)$/,
    support:
      /^(?:tests\/(?:compat\/native|native|mocks)\/|(?:plugins|modules|config)\/|assets\/sounds\/)/
  }
};

const shared =
  /^(?:package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.nvmrc|(?:jest|babel|metro)\.config\.[cm]?js|tsconfig\.json|app\.json|tests\/[^/]+\.babel\.js)$/;
const typography = 'tests/components/ui/typography-weight.test.ts';
const release = 'tests/native/android-release-config.test.ts';
const buildKey = 'tests/tooling/device-stack-build-key.test.ts';
// These suites read or execute inputs outside Jest's import graph.
const mappings = {
  test: [
    [/^global\.css$/, typography, 'tests/lib/theme/theme-colors.test.ts'],
    [/^src\/.*\.tsx?$/, typography]
  ],
  tooling: [
    [
      /^scripts\/(create-issue|publish-tickets)\.mjs$/,
      'tests/tooling/create-issue.test.ts'
    ],
    [
      /^scripts\/(validate-changed|validation-state|ship-issue)\.mjs$/,
      'tests/tooling/validate-changed.test.ts'
    ],
    [
      /^scripts\/(start-issue|finish-issue|new-worktree|agent-format-hook|device-command-hook|sandbox-issue|doc-links)\.mjs$/,
      file =>
        file
          .replace(/^scripts\//, 'tests/tooling/')
          .replace(/\.mjs$/, '.test.ts')
    ],
    [/^(plugins|modules)\/|^src\/app\/\(tabs\)\/_layout\.tsx$/, buildKey]
  ],
  native: [
    [
      /^plugins\/|^config\/android-release\.json$|^modules\/liftlog-exact-alarm\//,
      release
    ],
    [
      /^(?:scripts\/android-profile\/build\.sh|\.github\/workflows\/profile-android(?:-build)?\.yml)$/,
      release
    ],
    [
      /^scripts\/(?:build-android-release-single-arch|verify-android-release)\.sh$|^scripts\/prepare-android-release\.mjs$/,
      release
    ]
  ]
};

function selection(name, project) {
  const modes = new Set();
  const suites = new Set();
  const related = [];
  let all = false;

  for (const file of paths) {
    if (project.suites.test(file)) {
      if (present.has(file)) {
        modes.add('direct');
        suites.add(file);
      }

      continue;
    }

    const mapped = mappings[name]
      .filter(([pattern]) => pattern.test(file))
      .flatMap(([, ...targets]) =>
        targets.map(target =>
          typeof target === 'function' ? target(file) : target
        )
      );

    if (mapped.length) {
      modes.add('mapped');

      for (const suite of mapped) {
        if (!removed.has(suite)) {
          suites.add(suite);
        }
      }
    }

    const source = file.startsWith('src/') && codePattern.test(file);

    if (
      shared.test(file) ||
      (project.support.test(file) && !mapped.length) ||
      (source && !present.has(file) && name !== 'tooling') ||
      (name === 'test' &&
        codePattern.test(file) &&
        !source &&
        !/^(tests|scripts|plugins|modules|config)\//.test(file))
    ) {
      all = true;
    } else if (source && name !== 'tooling') {
      related.push(file);
    }
  }

  return { all, modes, suites, related };
}

function runJest(name, project, plan, fd) {
  const args = ['run', project.command];
  const list = (...filters) => {
    const result = spawnSync(
      'pnpm',
      [...args, '--listTests', '--json', '--runInBand', ...filters],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', fd] }
    );

    if (result.status !== 0) {
      return { status: result.status ?? 1 };
    }

    try {
      return {
        paths: JSON.parse(result.stdout).map(file =>
          isAbsolute(file) ? relative(process.cwd(), file) : file
        )
      };
    } catch {
      writeFileSync(
        fd,
        `Could not read Jest's suite list:\n${result.stdout}\n`
      );

      return { status: 1 };
    }
  };

  const { modes, suites, related } = plan;

  if (!plan.all && related.length && !(full && suites.size)) {
    const found = list('--findRelatedTests', ...related);

    if (!found.paths) {
      return found.status;
    }

    if (found.paths.length) {
      modes.add('related');
    }

    for (const suite of found.paths) {
      suites.add(suite);
    }
  }

  if (!plan.all && !suites.size) {
    process.stdout.write(`SELECT ${name} related (0 suites)\n`);

    return 0;
  }

  const runAll = plan.all || full;
  let count = suites.size;

  if (runAll) {
    const found = list();

    if (!found.paths) {
      return found.status;
    }

    count = found.paths.length;
  }

  const mode = runAll ? 'full' : [...modes].sort().join('+');
  process.stdout.write(
    `SELECT ${name} ${mode} (${count} ${count === 1 ? 'suite' : 'suites'})\n`
  );

  if (!runAll) {
    args.push('--runTestsByPath', ...[...suites].sort());
  }

  return spawnSync('pnpm', args, { stdio: ['ignore', fd, fd] }).status ?? 1;
}

const stages = [
  code.length && ['ts-check', ['run', 'ts-check']],
  code.length && ['eslint', ['exec', 'eslint', '--no-warn-ignored', ...code]],
  files.length && [
    'prettier',
    ['exec', 'prettier', '--check', '--ignore-unknown', ...files]
  ],
  // Knip reads the whole project in about 2 s. A dropped import or a removed file can orphan
  // another file, export or dependency, and the fix would invalidate this run's record.
  (code.length ||
    [...removed].some(file => codePattern.test(file)) ||
    paths.includes('package.json')) && ['knip', ['run', 'knip']]
].filter(Boolean);

for (const [name, project] of Object.entries(projects)) {
  const plan = selection(name, project);

  if (plan.all || plan.suites.size || plan.related.length) {
    stages.push([name, fd => runJest(name, project, plan, fd)]);
  }
}

const logs = mkdtempSync(join(tmpdir(), 'validate-changed-'));
const results = [];
let failure = 0;

for (const [name, args] of stages) {
  if (failure) {
    process.stdout.write(`SKIP ${name}\n`);
    results.push(`${name} SKIP`);
    continue;
  }

  const log = join(logs, `${name}.log`);
  const fd = openSync(log, 'w');
  const started = Date.now();
  process.stdout.write(`START ${name}\n`);
  const status =
    typeof args === 'function'
      ? args(fd)
      : (spawnSync('pnpm', args, { stdio: ['ignore', fd, fd] }).status ?? 1);
  closeSync(fd);
  const elapsed = `${((Date.now() - started) / 1000).toFixed(1)}s`;

  if (status === 0) {
    process.stdout.write(`PASS ${name} ${elapsed} ${log}\n`);
    results.push(`${name} PASS`);
  } else {
    process.stdout.write(`FAIL ${name} ${elapsed} exit ${status} ${log}\n`);
    results.push(`${name} FAIL (exit ${status})`);
    failure = status;
  }
}

if (!failure) {
  failure = recordSuccess();
}

process.stdout.write(
  `Summary: ${failure ? 'FAIL' : 'PASS'} - ${results.join(', ')}\n`
);
process.exit(failure);
