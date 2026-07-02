import { app, BrowserWindow, ipcMain } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import * as dotenv from 'dotenv';
import { initDb, db } from './db/client';
import { games, gameMetadata, userGameData, collections, gameCollections, settings } from './db/schema';
import { eq, and, like, exists, sql } from 'drizzle-orm';
import { SteamService } from './services/steam';
import { IGDBService } from './services/igdb';
import { SteamGridDBService } from './services/steamgriddb';

// Load .env if present
dotenv.config();

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    title: 'Segame',
    backgroundColor: '#0c0e12',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Hide default menu bar
  mainWindow.setMenuBarVisibility(false);

  // Set zoom factor for 4K / High-DPI screens
  mainWindow.webContents.setZoomFactor(1.2);

  // In development, load Rsbuild local dev server
  const isDev = !app.isPackaged;
  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
    // mainWindow.webContents.openDevTools();
  } else {
    // In production, load the built HTML file
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }
}

app.whenReady().then(async () => {
  // Initialize Database on Startup asynchronously
  await initDb();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Helper: Get setting value from database or environment variables
async function getSettingValue(key: string): Promise<string> {
  const list = await db.select().from(settings).where(eq(settings.key, key));
  const dbSetting = list[0];
  if (dbSetting?.value) return dbSetting.value;
  return process.env[key] || '';
}

// IPC Handlers

// Get current configuration settings
ipcMain.handle('settings:get', async () => {
  const list = await db.select().from(settings);
  const result: Record<string, string> = {};
  list.forEach(row => {
    result[row.key] = row.value;
  });
  
  // Backfill with env values if db is empty
  const keys = ['STEAM_API_KEY', 'STEAM_USER_ID', 'IGDB_CLIENT_ID', 'IGDB_CLIENT_SECRET', 'STEAMGRIDDB_API_KEY'];
  for (const k of keys) {
    if (!result[k]) {
      result[k] = process.env[k] || '';
    }
  }
  return result;
});

// Save configuration settings
ipcMain.handle('settings:save', async (_, settingsMap: Record<string, string>) => {
  for (const [key, value] of Object.entries(settingsMap)) {
    await db.insert(settings)
      .values({ key, value })
      .onConflictDoUpdate({ target: settings.key, set: { value } });
  }
  return { success: true };
});

// Get games based on filters
ipcMain.handle('library:get-games', async (_, filters?: { status?: string; search?: string; favoriteOnly?: boolean; collectionId?: number; limit?: number }) => {
  try {
    let query = db.select({
      appid: games.appid,
      name: games.name,
      playtimeForever: games.playtimeForever,
      playtime2Weeks: games.playtime2Weeks,
      lastPlayed: games.lastPlayed,
      coverUrl: gameMetadata.coverUrl,
      bannerUrl: gameMetadata.bannerUrl,
      rating: userGameData.rating,
      completionStatus: userGameData.completionStatus,
      isFavorite: userGameData.isFavorite,
      achievementsTotal: userGameData.achievementsTotal,
      achievementsUnlocked: userGameData.achievementsUnlocked,
    })
    .from(games)
    .leftJoin(gameMetadata, eq(games.appid, gameMetadata.appid))
    .leftJoin(userGameData, eq(games.appid, userGameData.appid));

    const conditions = [];

    // Filter by collection
    if (filters?.collectionId) {
      const gameIdsInCollection = db
        .select({ appid: gameCollections.appid })
        .from(gameCollections)
        .where(eq(gameCollections.collectionId, filters.collectionId));
      
      conditions.push(sql`${games.appid} IN (${gameIdsInCollection})`);
    }

    // Filter by favorite
    if (filters?.favoriteOnly) {
      conditions.push(eq(userGameData.isFavorite, 1));
    }

    // Filter by completion status
    if (filters?.status) {
      conditions.push(eq(userGameData.completionStatus, filters.status as any));
    }

    // Filter by text search
    if (filters?.search) {
      conditions.push(like(games.name, `%${filters.search}%`));
    }

    let finalQuery = conditions.length > 0
      ? query.where(and(...conditions))
      : query;

    // Order by playtime/recently played (by default, recently played first if lastPlayed exists)
    const result = await finalQuery.orderBy(sql`${games.lastPlayed} DESC NULLS LAST, ${games.playtimeForever} DESC`);
    
    return result;
  } catch (error) {
    console.error('Error fetching games:', error);
    return [];
  }
});

// Get detail metadata for a single game
ipcMain.handle('library:get-game-details', async (_, appid: number) => {
  const gameList = await db.select().from(games).where(eq(games.appid, appid));
  const game = gameList[0];
  if (!game) return null;

  const metaList = await db.select().from(gameMetadata).where(eq(gameMetadata.appid, appid));
  const meta = metaList[0];

  const userDataList = await db.select().from(userGameData).where(eq(userGameData.appid, appid));
  const userData = userDataList[0];
  
  // Find collections this game belongs to
  const gameColls = await db.select({
    id: collections.id,
    name: collections.name
  })
  .from(gameCollections)
  .innerJoin(collections, eq(gameCollections.collectionId, collections.id))
  .where(eq(gameCollections.appid, appid));

  return {
    ...game,
    metadata: meta ? {
      ...meta,
      genres: meta.genres ? JSON.parse(meta.genres) : [],
      developers: meta.developers ? JSON.parse(meta.developers) : [],
    } : null,
    userData: userData || {
      rating: null,
      notes: '',
      completionStatus: 'backlog',
      firstPlayedDate: null,
      lastPlayedDate: null,
      completionDate: null,
      achievementsTotal: 0,
      achievementsUnlocked: 0,
      isFavorite: 0,
      ratingPrompted: 0,
    },
    collections: gameColls,
  };
});

// Update personal notes/rating/completion status
ipcMain.handle('library:update-user-data', async (_, appid: number, data: any) => {
  const existingList = await db.select().from(userGameData).where(eq(userGameData.appid, appid));
  const existing = existingList[0];
  
  // Auto-mark completionDate if status is changing to finished or completed_100
  const updates: any = { ...data };
  if (
    (data.completionStatus === 'finished' || data.completionStatus === 'completed_100') &&
    (!existing || !existing.completionDate)
  ) {
    updates.completionDate = Math.floor(Date.now() / 1000);
  }

  if (existing) {
    await db.update(userGameData)
      .set(updates)
      .where(eq(userGameData.appid, appid));
  } else {
    await db.insert(userGameData)
      .values({
        appid,
        ...updates
      });
  }

  return { success: true };
});

// Library Synchronizer Engine
ipcMain.handle('library:sync', async () => {
  if (!mainWindow) return { success: false, error: 'Main window not initialized' };

  const sendProgress = (message: string, current?: number, total?: number) => {
    mainWindow?.webContents.send('library:sync-progress', { message, current, total });
  };

  try {
    sendProgress('Loading API credentials...');
    const steamKey = await getSettingValue('STEAM_API_KEY');
    const steamId = await getSettingValue('STEAM_USER_ID');
    const igdbId = await getSettingValue('IGDB_CLIENT_ID');
    const igdbSecret = await getSettingValue('IGDB_CLIENT_SECRET');
    const sgdbKey = await getSettingValue('STEAMGRIDDB_API_KEY');

    if (!steamKey || !steamId) {
      return { success: false, error: 'Steam API Key and Steam ID are required in settings' };
    }

    sendProgress('Fetching game list from Steam...');
    const steam = new SteamService(steamKey, steamId);
    const steamGames = await steam.getOwnedGames();

    if (steamGames.length === 0) {
      return { success: true, count: 0, message: 'No games found in Steam library' };
    }

    sendProgress(`Found ${steamGames.length} games. Syncing core library...`);
    const now = Math.floor(Date.now() / 1000);

    // Initialize API clients
    const igdb = (igdbId && igdbSecret) ? new IGDBService(igdbId, igdbSecret) : null;
    const sgdb = sgdbKey ? new SteamGridDBService(sgdbKey) : null;

    let index = 0;
    for (const sg of steamGames) {
      index++;
      const percent = Math.round((index / steamGames.length) * 100);
      sendProgress(`Syncing game ${index}/${steamGames.length}: ${sg.name}`, index, steamGames.length);

      // 1. Sync / Update games table
      await db.insert(games)
        .values({
          appid: sg.appid,
          name: sg.name,
          playtimeForever: sg.playtime_forever,
          playtime2Weeks: sg.playtime_2weeks || 0,
          lastPlayed: sg.rtime_last_played || null,
          lastSynced: now,
        })
        .onConflictDoUpdate({
          target: games.appid,
          set: {
            name: sg.name,
            playtimeForever: sg.playtime_forever,
            playtime2Weeks: sg.playtime_2weeks || 0,
            lastPlayed: sg.rtime_last_played || null,
            lastSynced: now,
          }
        });

      // 2. Fetch Achievements
      let achStats = await steam.getGameAchievements(sg.appid);
      
      // Update UserGameData base details
      const existingUserList = await db.select().from(userGameData).where(eq(userGameData.appid, sg.appid));
      const existingUser = existingUserList[0];
      const userUpdate: any = {
        lastPlayedDate: sg.rtime_last_played || null,
      };

      if (achStats) {
        userUpdate.achievementsTotal = achStats.total;
        userUpdate.achievementsUnlocked = achStats.unlocked;

        // If achievements hit 100% and it has achievements, auto transition to completed_100
        if (achStats.total > 0 && achStats.unlocked === achStats.total) {
          if (!existingUser || existingUser.completionStatus !== 'completed_100') {
            userUpdate.completionStatus = 'completed_100';
            userUpdate.completionDate = now;
          }
        }
      }

      if (existingUser) {
        await db.update(userGameData).set(userUpdate).where(eq(userGameData.appid, sg.appid));
      } else {
        await db.insert(userGameData).values({
          appid: sg.appid,
          completionStatus: userUpdate.completionStatus || 'backlog',
          firstPlayedDate: null,
          lastPlayedDate: sg.rtime_last_played || null,
          achievementsTotal: userUpdate.achievementsTotal || 0,
          achievementsUnlocked: userUpdate.achievementsUnlocked || 0,
          isFavorite: 0,
          ratingPrompted: 0,
        });
      }

      // 3. Fetch visual assets and metadata (if not already cached)
      const existingMetaList = await db.select().from(gameMetadata).where(eq(gameMetadata.appid, sg.appid));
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
          await db.insert(gameMetadata)
            .values({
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

    sendProgress('Sync complete!');
    return { success: true, count: steamGames.length };
  } catch (error: any) {
    console.error('Error during synchronization:', error);
    sendProgress(`Sync failed: ${error.message}`);
    return { success: false, error: error.message };
  }
});

// Collections CRUD
ipcMain.handle('collections:get-all', async () => {
  return db.select().from(collections).orderBy(collections.name);
});

ipcMain.handle('collections:create', async (_, name: string) => {
  try {
    const res = await db.insert(collections).values({ name }).returning();
    return { success: true, collection: res[0] };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('collections:delete', async (_, id: number) => {
  await db.delete(collections).where(eq(collections.id, id));
  return { success: true };
});

ipcMain.handle('collections:add-game', async (_, appid: number, collectionId: number) => {
  try {
    await db.insert(gameCollections).values({ appid, collectionId });
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('collections:remove-game', async (_, appid: number, collectionId: number) => {
  await db.delete(gameCollections).where(
    and(
      eq(gameCollections.appid, appid),
      eq(gameCollections.collectionId, collectionId)
    )
  );
  return { success: true };
});

// Search external IGDB database for matching games
ipcMain.handle('library:search-external', async (_, query: string) => {
  const igdbId = await getSettingValue('IGDB_CLIENT_ID');
  const igdbSecret = await getSettingValue('IGDB_CLIENT_SECRET');

  if (!igdbId || !igdbSecret) {
    throw new Error('IGDB Client ID and Secret are required to search the internet. Please configure them in Settings.');
  }

  const igdb = new IGDBService(igdbId, igdbSecret);
  return igdb.searchGames(query);
});

// Add a custom game using an IGDB entry
ipcMain.handle('library:add-custom', async (_, game: any) => {
  try {
    const now = Math.floor(Date.now() / 1000);
    // Custom games use negative IDs based on their IGDB ID to prevent clash with Steam AppIDs
    const customAppid = -game.igdbId;

    // Check if game already exists
    const existing = await db.select().from(games).where(eq(games.appid, customAppid));
    if (existing.length > 0) {
      return { success: true, appid: customAppid, message: 'Game already exists in library' };
    }

    // 1. Insert into games table
    await db.insert(games).values({
      appid: customAppid,
      name: game.name,
      playtimeForever: 0,
      playtime2Weeks: 0,
      lastPlayed: null,
      lastSynced: now,
    });

    // 2. Insert into gameMetadata table
    await db.insert(gameMetadata).values({
      appid: customAppid,
      igdbId: game.igdbId,
      summary: game.summary || null,
      storyline: game.storyline || null,
      igdbRating: game.rating || null,
      releaseDate: game.releaseDate || null,
      genres: game.genres ? JSON.stringify(game.genres) : null,
      developers: game.developers ? JSON.stringify(game.developers) : null,
      coverUrl: game.coverUrl || null,
      bannerUrl: null, // Custom games start with no banner
    });

    // 3. Initialize userGameData
    await db.insert(userGameData).values({
      appid: customAppid,
      completionStatus: 'backlog',
      firstPlayedDate: null,
      lastPlayedDate: null,
      achievementsTotal: 0,
      achievementsUnlocked: 0,
      isFavorite: 0,
      ratingPrompted: 0,
    });

    // 4. Try fetching a banner backdrop from SteamGridDB in the background if key is present
    const sgdbKey = await getSettingValue('STEAMGRIDDB_API_KEY');
    if (sgdbKey) {
      // Run banner search asynchronously so it doesn't block the UI response
      (async () => {
        try {
          const sgdb = new SteamGridDBService(sgdbKey);
          const assets = await sgdb.fetchAssetsForApp(customAppid);
          if (assets && assets.bannerUrl) {
            await db.update(gameMetadata)
              .set({ bannerUrl: assets.bannerUrl })
              .where(eq(gameMetadata.appid, customAppid));
          }
        } catch (e) {
          console.warn('[SteamGridDB] Failed background banner lookup for custom game:', e);
        }
      })();
    }

    return { success: true, appid: customAppid };
  } catch (error: any) {
    console.error('Error adding custom game:', error);
    return { success: false, error: error.message };
  }
});
