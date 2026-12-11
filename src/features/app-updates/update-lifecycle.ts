import type { UpdateCompletionAcknowledgement } from '@/modules/liftlog-updater/src/types';
import { updaterErrorCode } from './update-attempt-coordinator';

type ReconciliationOperation = 'startup_reconcile' | 'foreground_reconcile';

interface UpdateLifecycleDependencies {
  coordinator: {
    reconcile(): Promise<unknown>;
    foregrounded(): Promise<unknown>;
  };
  cancelCompletionNotification(): Promise<unknown>;
  getCompletion(): Promise<UpdateCompletionAcknowledgement | null>;
  acknowledgeCompletion(attemptId: string): Promise<boolean>;
  showCompletion(completion: UpdateCompletionAcknowledgement): void;
  keepExclusion(): void;
}

function logReconciliationFailure(
  error: unknown,
  operation: ReconciliationOperation
) {
  // The raw error stays out: native messages can carry local paths.
  console.error('Application update reconciliation failed', {
    operation,
    errorCode: updaterErrorCode(error)
  });
}

export function createUpdateLifecycle(
  dependencies: UpdateLifecycleDependencies
) {
  let startupInFlight: Promise<void> | undefined;

  const runStartup = async () => {
    try {
      await dependencies.cancelCompletionNotification();
    } catch {
      // Notification cleanup must not block reconciliation or startup.
    }

    try {
      await dependencies.coordinator.reconcile();
    } catch (error) {
      dependencies.keepExclusion();
      logReconciliationFailure(error, 'startup_reconcile');

      return;
    }

    try {
      const completion = await dependencies.getCompletion();

      if (completion) {
        dependencies.showCompletion(completion);
        await dependencies.acknowledgeCompletion(completion.attemptId);
      }
    } catch {
      // Durable native state can retry completion on a later startup.
    }
  };

  const started = () => {
    if (!startupInFlight) {
      startupInFlight = runStartup().finally(() => {
        startupInFlight = undefined;
      });
    }

    return startupInFlight;
  };

  return {
    started,
    foregrounded: async () => {
      try {
        await dependencies.coordinator.foregrounded();
      } catch (error) {
        dependencies.keepExclusion();
        logReconciliationFailure(error, 'foreground_reconcile');
      }
    }
  };
}
