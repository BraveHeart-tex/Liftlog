import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const hook = resolve('scripts/device-command-hook.mjs');

function run(input: string) {
  return spawnSync('node', [hook], { input, encoding: 'utf8' });
}

const runCommand = (command: string) =>
  run(JSON.stringify({ tool_input: { command } }));

// Catches a hook that lets an agent drive whichever device is online.
test.each([
  ['adb devices', 'device:stack adb'],
  ['cd /repo && adb -s emulator-5554 shell input tap 1 2', 'device:stack adb'],
  ['a(){ adb "$@"; }; a shell ls', 'device:stack adb'],
  ['echo "$(adb shell wm density)"', 'device:stack adb'],
  ['FOO=1 timeout 5 ~/Library/Android/sdk/adb shell ls', 'device:stack adb'],
  ['npx agent-device snapshot -i', 'device:stack device']
])('blocks %s', (command, replacement) => {
  const result = runCommand(command);

  expect(result.status).toBe(2);
  expect(result.stderr).toContain(replacement);
});

// Catches a hook that blocks the device stack itself, or text that only mentions the tools.
test.each([
  'pnpm run device:stack adb shell wm density',
  'pnpm run device:stack device snapshot -i',
  "rg -n 'x; adb shell' docs",
  'rg adb docs | head',
  'git commit -m "docs: explain\nadb shell"',
  "cat > notes.md <<'EOF'\nadb shell ls\nEOF\nls"
])('allows %s', command => {
  expect(runCommand(command).status).toBe(0);
});

test('fails open on an unreadable payload', () => {
  expect(run('not json').status).toBe(0);
  expect(run('{}').status).toBe(0);
});
