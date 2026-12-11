import type { DrizzleDb } from '@/src/db/client';
import { appMeta } from '@/src/db/schema';
import { eq } from 'drizzle-orm';
import type { UpdatePersistence } from './update-coordinator';
import type { UpdateCache } from './update.types';

const UPDATE_CACHE_KEY = 'app_updates.discovery_cache_v1';

function parseCache(value: string | undefined): UpdateCache | undefined {
  if (!value) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(value) as Partial<UpdateCache>;

    const hasValidSuccessfulCheck = Number.isFinite(
      parsed.lastSuccessfulCheckAt
    );
    const hasValidAutomaticCheck = Number.isFinite(parsed.lastAutomaticCheckAt);

    if (!hasValidSuccessfulCheck && !hasValidAutomaticCheck) {
      return undefined;
    }

    return parsed as UpdateCache;
  } catch {
    return undefined;
  }
}

export function createUpdateRepository(db: DrizzleDb): UpdatePersistence {
  return {
    read() {
      return parseCache(
        db.select().from(appMeta).where(eq(appMeta.key, UPDATE_CACHE_KEY)).get()
          ?.value
      );
    },
    write(cache) {
      db.insert(appMeta)
        .values({ key: UPDATE_CACHE_KEY, value: JSON.stringify(cache) })
        .onConflictDoUpdate({
          target: appMeta.key,
          set: { value: JSON.stringify(cache) }
        })
        .run();
    }
  };
}
