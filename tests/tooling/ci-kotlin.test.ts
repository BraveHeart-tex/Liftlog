import { readFileSync } from 'node:fs';
import { posix } from 'node:path';

const workflow = readFileSync('.github/workflows/ci-kotlin.yml', 'utf8');
const prebuildInputs = [
  '.nvmrc',
  'assets/images/icon.png',
  'assets/images/android-icon-foreground.png',
  'assets/images/android-icon-background.png',
  'assets/images/android-icon-monochrome.png',
  'assets/images/splash-icon.png',
  'assets/sounds/rest_timer_finished.wav'
];

test.each(['pull_request', 'push'])(
  'Kotlin CI on %s selects isolated prebuild inputs and skips docs',
  event => {
    const eventBlock = workflow.match(
      new RegExp(`^  ${event}:\\n((?:^ {4}.*\\n)+)`, 'm')
    )?.[1];
    const paths = eventBlock?.match(/^    paths:\n((?:^ {6}- .*\n)+)/m)?.[1];

    expect(paths).toBeDefined();

    const patterns = Array.from(
      paths?.matchAll(/^ {6}- ['"]?([^'"\n]+)['"]?$/gm) ?? [],
      ([, pattern]) => pattern
    );
    const triggers = (file: string) => {
      const match = patterns.findLast(pattern =>
        posix.matchesGlob(file, pattern.replace(/^!/, ''))
      );

      return match !== undefined && !match.startsWith('!');
    };

    expect(prebuildInputs.filter(file => !triggers(file))).toEqual([]);
    expect(triggers('docs/verification.md')).toBe(false);
  }
);
