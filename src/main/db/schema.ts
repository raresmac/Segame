import { sqliteTable, text, integer, real, primaryKey } from 'drizzle-orm/sqlite-core';

// Steam Games Table
export const games = sqliteTable('games', {
  appid: integer('appid').primaryKey(),
  name: text('name').notNull(),
  playtimeForever: integer('playtime_forever').notNull(), // in minutes
  playtime2Weeks: integer('playtime_2weeks'), // in minutes
  lastPlayed: integer('last_played'), // unix timestamp
  lastSynced: integer('last_synced').notNull(),
});

// Cache for IGDB and SteamGridDB metadata
export const gameMetadata = sqliteTable('game_metadata', {
  appid: integer('appid').primaryKey().references(() => games.appid, { onDelete: 'cascade' }),
  igdbId: integer('igdb_id'),
  summary: text('summary'),
  storyline: text('storyline'),
  igdbRating: real('igdb_rating'),
  releaseDate: integer('release_date'), // unix timestamp
  genres: text('genres'), // JSON string array of genres
  developers: text('developers'), // JSON string array of developers
  coverUrl: text('cover_url'), // 2:3 vertical cover art
  bannerUrl: text('banner_url'), // Hero banner image
});

// User Personal Game Trackings
export const userGameData = sqliteTable('user_game_data', {
  appid: integer('appid').primaryKey().references(() => games.appid, { onDelete: 'cascade' }),
  rating: integer('rating'), // Personal rating (1-10)
  notes: text('notes'), // Personal notes (Markdown)
  completionStatus: text('completion_status').$type<'backlog' | 'playing' | 'finished' | 'completed_100'>().default('backlog'),
  firstPlayedDate: integer('first_played_date'), // unix timestamp
  lastPlayedDate: integer('last_played_date'), // unix timestamp
  completionDate: integer('completion_date'), // unix timestamp
  achievementsTotal: integer('achievements_total').default(0),
  achievementsUnlocked: integer('achievements_unlocked').default(0),
  isFavorite: integer('is_favorite').default(0), // boolean 0 or 1
  ratingPrompted: integer('rating_prompted').default(0), // boolean 0 or 1
});

// Custom Collections
export const collections = sqliteTable('collections', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
});

// Junction table for Games and Collections
export const gameCollections = sqliteTable('game_collections', {
  appid: integer('appid').references(() => games.appid, { onDelete: 'cascade' }),
  collectionId: integer('collectionId').references(() => collections.id, { onDelete: 'cascade' }),
}, (table) => ({
  pk: primaryKey({ columns: [table.appid, table.collectionId] }),
}));

// Local application settings (Steam ID, API keys, etc.)
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
