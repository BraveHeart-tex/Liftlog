// `device <command> [args]` runs agent-device on this worktree's lease and nothing else. It
// guards host agents against accidental misuse; it is not a security boundary
// (docs/adr/0009-sandboxed-agents-reach-device-stacks-through-a-lease-broker.md).
const DEVICE_COMMANDS = new Set([
  'alert',
  'appstate',
  'back',
  'cdp',
  'click',
  'clipboard',
  'close',
  'diff',
  'fill',
  'find',
  'focus',
  'gesture',
  'get',
  'home',
  'is',
  'keyboard',
  'longpress',
  'metro',
  'open',
  'orientation',
  'press',
  'react-devtools',
  'react-native',
  'record',
  'screenshot',
  'scroll',
  'settings',
  'snapshot',
  'swipe',
  'type',
  'wait'
]);
// Every spelling of the agent-device flags that select a device, app, session, Metro,
// config, daemon or remote endpoint; the wrapper passes the lease's own.
const TARGETING_FLAGS = [
  '--platform',
  '--target',
  '--device',
  '--udid',
  '--serial',
  '--ios-simulator-device-set',
  '--android-device-allowlist',
  '--app',
  '--target-app',
  '--activity',
  '--launch-args',
  '--session',
  '--session-lock',
  '--session-isolation',
  '--metro-host',
  '--metro-port',
  '--bundle-url',
  '--launch-url',
  '--url',
  '--config',
  '--remote-config',
  '--state-dir',
  '--daemon-base-url',
  '--daemon-auth-token',
  '--daemon-transport',
  '--daemon-server-mode',
  '--remote',
  '--tenant',
  '--run-id',
  '--lease-id',
  '--lease-backend',
  '--provider',
  '--provider-session',
  '--header'
];
// The only flags `open` takes beside its targets.
const OPEN_FLAGS = [
  '--relaunch',
  '--foreground',
  '--no-record',
  '--test-ime',
  '--no-test-ime',
  '--json',
  '--cost',
  '--debug',
  '--verbose',
  '-v'
];
const OPEN_VALUE_FLAGS = ['--timeout', '--wait', '--level'];

export const refused = reason =>
  new Error(`REFUSED: ${reason}; nothing was run.`);
const spells = (arg, flag) => arg === flag || arg.startsWith(`${flag}=`);

// `open` targets the app package or app links; a dev-client link would pick another Metro.
function checkOpen(args, packageName, scheme) {
  const targets = [];

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (OPEN_VALUE_FLAGS.includes(arg)) {
      index += 1;
    } else if (
      !OPEN_FLAGS.includes(arg) &&
      !OPEN_VALUE_FLAGS.some(flag => arg.startsWith(`${flag}=`))
    ) {
      if (arg.startsWith('-')) {
        throw refused(`open does not take ${arg}`);
      }

      targets.push(arg);
    }
  }

  const appLink = target => {
    const lower = target.toLowerCase();

    return (
      lower.startsWith(`${scheme}://`) &&
      !lower.startsWith(`${scheme}://expo-development-client`)
    );
  };

  const valid =
    targets.length > 0 &&
    targets.length <= 2 &&
    (targets[0] === packageName || appLink(targets[0])) &&
    targets.slice(1).every(appLink);

  if (!valid) {
    throw refused(
      `open takes ${packageName} and ${scheme}:// app links only, not ${JSON.stringify(targets)}`
    );
  }
}

export function checkDeviceCommand(command, args, packageName, scheme) {
  if (!DEVICE_COMMANDS.has(command)) {
    throw refused(
      `${command ? `\`${command}\`` : 'no command'} is not a lease command; the allowed commands are ${[...DEVICE_COMMANDS].join(', ')}`
    );
  }

  for (const arg of args) {
    if (arg === '--') {
      throw refused('`--` is not accepted');
    }

    const flag = TARGETING_FLAGS.find(name => spells(arg, name));

    if (flag) {
      throw refused(`${flag} selects a target, and the lease sets its own`);
    }
  }

  if (command === 'close' && args.some(arg => spells(arg, '--shutdown'))) {
    throw refused(
      'close --shutdown stops the emulator; run `pnpm run device:stack stop`'
    );
  }

  if (command === 'metro' && args[0] !== 'reload') {
    throw refused('metro takes only reload');
  }

  if (command === 'open') {
    checkOpen(args, packageName, scheme);
  }
}
