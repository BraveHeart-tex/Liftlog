import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

const script = resolve('scripts/start-issue.mjs');
const directories: string[] = [];
const url = 'https://github.com/BraveHeart-tex/Liftlog/issues/42';

// A fake `gh` first on PATH: answers from a fixture and logs every call, so the script runs
// end to end without touching the real board. GraphQL calls are keyed by what they read;
// item-edit stores the Status the item read-back reports.
const fakeGh = `#!/usr/bin/env node
const { appendFileSync, readFileSync, writeFileSync } = require('node:fs')
const args = process.argv.slice(2)
appendFileSync(process.env.FAKE_GH_LOG, JSON.stringify(args) + '\\n')
const path = process.env.FAKE_GH_FIXTURE
const fixture = JSON.parse(readFileSync(path, 'utf8'))
const project = args[0] === 'project' || args[1] === 'graphql'
if (project && fixture.missingScope) {
  process.stderr.write('error: your authentication token is missing required scopes [read:project]')
  process.exit(1)
}
const query = args.find(a => a.startsWith('query=')) ?? ''
const key = args[1] !== 'graphql' ? args.slice(0, 2).join(' ')
  : query.includes('field(name:') ? 'graphql project'
  : query.includes('items(') ? 'graphql items'
  : 'graphql node'
if (key === 'project item-edit') {
  fixture.status = fixture.options[args[args.indexOf('--single-select-option-id') + 1]]
  writeFileSync(path, JSON.stringify(fixture))
}
const node = { data: { node: { project: { id: 'PVT_liftlog' }, content: { number: 42, repository: { nameWithOwner: 'BraveHeart-tex/Liftlog' } }, fieldValues: { nodes: [{ name: fixture.status, field: { name: 'Status' } }] } } } }
const response = key === 'graphql node' ? node : fixture.responses[key]
if (response === undefined) process.exit(1)
process.stdout.write(JSON.stringify(response))
`;

type Issue = {
  state?: string;
  blockedBy?: { number: number; state: string }[];
};

function start(
  { state = 'OPEN', blockedBy = [] }: Issue = {},
  {
    inProject = true,
    missingScope = false,
    repository = 'BraveHeart-tex/Liftlog'
  } = {}
) {
  const dir = mkdtempSync(join(tmpdir(), 'start-issue-'));
  directories.push(dir);
  writeFileSync(join(dir, 'gh'), fakeGh);
  chmodSync(join(dir, 'gh'), 0o755);
  const log = join(dir, 'calls.log');
  writeFileSync(log, '');
  const responses = {
    'issue view': {
      number: 42,
      title: 'Log a set',
      url,
      body: 'What to build',
      state,
      comments: [
        {
          author: { login: 'ana' },
          createdAt: '2026-11-14T00:00:00Z',
          body: 'Brief'
        }
      ],
      parent: { number: 7, state: 'OPEN', title: 'Parent' },
      subIssues: { nodes: [{ number: 43, state: 'CLOSED' }] },
      blockedBy: { nodes: blockedBy }
    },
    'graphql project': {
      data: {
        user: {
          projectV2: {
            id: 'PVT_liftlog',
            priority: {
              id: 'F_priority',
              options: [{ id: 'O_high', name: 'In progress' }]
            },
            status: {
              id: 'F_status',
              options: [
                { id: 'O_todo', name: 'To Do' },
                { id: 'O_progress', name: 'In progress' }
              ]
            }
          }
        }
      }
    },
    'graphql items': {
      data: {
        user: {
          projectV2: {
            items: {
              nodes: [
                { id: 'I_other', content: { number: 421, url } },
                ...(inProject
                  ? [
                      {
                        id: 'I_existing',
                        content: {
                          number: 42,
                          url,
                          repository: {
                            nameWithOwner: repository
                          }
                        }
                      }
                    ]
                  : [])
              ]
            }
          }
        }
      }
    },
    'project item-add': { id: 'I_added' },
    'project item-edit': {}
  };
  const fixture = join(dir, 'fixture.json');
  writeFileSync(
    fixture,
    JSON.stringify({
      responses,
      missingScope,
      status: 'To Do',
      options: { O_todo: 'To Do', O_progress: 'In progress' }
    })
  );
  const result = spawnSync(process.execPath, [script, '42'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${dir}${delimiter}${process.env.PATH}`,
      FAKE_GH_LOG: log,
      FAKE_GH_FIXTURE: fixture
    }
  });
  const calls = readFileSync(log, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line) as string[]);

  return { ...result, calls };
}

const projectCalls = (calls: string[][]) =>
  calls.filter(args => args[0] === 'project' || args[1] === 'graphql');
const edit = (item: string) => [
  ...['project', 'item-edit', '--id', item, '--project-id', 'PVT_liftlog'],
  ...['--field-id', 'F_status', '--single-select-option-id', 'O_progress']
];

afterEach(() =>
  directories.splice(0).forEach(dir => rmSync(dir, { recursive: true }))
);

test('refuses a closed issue without touching the Project', () => {
  const { status, stderr, calls } = start({ state: 'CLOSED' });
  assert.notEqual(status, 0);
  assert.match(stderr, /#42 is closed/);
  assert.deepEqual(projectCalls(calls), []);
});

test('refuses an issue with an open blocker and names the open blockers', () => {
  const { status, stderr, calls } = start({
    blockedBy: [
      { number: 10, state: 'CLOSED' },
      { number: 11, state: 'OPEN' }
    ]
  });
  assert.notEqual(status, 0);
  assert.match(stderr, /open blockers: #11\./);
  assert.deepEqual(projectCalls(calls), []);
});

test('sets an issue already in the Project to In progress, with IDs found by name', () => {
  const { status, calls } = start();
  assert.equal(status, 0);
  assert.equal(
    calls.some(args => args[1] === 'item-add'),
    false
  );
  const lookup = calls.find(args => args.some(a => a.includes('items(')));
  assert.ok(lookup?.includes('filter=repo:BraveHeart-tex/Liftlog #42'));
  assert.deepEqual(calls.at(-2), edit('I_existing'));
  assert.ok(calls.at(-1)?.includes('id=I_existing'));
});

test('adds an issue missing from the Project, then sets it to In progress', () => {
  const { status, calls } = start({}, { inProject: false });
  assert.equal(status, 0);
  const add = calls.findIndex(args => args[1] === 'item-add');

  for (const arg of ['4', '--url', url]) {
    assert.ok(calls[add].includes(arg));
  }

  assert.deepEqual(calls[add + 1], edit('I_added'));
  assert.ok(calls[add + 2].includes('id=I_added'));
});

test('prints the issue, its relations and the base commit', () => {
  const head = execFileSync('git', ['rev-parse', 'HEAD'], {
    encoding: 'utf8'
  }).trim();
  assert.deepEqual(JSON.parse(start().stdout), {
    issue: {
      number: 42,
      title: 'Log a set',
      url,
      body: 'What to build',
      comments: [
        { author: 'ana', createdAt: '2026-11-14T00:00:00Z', body: 'Brief' }
      ]
    },
    parent: { number: 7, state: 'OPEN' },
    subIssues: [{ number: 43, state: 'CLOSED' }],
    blockedBy: [],
    base: head
  });
});

test('a missing project scope tells the user how to grant it', () => {
  const { status, stderr } = start({}, { missingScope: true });
  assert.notEqual(status, 0);
  assert.match(stderr, /gh auth refresh -s project/);
});

test('refuses a Project item for the same number in another repository', () => {
  const { status, stderr, calls } = start(
    {},
    { repository: 'BraveHeart-tex/Meddies' }
  );
  assert.notEqual(status, 0);
  assert.match(stderr, /belongs to BraveHeart-tex\/Meddies/);
  assert.equal(
    calls.some(args => ['item-add', 'item-edit'].includes(args[1])),
    false
  );
});
