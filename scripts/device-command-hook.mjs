// PreToolUse hook for Claude Code and Codex (Bash): blocks direct adb and agent-device calls,
// which can land on the maintainer's emulator or phone, and names the device stack command
// to use. It guards against habit, not evasion: a call inside a script still runs. It fails
// open: an unreadable payload never blocks the agent.
import { readFileSync } from 'node:fs';

const HEREDOC =
  /<<-?\s*(['"]?)([A-Za-z_]\w*)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g;
const QUOTED = /"(?:\\[\s\S]|[^"\\])*"|'[^']*'/g;
// A tool name where the shell runs a command: at the start, after a separator, or behind
// assignments and runners. Arguments, such as those of `pnpm run device:stack adb`, are not.
const DIRECT_CALL =
  /(?:^|[\n;|&({`])\s*(?:(?:\w+=\S*|command|exec|env|time|npx|timeout\s+\S+|pnpm\s+(?:exec|dlx))\s+)*(?:[\w.~/-]*\/)?(adb|agent-device)(?=[\s;|&)}`]|$)/;

const REPLACEMENT = {
  adb: 'pnpm run device:stack adb <shell|exec-out|pull> [args]',
  'agent-device': 'pnpm run device:stack device <command> [args]'
};

let tool;

try {
  const { tool_input: input } = JSON.parse(readFileSync(0, 'utf8'));
  const command = input.command
    .replace(HEREDOC, '$3\n')
    .replace(QUOTED, text => (/^".*\$\(/s.test(text) ? text : '""'));

  tool = DIRECT_CALL.exec(command)?.[1];
} catch {
  // Fail open.
}

if (tool) {
  console.error(
    `Direct ${tool} calls are blocked: they can reach the maintainer's device. ` +
      `Lease the harness emulator with \`pnpm run device:stack start\`, then use ` +
      `\`${REPLACEMENT[tool]}\`. Recipe: docs/verification.md#recipe.`
  );
  process.exitCode = 2;
}
