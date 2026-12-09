ALTER TABLE `workouts` ADD `template_id` text;--> statement-breakpoint
CREATE INDEX `workouts_template_id_idx` ON `workouts` (`template_id`);