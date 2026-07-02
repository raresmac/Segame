import { contextBridge, ipcRenderer } from 'electron';

export interface UserGameUpdateInput {
  rating?: number | null;
  notes?: string | null;
  completionStatus?: 'backlog' | 'playing' | 'finished' | 'completed_100';
  firstPlayedDate?: number | null;
  lastPlayedDate?: number | null;
  completionDate?: number | null;
  isFavorite?: number;
  ratingPrompted?: number;
}

const api = {
  // Settings API
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settingsMap: Record<string, string>) => ipcRenderer.invoke('settings:save', settingsMap),

  // Library API
  syncLibrary: () => ipcRenderer.invoke('library:sync'),
  onSyncProgress: (callback: (message: string, current?: number, total?: number) => void) => {
    const subscription = (_event: any, data: { message: string; current?: number; total?: number }) => {
      callback(data.message, data.current, data.total);
    };
    ipcRenderer.on('library:sync-progress', subscription);
    return () => ipcRenderer.removeListener('library:sync-progress', subscription);
  },

  getGames: (filters?: { status?: string; search?: string; favoriteOnly?: boolean; collectionId?: number; limit?: number }) => 
    ipcRenderer.invoke('library:get-games', filters),
    
  getGameDetails: (appid: number) => ipcRenderer.invoke('library:get-game-details', appid),
  
  updateUserGameData: (appid: number, data: UserGameUpdateInput) => 
    ipcRenderer.invoke('library:update-user-data', appid, data),

  // Collections API
  getCollections: () => ipcRenderer.invoke('collections:get-all'),
  createCollection: (name: string) => ipcRenderer.invoke('collections:create', name),
  deleteCollection: (id: number) => ipcRenderer.invoke('collections:delete', id),
  addGameToCollection: (appid: number, collectionId: number) => ipcRenderer.invoke('collections:add-game', appid, collectionId),
  removeGameFromCollection: (appid: number, collectionId: number) => ipcRenderer.invoke('collections:remove-game', appid, collectionId),

  // Manual/Custom Search APIs
  searchExternalGames: (query: string) => ipcRenderer.invoke('library:search-external', query),
  addCustomGame: (game: { igdbId: number; name: string; summary: string; storyline: string; rating: number; releaseDate: number; genres: string[]; developers: string[]; coverUrl: string | null }) => 
    ipcRenderer.invoke('library:add-custom', game),
};

// Expose 'api' to the global window object in the renderer
contextBridge.exposeInMainWorld('api', api);

// Declare window types for TS support in the renderer
declare global {
  interface Window {
    api: typeof api;
  }
}
