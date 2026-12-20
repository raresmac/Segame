import { contextBridge, ipcRenderer } from 'electron';
import {
  UserGameUpdateInput,
  LibraryFilterInput,
  CustomGameInput,
  Game,
  GameDetails,
  Collection,
  ExternalSearchResult,
  SyncProgressPayload,
} from '../shared/types';

/**
 * Preload script exposing typed IPC methods from Electron main process to Renderer.
 */
const api = {
  // Configuration Settings API
  getSettings: (): Promise<Record<string, string>> => ipcRenderer.invoke('settings:get'),
  saveSettings: (settingsMap: Record<string, string>): Promise<{ success: boolean }> =>
    ipcRenderer.invoke('settings:save', settingsMap),

  // Library & Game Tracking API
  syncLibrary: (): Promise<{ success: boolean; count?: number; error?: string }> =>
    ipcRenderer.invoke('library:sync'),

  onSyncProgress: (callback: (message: string, current?: number, total?: number) => void): (() => void) => {
    const subscription = (_event: any, data: SyncProgressPayload) => {
      callback(data.message, data.current, data.total);
    };
    ipcRenderer.on('library:sync-progress', subscription);
    return () => ipcRenderer.removeListener('library:sync-progress', subscription);
  },

  getGames: (filters?: LibraryFilterInput): Promise<Game[]> => ipcRenderer.invoke('library:get-games', filters),

  getGameDetails: (appid: number): Promise<GameDetails | null> =>
    ipcRenderer.invoke('library:get-game-details', appid),

  updateUserGameData: (appid: number, data: UserGameUpdateInput): Promise<{ success: boolean }> =>
    ipcRenderer.invoke('library:update-user-data', appid, data),

  deleteGame: (appid: number): Promise<{ success: boolean }> =>
    ipcRenderer.invoke('library:delete-game', appid),

  // Custom Collections API
  getCollections: (): Promise<Collection[]> => ipcRenderer.invoke('collections:get-all'),

  createCollection: (name: string): Promise<{ success: boolean; collection?: Collection; error?: string }> =>
    ipcRenderer.invoke('collections:create', name),

  deleteCollection: (id: number): Promise<{ success: boolean }> =>
    ipcRenderer.invoke('collections:delete', id),

  addGameToCollection: (appid: number, collectionId: number): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('collections:add-game', appid, collectionId),

  removeGameFromCollection: (appid: number, collectionId: number): Promise<{ success: boolean }> =>
    ipcRenderer.invoke('collections:remove-game', appid, collectionId),

  // External Metadata & Custom Add API
  searchExternalGames: (query: string): Promise<ExternalSearchResult[]> =>
    ipcRenderer.invoke('library:search-external', query),

  addCustomGame: (game: CustomGameInput): Promise<{ success: boolean; appid?: number; message?: string; error?: string }> =>
    ipcRenderer.invoke('library:add-custom', game),
};

contextBridge.exposeInMainWorld('api', api);

declare global {
  interface Window {
    api: typeof api;
  }
}
