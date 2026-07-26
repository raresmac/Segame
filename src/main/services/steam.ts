export interface SteamGame {
  appid: number;
  name: string;
  playtime_forever: number;
  playtime_2weeks?: number;
  rtime_last_played?: number;
}

export interface SteamAchievement {
  apiname: string;
  achieved: number;
  unlocktime: number;
}

/**
 * Service for communicating with the Steam Web API to retrieve user library and stats.
 */
export class SteamService {
  private apiKey: string;
  private steamId: string;

  constructor(apiKey: string, steamId: string) {
    this.apiKey = apiKey;
    this.steamId = steamId;
  }

  /**
   * Fetches owned games list for configured user from Steam Web API.
   */
  async getOwnedGames(): Promise<SteamGame[]> {
    if (!this.apiKey || !this.steamId) {
      throw new Error('Steam API Key or Steam ID is missing');
    }

    const url = `http://api.steampowered.com/IPlayerService/GetOwnedGames/v0001/?key=${this.apiKey}&steamid=${this.steamId}&format=json&include_appinfo=true&include_played_free_games=true`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Steam API HTTP ${response.status}`);
    }

    const data = (await response.json()) as any;
    return (data.response?.games || []) as SteamGame[];
  }

  /**
   * Fetches player achievement progress for a specific Steam AppID.
   */
  async getGameAchievements(appid: number): Promise<{ unlocked: number; total: number; achievements: SteamAchievement[] } | null> {
    if (!this.apiKey || !this.steamId) {
      return null;
    }

    const url = `http://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v0001/?appid=${appid}&key=${this.apiKey}&steamid=${this.steamId}`;

    try {
      const response = await fetch(url);
      if (!response.ok) {
        // Games without achievement support return 400 Bad Request; treat as 0 achievements
        return { unlocked: 0, total: 0, achievements: [] };
      }

      const data = (await response.json()) as any;
      const achievements: SteamAchievement[] = data.playerstats?.achievements || [];
      const total = achievements.length;
      const unlocked = achievements.filter((a) => a.achieved === 1).length;

      return { unlocked, total, achievements };
    } catch (e) {
      console.warn(`[SteamService] Unable to retrieve achievements for AppID ${appid}:`, e);
      return { unlocked: 0, total: 0, achievements: [] };
    }
  }
}
