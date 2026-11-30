/** @jest-environment node */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { posix } from 'node:path';

const loadModule = createRequire(import.meta.url);
const { projects } = loadModule('../../jest.config.js') as {
  projects: { displayName: string; moduleNameMapper: Record<string, string> }[];
};
const native = projects.find(project => project.displayName === 'native')!;
const workflow = readFileSync('.github/workflows/ci-native.yml', 'utf8');
const nativeInputs = [
  'tests/compat/native/native-modules.test.ts',
  ...Object.values(native.moduleNameMapper).map(path =>
    path.replace('<rootDir>/', '')
  ),
  'tests/import-meta.babel.js',
  'tests/dynamic-import.babel.js',
  'src/theme/theme-preference.ts',
  'assets/images/icon.png',
  'assets/images/android-icon-foreground.png',
  'assets/images/android-icon-background.png',
  'assets/images/android-icon-monochrome.png',
  'assets/images/splash-icon.png'
];

test.each(['pull_request', 'push'])(
  '%s runs native Jest for isolated inputs and skips docs-only changes',
  event => {
    const eventBlock = workflow.match(
      new RegExp(`^  ${event}:\\n((?:^ {4}[^\\n]*\\n)+)`, 'm')
    )?.[1];
    const paths = eventBlock?.match(
      /^    paths:\n((?:^      - [^\n]*\n)+)/m
    )?.[1];
    expect(paths).toBeDefined();

    const patterns = Array.from(
      paths!.matchAll(/^      - '([^']+)'$/gm),
      match => match[1]
    );

    function triggers(path: string) {
      return patterns.reduce((included, pattern) => {
        const excluded = pattern.startsWith('!');

        return posix.matchesGlob(path, excluded ? pattern.slice(1) : pattern)
          ? !excluded
          : included;
      }, false);
    }

    expect(nativeInputs.filter(path => !triggers(path))).toEqual([]);
    expect(triggers('docs/verification.md')).toBe(false);
  }
);
