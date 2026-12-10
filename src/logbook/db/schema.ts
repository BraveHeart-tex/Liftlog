import {
  DEFAULT_MEASURE,
  MEASURES
} from '@/src/logbook/exercises/measure.domain';
import { generateUuid } from '@/src/lib/utils/uuid.utils';
import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  sqliteTable,
  text,
  uniqueIndex
} from 'drizzle-orm/sqlite-core';

export const exercises = sqliteTable(
  'exercises',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => generateUuid()),
    name: text('name').notNull(),
    normalizedName: text('normalized_name').notNull(),
    measure: text('measure', { enum: MEASURES })
      .notNull()
      .default(DEFAULT_MEASURE),
    isArchived: integer('is_archived', { mode: 'boolean' })
      .notNull()
      .default(false),
    createdAt: integer('created_at')
      .notNull()
      .$defaultFn(() => Date.now())
  },
  table => [
    uniqueIndex('exercises_normalized_name_uidx').on(table.normalizedName),
    check(
      'exercises_measure_check',
      sql.raw(
        `${table.measure.name} IN (${MEASURES.map(measure => `'${measure}'`).join(', ')})`
      )
    )
  ]
);

export type Exercise = typeof exercises.$inferSelect;
