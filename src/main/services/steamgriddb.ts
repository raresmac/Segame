/**
 * Service for querying SteamGridDB API for high-resolution vertical covers and landscape banners.
 */
export class SteamGridDBService {
  private apiKey: string;
  private baseUrl = 'https://www.steamgriddb.com/api/v2';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  /**
   * Helper wrapper for making authenticated GET requests to SteamGridDB.
   */
  private async fetchSGDB(endpoint: string): Promise<any> {
    if (!this.apiKey) {
      throw new Error('SteamGridDB API key missing');
    }

    const url = `${this.baseUrl}/${endpoint}`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
      },
    });

    if (!response.ok) {
      throw new Error(`SteamGridDB HTTP ${response.status}`);
    }

    const resJson = (await response.json()) as any;
    if (!resJson.success) {
      throw new Error(`SteamGridDB error: ${resJson.errors?.join(', ') || 'Unknown response failure'}`);
    }

    return resJson.data;
  }

  /**
   * Fetches vertical cover art and hero backdrop URLs for a Steam AppID.
   */
  async fetchAssetsForApp(appid: number): Promise<{ coverUrl: string | null; bannerUrl: string | null }> {
    try {
      const gameData = await this.fetchSGDB(`games/steam/${appid}`);
      if (!gameData || !gameData.id) {
        return { coverUrl: null, bannerUrl: null };
      }

      const gameId = gameData.id;

      // 2:3 ratio vertical artwork
      const grids = await this.fetchSGDB(`grids/game/${gameId}?styles=alternate,official&dimensions=1024x1536,600x900`);
      const coverUrl = grids && grids.length > 0 ? grids[0].url : null;

      // Hero landscape backdrops
      const heroes = await this.fetchSGDB(`heroes/game/${gameId}`);
      const bannerUrl = heroes && heroes.length > 0 ? heroes[0].url : null;

      return { coverUrl, bannerUrl };
    } catch (error) {
      console.warn(`[SteamGridDBService] Asset lookup failed for AppID ${appid}:`, error);
      return { coverUrl: null, bannerUrl: null };
    }
  }
}
