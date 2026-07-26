/**
 * Data structures shared across Electron Main, Preload bridge, and React Renderer layers.
 */

export interface Game {
  appid: number;
  name: string;
  playtimeForever: number;
  playtime2Weeks: number | null;
  lastPlayed: number | null;
  coverUrl: string | null;
  bannerUrl: string | null;
  rating: number | null;
  completionStatus: 'backlog' | 'playing' | 'finished' | 'completed_100' | null;
  isFavorite: number;
  achievementsTotal: number;
  achievementsUnlocked: number;
}

export interface GameMetadataDetails {
  appid: number;
  igdbId: number | null;
  summary: string | null;
  storyline: string | null;
  igdbRating: number | null;
  releaseDate: number | null;
  genres: string[];
  developers: string[];
  coverUrl: string | null;
  bannerUrl: string | null;
}

export interface UserGameDataDetails {
  appid: number;
  rating: number | null;
  notes: string | null;
  completionStatus: 'backlog' | 'playing' | 'finished' | 'completed_100';
  firstPlayedDate: number | null;
  lastPlayedDate: number | null;
  completionDate: number | null;
  achievementsTotal: number;
  achievementsUnlocked: number;
  isFavorite: number;
  ratingPrompted: number;
}

export interface Collection {
  id: number;
  name: string;
}

export interface GameDetails extends Game {
  lastSynced: number;
  metadata: GameMetadataDetails | null;
  userData: UserGameDataDetails;
  collections: Collection[];
}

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

export interface LibraryFilterInput {
  status?: string;
  search?: string;
  favoriteOnly?: boolean;
  collectionId?: number;
  limit?: number;
}

export interface SyncProgressPayload {
  message: string;
  current?: number;
  total?: number;
}

export interface IGDBMetadata {
  igdbId: number;
  summary: string;
  storyline: string;
  rating: number;
  releaseDate: number;
  genres: string[];
  developers: string[];
}

export interface ExternalSearchResult {
  igdbId: number;
  name: string;
  summary: string;
  storyline: string;
  rating: number;
  releaseDate: number;
  genres: string[];
  developers: string[];
  coverUrl: string | null;
}

export interface CustomGameInput {
  igdbId: number;
  name: string;
  summary: string;
  storyline: string;
  rating: number;
  releaseDate: number;
  genres: string[];
  developers: string[];
  coverUrl: string | null;
}
