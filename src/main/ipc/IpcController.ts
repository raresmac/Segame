import { ipcMain, BrowserWindow } from 'electron';
import { SettingsRepository } from '../services/SettingsRepository';
import { GameRepository } from '../services/GameRepository';
import { CollectionRepository } from '../services/CollectionRepository';
import { LibrarySyncService } from '../services/LibrarySyncService';
import { IGDBService } from '../services/igdb';
import { LibraryFilterInput, UserGameUpdateInput, CustomGameInput } from '../../shared/types';

/**
 * Controller mapping Electron IPC handlers to service layer domain models.
 */
export class IpcController {
  private settingsRepo: SettingsRepository;
  private gameRepo: GameRepository;
  private collectionRepo: CollectionRepository;
  private syncService: LibrarySyncService;
  private getMainWindow: () => BrowserWindow | null;

  constructor(
    settingsRepo: SettingsRepository,
    gameRepo: GameRepository,
    collectionRepo: CollectionRepository,
    syncService: LibrarySyncService,
    getMainWindow: () => BrowserWindow | null
  ) {
    this.settingsRepo = settingsRepo;
    this.gameRepo = gameRepo;
    this.collectionRepo = collectionRepo;
    this.syncService = syncService;
    this.getMainWindow = getMainWindow;
  }

  /**
   * Registers all IPC handlers with `ipcMain`.
   */
  registerHandlers(): void {
    // Settings API Handlers
    ipcMain.handle('settings:get', async () => {
      return this.settingsRepo.getAllSettings();
    });

    ipcMain.handle('settings:save', async (_, settingsMap: Record<string, string>) => {
      await this.settingsRepo.saveSettings(settingsMap);
      return { success: true };
    });

    // Library API Handlers
    ipcMain.handle('library:get-games', async (_, filters?: LibraryFilterInput) => {
      return this.gameRepo.getGames(filters);
    });

    ipcMain.handle('library:get-game-details', async (_, appid: number) => {
      return this.gameRepo.getGameDetails(appid);
    });

    ipcMain.handle('library:update-user-data', async (_, appid: number, data: UserGameUpdateInput) => {
      await this.gameRepo.updateUserData(appid, data);
      return { success: true };
    });

    ipcMain.handle('library:delete-game', async (_, appid: number) => {
      await this.gameRepo.deleteGame(appid);
      return { success: true };
    });

    // Library Sync Handler
    ipcMain.handle('library:sync', async () => {
      const window = this.getMainWindow();
      if (!window) {
        return { success: false, error: 'Main window is not initialized.' };
      }

      return this.syncService.synchronize((progress) => {
        window.webContents.send('library:sync-progress', progress);
      });
    });

    // Collections API Handlers
    ipcMain.handle('collections:get-all', async () => {
      return this.collectionRepo.getAllCollections();
    });

    ipcMain.handle('collections:create', async (_, name: string) => {
      try {
        const collection = await this.collectionRepo.createCollection(name);
        return { success: true, collection };
      } catch (err: any) {
        return { success: false, error: err.message };
      }
    });

    ipcMain.handle('collections:delete', async (_, id: number) => {
      await this.collectionRepo.deleteCollection(id);
      return { success: true };
    });

    ipcMain.handle('collections:add-game', async (_, appid: number, collectionId: number) => {
      try {
        await this.collectionRepo.addGameToCollection(appid, collectionId);
        return { success: true };
      } catch (err: any) {
        return { success: false, error: err.message };
      }
    });

    ipcMain.handle('collections:remove-game', async (_, appid: number, collectionId: number) => {
      await this.collectionRepo.removeGameFromCollection(appid, collectionId);
      return { success: true };
    });

    // External Search & Custom Game Addition Handlers
    ipcMain.handle('library:search-external', async (_, query: string) => {
      const igdbId = await this.settingsRepo.getSettingValue('IGDB_CLIENT_ID');
      const igdbSecret = await this.settingsRepo.getSettingValue('IGDB_CLIENT_SECRET');

      if (!igdbId || !igdbSecret) {
        throw new Error('IGDB Client ID and Secret are required to search external games. Configure them in Settings.');
      }

      const igdb = new IGDBService(igdbId, igdbSecret);
      return igdb.searchGames(query);
    });

    ipcMain.handle('library:add-custom', async (_, game: CustomGameInput) => {
      try {
        const result = await this.gameRepo.addCustomGame(game);
        return { success: true, appid: result.appid, message: result.message };
      } catch (error: any) {
        console.error('[IpcController] Error adding custom game:', error);
        return { success: false, error: error.message };
      }
    });
  }
}
