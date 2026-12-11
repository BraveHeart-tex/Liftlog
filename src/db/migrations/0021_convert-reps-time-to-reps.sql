DELETE FROM personal_records WHERE tracking_type = 'reps_time';
--> statement-breakpoint
UPDATE exercises SET tracking_type = 'reps' WHERE tracking_type = 'reps_time';