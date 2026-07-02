export interface SteamGame {
  appid: number;
  name: string;
  playtime_forever: number; // in minutes
  playtime_2weeks?: number; // in minutes
  rtime_last_played?: number; // unix timestamp
}

export interface SteamAchievement {
  apiname: string;
  achieved: number; // 0 or 1
  unlocktime: number;
}

export class SteamService {
  private apiKey: string;
  private steamId: string;

  constructor(apiKey: string, steamId: string) {
    this.apiKey = apiKey;
    this.steamId = steamId;
  }

  // Fetch all owned games from Steam Web API
  async getOwnedGames(): Promise<SteamGame[]> {
    if (!this.apiKey || !this.steamId) {
      throw new Error('Steam API Key or Steam ID is missing');
    }

    const url = `http://api.steampowered.com/IPlayerService/GetOwnedGames/v0001/?key=${this.apiKey}&steamid=${this.steamId}&format=json&include_appinfo=true&include_played_free_games=true`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Steam API returned status ${response.status}`);
    }

    const data = (await response.json()) as any;
    return (data.response?.games || []) as SteamGame[];
  }

  // Fetch player achievements for a game to count unlocked vs total
  async getGameAchievements(appid: number): Promise<{ unlocked: number; total: number; achievements: SteamAchievement[] } | null> {
    if (!this.apiKey || !this.steamId) {
      return null;
    }

    const url = `http://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v0001/?appid=${appid}&key=${this.apiKey}&steamid=${this.steamId}`;

    try {
      const response = await fetch(url);
      if (!response.ok) {
        // Some games don't support achievements, which returns 400 Bad Request. Treat as no achievements.
        return { unlocked: 0, total: 0, achievements: [] };
      }

      const data = (await response.json()) as any;
      const achievements: SteamAchievement[] = data.playerstats?.achievements || [];
      const total = achievements.length;
      const unlocked = achievements.filter((a) => a.achieved === 1).length;

      return { unlocked, total, achievements };
    } catch (e) {
      console.warn(`Could not fetch achievements for app ${appid}:`, e);
      return { unlocked: 0, total: 0, achievements: [] };
    }
  }
}
