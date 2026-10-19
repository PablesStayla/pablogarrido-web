ALTER TABLE `certifications` ADD `deleted_at` integer;--> statement-breakpoint
ALTER TABLE `courses` ADD `deleted_at` integer;--> statement-breakpoint
ALTER TABLE `education` ADD `deleted_at` integer;--> statement-breakpoint
ALTER TABLE `experience` ADD `deleted_at` integer;--> statement-breakpoint
ALTER TABLE `languages` ADD `deleted_at` integer;--> statement-breakpoint
ALTER TABLE `lessons` ADD `deleted_at` integer;--> statement-breakpoint
ALTER TABLE `messages` ADD `deleted_at` integer;--> statement-breakpoint
ALTER TABLE `projects` ADD `deleted_at` integer;--> statement-breakpoint
ALTER TABLE `skills` ADD `deleted_at` integer;--> statement-breakpoint
ALTER TABLE `templates` ADD `deleted_at` integer;