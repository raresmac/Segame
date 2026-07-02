CREATE TABLE `games` (
	`appid` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`playtime_forever` integer NOT NULL,
	`playtime_2weeks` integer,
	`last_played` integer,
	`last_synced` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `game_metadata` (
	`appid` integer PRIMARY KEY NOT NULL,
	`igdb_id` integer,
	`summary` text,
	`storyline` text,
	`igdb_rating` real,
	`release_date` integer,
	`genres` text,
	`developers` text,
	`cover_url` text,
	`banner_url` text,
	FOREIGN KEY (`appid`) REFERENCES `games`(`appid`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `user_game_data` (
	`appid` integer PRIMARY KEY NOT NULL,
	`rating` integer,
	`notes` text,
	`completion_status` text DEFAULT 'backlog',
	`first_played_date` integer,
	`last_played_date` integer,
	`completion_date` integer,
	`achievements_total` integer DEFAULT 0,
	`achievements_unlocked` integer DEFAULT 0,
	`is_favorite` integer DEFAULT 0,
	`rating_prompted` integer DEFAULT 0,
	FOREIGN KEY (`appid`) REFERENCES `games`(`appid`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `collections` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `game_collections` (
	`appid` integer,
	`collectionId` integer,
	PRIMARY KEY(`appid`, `collectionId`),
	FOREIGN KEY (`appid`) REFERENCES `games`(`appid`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`collectionId`) REFERENCES `collections`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `collections_name_unique` ON `collections` (`name`);
