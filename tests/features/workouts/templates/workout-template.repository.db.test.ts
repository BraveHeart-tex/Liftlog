import { workouts, workoutTemplates } from '@/src/db/schema';
import { applicationUpdateExclusion } from '@/src/features/app-updates/update-exclusion';
import {
  createWorkoutFromTemplate,
  deleteWorkoutTemplate,
  getWorkoutTemplateLastDoneRowsQuery
} from '@/src/features/workouts/templates/workout-template.repository';
import { eq } from 'drizzle-orm';
import assert from 'node:assert/strict';
import {
  closeTestDatabases,
  createMigratedTestDatabase
} from '@/tests/support/db';

beforeEach(() => applicationUpdateExclusion.hydrate(false));
afterEach(closeTestDatabases);

test('starting from a template links the workout and deleting the template clears the link', async () => {
  const { db } = await createMigratedTestDatabase();
  db.insert(workoutTemplates).values({ id: 'push', name: 'Push' }).run();

  const workout = createWorkoutFromTemplate(db, { templateId: 'push' });

  assert.ok(workout);
  assert.equal(workout.templateId, 'push');

  assert.equal(deleteWorkoutTemplate(db, 'push'), true);

  const survivor = db
    .select()
    .from(workouts)
    .where(eq(workouts.id, workout.id))
    .get();

  assert.ok(survivor);
  assert.equal(survivor.templateId, null);
});

test('last-done read returns each template latest completed workout time', async () => {
  const { db } = await createMigratedTestDatabase();
  db.insert(workoutTemplates)
    .values([
      { id: 'done', name: 'Done', updatedAt: 3 },
      { id: 'in-progress-only', name: 'In progress only', updatedAt: 2 },
      { id: 'never-done', name: 'Never done', updatedAt: 1 }
    ])
    .run();
  db.insert(workouts)
    .values([
      {
        id: 'done-early',
        name: 'Done',
        status: 'completed',
        startedAt: 100,
        completedAt: 200,
        templateId: 'done'
      },
      {
        id: 'done-late',
        name: 'Done',
        status: 'completed',
        startedAt: 300,
        completedAt: 400,
        templateId: 'done'
      },
      {
        id: 'done-active',
        name: 'Done',
        status: 'in_progress',
        startedAt: 500,
        templateId: 'done'
      },
      {
        id: 'only-active',
        name: 'In progress only',
        status: 'in_progress',
        startedAt: 600,
        templateId: 'in-progress-only'
      },
      {
        id: 'unlinked',
        name: 'Never done',
        status: 'completed',
        startedAt: 700,
        completedAt: 800
      }
    ])
    .run();

  assert.deepEqual(getWorkoutTemplateLastDoneRowsQuery(db).all(), [
    { templateId: 'done', templateName: 'Done', lastCompletedAt: 400 },
    {
      templateId: 'in-progress-only',
      templateName: 'In progress only',
      lastCompletedAt: null
    },
    {
      templateId: 'never-done',
      templateName: 'Never done',
      lastCompletedAt: null
    }
  ]);
});
