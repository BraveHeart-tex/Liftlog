CREATE TABLE `exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`normalized_name` text NOT NULL,
	`measure` text DEFAULT 'reps' NOT NULL,
	`is_archived` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "exercises_measure_check" CHECK(measure IN ('reps', 'time', 'distance_time'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `exercises_normalized_name_uidx` ON `exercises` (`normalized_name`);