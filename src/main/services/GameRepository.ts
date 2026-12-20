import { LibSQLDatabase } from 'drizzle-orm/libsql';
import { eq, and, like, sql } from 'drizzle-orm';
import * as schema from '../db/schema';
import {
  Game,
  GameDetails,
  LibraryFilterInput,
  UserGameUpdateInput,
  CustomGameInput,
} from '../../shared/types';
import { SteamGridDBService } from './steamgriddb';
import { SettingsRepository } from './SettingsRepository';

/**
 * Data Access Object for game library operations, metadata queries, and user game stats.
 */
export class GameRepository {
  private db: LibSQLDatabase<typeof schema>;
  private settingsRepo: SettingsRepository;

  constructor(db: LibSQLDatabase<typeof schema>, settingsRepo: SettingsRepository) {
    this.db = db;
    this.settingsRepo = settingsRepo;
  }

  /**
   * Retrieves a filtered list of games from the local library database.
   */
  async getGames(filters?: LibraryFilterInput): Promise<Game[]> {
    try {
      const query = this.db
        .select({
          appid: schema.games.appid,
          name: schema.games.name,
          playtimeForever: schema.games.playtimeForever,
          playtime2Weeks: schema.games.playtime2Weeks,
          lastPlayed: schema.games.lastPlayed,
          coverUrl: schema.gameMetadata.coverUrl,
          bannerUrl: schema.gameMetadata.bannerUrl,
          rating: schema.userGameData.rating,
          completionStatus: schema.userGameData.completionStatus,
          isFavorite: schema.userGameData.isFavorite,
          achievementsTotal: schema.userGameData.achievementsTotal,
          achievementsUnlocked: schema.userGameData.achievementsUnlocked,
        })
        .from(schema.games)
        .leftJoin(schema.gameMetadata, eq(schema.games.appid, schema.gameMetadata.appid))
        .leftJoin(schema.userGameData, eq(schema.games.appid, schema.userGameData.appid));

      const conditions = [];

      if (filters?.collectionId) {
        const gameIdsInCollection = this.db
          .select({ appid: schema.gameCollections.appid })
          .from(schema.gameCollections)
          .where(eq(schema.gameCollections.collectionId, filters.collectionId));

        conditions.push(sql`${schema.games.appid} IN (${gameIdsInCollection})`);
      }

      if (filters?.favoriteOnly) {
        conditions.push(eq(schema.userGameData.isFavorite, 1));
      }

      if (filters?.status) {
        conditions.push(eq(schema.userGameData.completionStatus, filters.status as any));
      }

      if (filters?.search) {
        conditions.push(like(schema.games.name, `%${filters.search}%`));
      }

      const finalQuery = conditions.length > 0 ? query.where(and(...conditions)) : query;

      const results = await finalQuery.orderBy(
        sql`${schema.games.lastPlayed} DESC NULLS LAST, ${schema.games.playtimeForever} DESC`
      );

      return results.map((row) => ({
        ...row,
        isFavorite: row.isFavorite ?? 0,
        achievementsTotal: row.achievementsTotal ?? 0,
        achievementsUnlocked: row.achievementsUnlocked ?? 0,
      }));
    } catch (error) {
      console.error('[GameRepository] Error fetching games:', error);
      return [];
    }
  }

  /**
   * Fetches full metadata, user tracking notes, and assigned collections for a specific game.
   */
  async getGameDetails(appid: number): Promise<GameDetails | null> {
    const gameList = await this.db.select().from(schema.games).where(eq(schema.games.appid, appid));
    const game = gameList[0];
    if (!game) return null;

    const metaList = await this.db.select().from(schema.gameMetadata).where(eq(schema.gameMetadata.appid, appid));
    const meta = metaList[0];

    const userDataList = await this.db.select().from(schema.userGameData).where(eq(schema.userGameData.appid, appid));
    const userData = userDataList[0];

    const gameColls = await this.db
      .select({
        id: schema.collections.id,
        name: schema.collections.name,
      })
      .from(schema.gameCollections)
      .innerJoin(schema.collections, eq(schema.gameCollections.collectionId, schema.collections.id))
      .where(eq(schema.gameCollections.appid, appid));

    return {
      appid: game.appid,
      name: game.name,
      playtimeForever: game.playtimeForever,
      playtime2Weeks: game.playtime2Weeks,
      lastPlayed: game.lastPlayed,
      lastSynced: game.lastSynced,
      coverUrl: meta?.coverUrl || null,
      bannerUrl: meta?.bannerUrl || null,
      rating: userData?.rating || null,
      completionStatus: userData?.completionStatus || 'backlog',
      isFavorite: userData?.isFavorite ?? 0,
      achievementsTotal: userData?.achievementsTotal ?? 0,
      achievementsUnlocked: userData?.achievementsUnlocked ?? 0,
      metadata: meta
        ? {
            appid: meta.appid,
            igdbId: meta.igdbId,
            summary: meta.summary,
            storyline: meta.storyline,
            igdbRating: meta.igdbRating,
            releaseDate: meta.releaseDate,
            genres: meta.genres ? JSON.parse(meta.genres) : [],
            developers: meta.developers ? JSON.parse(meta.developers) : [],
            coverUrl: meta.coverUrl,
            bannerUrl: meta.bannerUrl,
          }
        : null,
      userData: {
        appid,
        rating: userData?.rating || null,
        notes: userData?.notes || '',
        completionStatus: userData?.completionStatus || 'backlog',
        firstPlayedDate: userData?.firstPlayedDate || null,
        lastPlayedDate: userData?.lastPlayedDate || null,
        completionDate: userData?.completionDate || null,
        achievementsTotal: userData?.achievementsTotal || 0,
        achievementsUnlocked: userData?.achievementsUnlocked || 0,
        isFavorite: userData?.isFavorite ?? 0,
        ratingPrompted: userData?.ratingPrompted ?? 0,
      },
      collections: gameColls,
    };
  }

  /**
   * Updates user progress, completion status, notes, or rating for a game.
   */
  async updateUserData(appid: number, data: UserGameUpdateInput): Promise<void> {
    const existingList = await this.db.select().from(schema.userGameData).where(eq(schema.userGameData.appid, appid));
    const existing = existingList[0];

    const updates: Record<string, any> = { ...data };

    if (
      (data.completionStatus === 'finished' || data.completionStatus === 'completed_100') &&
      (!existing || !existing.completionDate)
    ) {
      updates.completionDate = Math.floor(Date.now() / 1000);
    }

    if (existing) {
      await this.db.update(schema.userGameData).set(updates).where(eq(schema.userGameData.appid, appid));
    } else {
      await this.db.insert(schema.userGameData).values({
        appid,
        ...updates,
      });
    }
  }

  /**
   * Inserts a custom non-Steam game into the local database using IGDB data.
   */
  async addCustomGame(game: CustomGameInput): Promise<{ appid: number; message?: string }> {
    const now = Math.floor(Date.now() / 1000);

    // Negative AppIDs prevent conflicts with official Steam app IDs
    const customAppid = -game.igdbId;

    const existing = await this.db.select().from(schema.games).where(eq(schema.games.appid, customAppid));
    if (existing.length > 0) {
      return { appid: customAppid, message: 'Game already present in library' };
    }

    await this.db.insert(schema.games).values({
      appid: customAppid,
      name: game.name,
      playtimeForever: 0,
      playtime2Weeks: 0,
      lastPlayed: null,
      lastSynced: now,
    });

    await this.db.insert(schema.gameMetadata).values({
      appid: customAppid,
      igdbId: game.igdbId,
      summary: game.summary || null,
      storyline: game.storyline || null,
      igdbRating: game.rating || null,
      releaseDate: game.releaseDate || null,
      genres: game.genres ? JSON.stringify(game.genres) : null,
      developers: game.developers ? JSON.stringify(game.developers) : null,
      coverUrl: game.coverUrl || null,
      bannerUrl: null,
    });

    await this.db.insert(schema.userGameData).values({
      appid: customAppid,
      completionStatus: 'backlog',
      firstPlayedDate: null,
      lastPlayedDate: null,
      achievementsTotal: 0,
      achievementsUnlocked: 0,
      isFavorite: 0,
      ratingPrompted: 0,
    });

    this.fetchBackgroundBanner(customAppid);

    return { appid: customAppid };
  }

  /**
   * Deletes a game and its associated metadata, tracking data, and collection links.
   */
  async deleteGame(appid: number): Promise<void> {
    await this.db.delete(schema.gameCollections).where(eq(schema.gameCollections.appid, appid));
    await this.db.delete(schema.userGameData).where(eq(schema.userGameData.appid, appid));
    await this.db.delete(schema.gameMetadata).where(eq(schema.gameMetadata.appid, appid));
    await this.db.delete(schema.games).where(eq(schema.games.appid, appid));
  }

  /**
   * Asynchronously attempts to retrieve hero banner art from SteamGridDB without blocking.
   */
  private async fetchBackgroundBanner(appid: number): Promise<void> {
    try {
      const sgdbKey = await this.settingsRepo.getSettingValue('STEAMGRIDDB_API_KEY');
      if (!sgdbKey) return;

      const sgdb = new SteamGridDBService(sgdbKey);
      const assets = await sgdb.fetchAssetsForApp(appid);
      if (assets?.bannerUrl) {
        await this.db
          .update(schema.gameMetadata)
          .set({ bannerUrl: assets.bannerUrl })
          .where(eq(schema.gameMetadata.appid, appid));
      }
    } catch (error) {
      console.warn('[GameRepository] Optional background banner lookup failed:', error);
    }
  }
}
