// This file is required for Expo/React Native SQLite migrations - https://orm.drizzle.team/quick-sqlite/expo

import journal from './meta/_journal.json';
import m0000 from './0000_fancy_robin_chapel.sql';
import m0001 from './0001_optimal_gressill.sql';
import m0002 from './0002_married_ricochet.sql';
import m0003 from './0003_backfill-workout-date-key.sql';
import m0004 from './0004_chief_darkhawk.sql';
import m0005 from './0005_loose_squirrel_girl.sql';
import m0006 from './0006_flimsy_wolfpack.sql';
import m0007 from './0007_even_unicorn.sql';
import m0008 from './0008_large_whistler.sql';
import m0009 from './0009_cloudy_vance_astro.sql';
import m0010 from './0010_fix_workout_template_source_fk.sql';
import m0011 from './0011_indexed_normalized_exercise_names.sql';
import m0012 from './0012_enforce_normalized_exercise_names.sql';
import m0013 from './0013_careless_norman_osborn.sql';
import m0014 from './0014_add_equipment_column.sql';
import m0015 from './0015_remove_legacy_category.sql';
import m0016 from './0016_make_equipment_optional.sql';
import m0017 from './0017_add_workout_template_id.sql';
import m0018 from './0018_link_workouts_to_templates.sql';
import m0019 from './0019_drop_set_rpe.sql';
import m0020 from './0020_drop_exercise_muscles_and_equipment.sql';
import m0021 from './0021_convert-reps-time-to-reps.sql';
import m0022 from './0022_drop_health_step_days.sql';

export default {
  journal,
  migrations: {
    m0000,
    m0001,
    m0002,
    m0003,
    m0004,
    m0005,
    m0006,
    m0007,
    m0008,
    m0009,
    m0010,
    m0011,
    m0012,
    m0013,
    m0014,
    m0015,
    m0016,
    m0017,
    m0018,
    m0019,
    m0020,
    m0021,
    m0022
  }
};
