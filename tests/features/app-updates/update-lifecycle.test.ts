import { createUpdateLifecycle } from '@/src/features/app-updates/update-lifecycle';
import assert from 'node:assert/strict';

let consoleError: jest.SpyInstance;

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

test('startup cancels the completion notification then reconciles once', async () => {
  const calls: string[] = [];
  const lifecycle = createUpdateLifecycle({
    coordinator: {
      reconcile: async () => calls.push('reconcile'),
      foregrounded: async () => calls.push('foreground')
    },
    cancelCompletionNotification: async () => calls.push('cancel-notification'),
    getCompletion: async () => null,
    acknowledgeCompletion: async () => false,
    showCompletion: () => calls.push('show-completion'),
    keepExclusion: () => calls.push('exclude')
  });

  await lifecycle.started();

  assert.deepEqual(calls, ['cancel-notification', 'reconcile']);
});

test('startup shows then acknowledges a proven completion exactly once', async () => {
  const shown: unknown[] = [];
  let pending = {
    attemptId: 'attempt-1',
    installedVersionName: '1.1.0',
    installedVersionCode: 11
  };
  const lifecycle = createUpdateLifecycle({
    coordinator: {
      reconcile: async () => undefined,
      foregrounded: async () => undefined
    },
    cancelCompletionNotification: async () => undefined,
    getCompletion: async () => pending,
    acknowledgeCompletion: async attemptId => {
      if (pending?.attemptId !== attemptId) {
        return false;
      }

      const completion = pending;
      pending = null as never;

      return Boolean(completion);
    },
    showCompletion: completion => shown.push(completion),
    keepExclusion: () => undefined
  });

  await lifecycle.started();
  await lifecycle.started();

  assert.deepEqual(shown, [
    {
      attemptId: 'attempt-1',
      installedVersionName: '1.1.0',
      installedVersionCode: 11
    }
  ]);
});

test('startup retains completion when snackbar queuing fails', async () => {
  let acknowledged = false;
  const lifecycle = createUpdateLifecycle({
    coordinator: {
      reconcile: async () => undefined,
      foregrounded: async () => undefined
    },
    cancelCompletionNotification: async () => undefined,
    getCompletion: async () => ({
      attemptId: 'attempt-1',
      installedVersionName: '1.1.0',
      installedVersionCode: 11
    }),
    acknowledgeCompletion: async () => {
      acknowledged = true;

      return true;
    },
    showCompletion: () => {
      throw new Error('snackbar unavailable');
    },
    keepExclusion: () => undefined
  });

  await lifecycle.started();

  assert.equal(acknowledged, false);
});

test('concurrent startup calls present one completion once', async () => {
  let releaseCompletion!: () => void;
  let completionReads = 0;
  let shows = 0;
  const lifecycle = createUpdateLifecycle({
    coordinator: {
      reconcile: async () => undefined,
      foregrounded: async () => undefined
    },
    cancelCompletionNotification: async () => undefined,
    getCompletion: async () => {
      completionReads += 1;
      await new Promise<void>(resolve => {
        releaseCompletion = resolve;
      });

      return {
        attemptId: 'attempt-1',
        installedVersionName: '1.1.0',
        installedVersionCode: 11
      };
    },
    acknowledgeCompletion: async () => true,
    showCompletion: () => {
      shows += 1;
    },
    keepExclusion: () => undefined
  });

  const first = lifecycle.started();
  const concurrent = lifecycle.started();
  await new Promise(resolve => setImmediate(resolve));
  releaseCompletion();
  await Promise.all([first, concurrent]);

  assert.equal(completionReads, 1);
  assert.equal(shows, 1);
});

test('startup notification cleanup failure does not block completion', async () => {
  const calls: string[] = [];
  const lifecycle = createUpdateLifecycle({
    coordinator: {
      reconcile: async () => calls.push('reconcile'),
      foregrounded: async () => undefined
    },
    cancelCompletionNotification: async () => {
      throw new Error('notification unavailable');
    },
    getCompletion: async () => ({
      attemptId: 'attempt-1',
      installedVersionName: '1.1.0',
      installedVersionCode: 11
    }),
    acknowledgeCompletion: async () => {
      calls.push('acknowledge');

      return true;
    },
    showCompletion: () => calls.push('show'),
    keepExclusion: () => undefined
  });

  await lifecycle.started();

  assert.deepEqual(calls, ['reconcile', 'show', 'acknowledge']);
});

test('a rejected startup reconcile is logged locally, keeps exclusion and skips completion', async () => {
  const calls: string[] = [];
  const lifecycle = createUpdateLifecycle({
    coordinator: {
      reconcile: async () => {
        throw Object.assign(new Error('/data/user/0/app/cache/candidate.apk'), {
          code: 'UPDATER_STATE_WRITE_FAILED'
        });
      },
      foregrounded: async () => undefined
    },
    cancelCompletionNotification: async () => undefined,
    getCompletion: async () => {
      calls.push('completion');

      return null;
    },
    acknowledgeCompletion: async () => false,
    showCompletion: () => undefined,
    keepExclusion: () => calls.push('exclude')
  });

  await lifecycle.started();

  assert.deepEqual(calls, ['exclude']);
  expect(consoleError.mock.calls).toEqual([
    [
      'Application update reconciliation failed',
      {
        operation: 'startup_reconcile',
        errorCode: 'UPDATER_STATE_WRITE_FAILED'
      }
    ]
  ]);
});

test('a rejected foreground reconcile is logged locally without the raw error', async () => {
  const lifecycle = createUpdateLifecycle({
    coordinator: {
      reconcile: async () => undefined,
      foregrounded: async () => {
        throw new Error('native state unavailable');
      }
    },
    cancelCompletionNotification: async () => undefined,
    getCompletion: async () => null,
    acknowledgeCompletion: async () => false,
    showCompletion: () => undefined,
    keepExclusion: () => undefined
  });

  await lifecycle.foregrounded();

  expect(consoleError.mock.calls).toEqual([
    [
      'Application update reconciliation failed',
      { operation: 'foreground_reconcile', errorCode: 'UPDATE_UNEXPECTED' }
    ]
  ]);
});

test('unknown native ownership keeps exclusion active when reconciliation fails', async () => {
  let excluded = false;
  const lifecycle = createUpdateLifecycle({
    coordinator: {
      reconcile: async () => undefined,
      foregrounded: async () => {
        throw new Error('unknown ownership');
      }
    },
    cancelCompletionNotification: async () => undefined,
    getCompletion: async () => null,
    acknowledgeCompletion: async () => false,
    showCompletion: () => undefined,
    keepExclusion: () => {
      excluded = true;
    }
  });

  await lifecycle.foregrounded();

  assert.equal(excluded, true);
});

test('foreground uses coordinator foreground orchestration instead of startup reconciliation', async () => {
  const calls: string[] = [];
  const lifecycle = createUpdateLifecycle({
    coordinator: {
      reconcile: async () => calls.push('startup'),
      foregrounded: async () => calls.push('foreground')
    },
    cancelCompletionNotification: async () => calls.push('cancel'),
    getCompletion: async () => null,
    acknowledgeCompletion: async () => false,
    showCompletion: () => undefined,
    keepExclusion: () => undefined
  });

  await lifecycle.foregrounded();

  assert.deepEqual(calls, ['foreground']);
});
