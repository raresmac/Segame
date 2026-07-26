import { LibSQLDatabase } from 'drizzle-orm/libsql';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema';
import { SettingsRepository } from './SettingsRepository';
import { SteamService } from './steam';
import { IGDBService } from './igdb';
import { SteamGridDBService } from './steamgriddb';
import { SyncProgressPayload } from '../../shared/types';

export type ProgressCallback = (progress: SyncProgressPayload) => void;

/**
 * Service orchestrating local game library sync with Steam, IGDB, and SteamGridDB APIs.
 */
export class LibrarySyncService {
  private db: LibSQLDatabase<typeof schema>;
  private settingsRepo: SettingsRepository;

  constructor(db: LibSQLDatabase<typeof schema>, settingsRepo: SettingsRepository) {
    this.db = db;
    this.settingsRepo = settingsRepo;
  }

  /**
   * Executes full synchronization engine for owned Steam games and metadata.
   */
  async synchronize(onProgress?: ProgressCallback): Promise<{ success: boolean; count?: number; error?: string }> {
    const notify = (message: string, current?: number, total?: number) => {
      if (onProgress) {
        onProgress({ message, current, total });
      }
    };

    try {
      notify('Loading service credentials...');

      const steamKey = await this.settingsRepo.getSettingValue('STEAM_API_KEY');
      const steamId = await this.settingsRepo.getSettingValue('STEAM_USER_ID');
      const igdbId = await this.settingsRepo.getSettingValue('IGDB_CLIENT_ID');
      const igdbSecret = await this.settingsRepo.getSettingValue('IGDB_CLIENT_SECRET');
      const sgdbKey = await this.settingsRepo.getSettingValue('STEAMGRIDDB_API_KEY');

      if (!steamKey || !steamId) {
        return { success: false, error: 'Steam API Key and Steam ID are required. Configure them in Settings.' };
      }

      notify('Connecting to Steam Web API...');
      const steam = new SteamService(steamKey, steamId);
      const steamGames = await steam.getOwnedGames();

      if (steamGames.length === 0) {
        return { success: true, count: 0 };
      }

      notify(`Found ${steamGames.length} games. Starting database sync...`);
      const now = Math.floor(Date.now() / 1000);

      const igdb = igdbId && igdbSecret ? new IGDBService(igdbId, igdbSecret) : null;
      const sgdb = sgdbKey ? new SteamGridDBService(sgdbKey) : null;

      let index = 0;
      for (const sg of steamGames) {
        index++;
        notify(`Syncing game ${index}/${steamGames.length}: ${sg.name}`, index, steamGames.length);

        // 1. Sync game entry
        await this.db
          .insert(schema.games)
          .values({
            appid: sg.appid,
            name: sg.name,
            playtimeForever: sg.playtime_forever,
            playtime2Weeks: sg.playtime_2weeks || 0,
            lastPlayed: sg.rtime_last_played || null,
            lastSynced: now,
          })
          .onConflictDoUpdate({
            target: schema.games.appid,
            set: {
              name: sg.name,
              playtimeForever: sg.playtime_forever,
              playtime2Weeks: sg.playtime_2weeks || 0,
              lastPlayed: sg.rtime_last_played || null,
              lastSynced: now,
            },
          });

        // 2. Fetch player achievement statistics
        const achStats = await steam.getGameAchievements(sg.appid);

        const existingUserList = await this.db
          .select()
          .from(schema.userGameData)
          .where(eq(schema.userGameData.appid, sg.appid));
        const existingUser = existingUserList[0];
        const userUpdate: Record<string, any> = {
          lastPlayedDate: sg.rtime_last_played || null,
        };

        if (achStats) {
          userUpdate.achievementsTotal = achStats.total;
          userUpdate.achievementsUnlocked = achStats.unlocked;

          // Auto-mark 100% completion if all achievements unlocked
          if (achStats.total > 0 && achStats.unlocked === achStats.total) {
            if (!existingUser || existingUser.completionStatus !== 'completed_100') {
              userUpdate.completionStatus = 'completed_100';
              userUpdate.completionDate = now;
            }
          }
        }

        if (existingUser) {
          await this.db.update(schema.userGameData).set(userUpdate).where(eq(schema.userGameData.appid, sg.appid));
        } else {
          await this.db.insert(schema.userGameData).values({
            appid: sg.appid,
            completionStatus: (userUpdate.completionStatus as any) || 'backlog',
            firstPlayedDate: null,
            lastPlayedDate: sg.rtime_last_played || null,
            achievementsTotal: userUpdate.achievementsTotal || 0,
            achievementsUnlocked: userUpdate.achievementsUnlocked || 0,
            isFavorite: 0,
            ratingPrompted: 0,
          });
        }

        // 3. Cache external visual assets & metadata
        const existingMetaList = await this.db
          .select()
          .from(schema.gameMetadata)
          .where(eq(schema.gameMetadata.appid, sg.appid));
        const existingMeta = existingMetaList[0];

        if (!existingMeta) {
          let metaDetails: any = null;
          let assetsDetails: any = null;

          if (igdb) {
            metaDetails = await igdb.fetchMetadataForApp(sg.appid);
          }
          if (sgdb) {
            assetsDetails = await sgdb.fetchAssetsForApp(sg.appid);
          }

          if (metaDetails || assetsDetails) {
            await this.db.insert(schema.gameMetadata).values({
              appid: sg.appid,
              igdbId: metaDetails?.igdbId || null,
              summary: metaDetails?.summary || null,
              storyline: metaDetails?.storyline || null,
              igdbRating: metaDetails?.rating || null,
              releaseDate: metaDetails?.releaseDate || null,
              genres: metaDetails?.genres ? JSON.stringify(metaDetails.genres) : null,
              developers: metaDetails?.developers ? JSON.stringify(metaDetails.developers) : null,
              coverUrl: assetsDetails?.coverUrl || null,
              bannerUrl: assetsDetails?.bannerUrl || null,
            });
          }
        }
      }

      notify('Library synchronization completed successfully.');
      return { success: true, count: steamGames.length };
    } catch (error: any) {
      console.error('[LibrarySyncService] Synchronization error:', error);
      notify(`Synchronization failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }
}
