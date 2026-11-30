import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { findBrokenLinks, slugify } from '@/scripts/doc-links.mjs';

test('the CLI reports a removed non-Markdown target in unchanged tracked Markdown', () => {
  const root = mkdtempSync(join(tmpdir(), 'doc-links-'));
  const script = resolve(__dirname, '../../scripts/doc-links.mjs');
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root });
  const check = () =>
    spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8' });

  try {
    git('init', '--quiet');
    writeFileSync(join(root, 'README.md'), '[script](target.mjs)\n');
    writeFileSync(join(root, 'target.mjs'), 'export {};\n');
    git('add', 'README.md', 'target.mjs');
    expect(check().status).toBe(0);

    git('rm', '-f', 'target.mjs');
    const result = check();

    expect(result.status).toBe(1);
    expect(result.stderr.trim()).toBe('README.md: target.mjs (no such file)');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('reports a missing heading and a missing file', () => {
  const root = mkdtempSync(join(tmpdir(), 'doc-links-'));

  try {
    writeFileSync(join(root, 'target.md'), '# Target\n\n## Done when\n');
    writeFileSync(
      join(root, 'source.md'),
      [
        '[ok](target.md#done-when)',
        '[self](#source)',
        '[gone](target.md#renamed)',
        '[missing](absent.md)',
        '`[code](absent.md)`',
        '# Source'
      ].join('\n')
    );

    assert.deepEqual(findBrokenLinks(root, ['source.md']), [
      'source.md: target.md#renamed (no such heading)',
      'source.md: absent.md (no such file)'
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('slugs headings as GitHub does', () => {
  assert.equal(
    slugify('Agent-safe `EPERM` handling!'),
    'agent-safe-eperm-handling'
  );
  assert.equal(slugify('Size & limits'), 'size--limits');
});
