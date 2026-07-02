export class SteamGridDBService {
  private apiKey: string;
  private baseUrl = 'https://www.steamgriddb.com/api/v2';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  private async fetchSGDB(endpoint: string): Promise<any> {
    if (!this.apiKey) {
      throw new Error('SteamGridDB API Key is missing');
    }

    const url = `${this.baseUrl}/${endpoint}`;
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
      },
    });

    if (!response.ok) {
      throw new Error(`SteamGridDB returned status ${response.status}`);
    }

    const resJson = (await response.json()) as any;
    if (!resJson.success) {
      throw new Error(`SteamGridDB error: ${resJson.errors?.join(', ') || 'Unknown error'}`);
    }

    return resJson.data;
  }

  // Get cover and banner urls for a Steam AppID
  async fetchAssetsForApp(appid: number): Promise<{ coverUrl: string | null; bannerUrl: string | null }> {
    try {
      // Step 1: Find SteamGridDB game ID by Steam AppID
      const gameData = await this.fetchSGDB(`games/steam/${appid}`);
      if (!gameData || !gameData.id) {
        return { coverUrl: null, bannerUrl: null };
      }

      const gameId = gameData.id;

      // Step 2: Fetch grids (2:3 vertical covers preferred)
      const grids = await this.fetchSGDB(`grids/game/${gameId}?styles=alternate,official&dimensions=600x900,345x518,460x690`);
      const coverUrl = grids && grids.length > 0 ? grids[0].url : null;

      // Step 3: Fetch heroes (landscape banners)
      const heroes = await this.fetchSGDB(`heroes/game/${gameId}`);
      const bannerUrl = heroes && heroes.length > 0 ? heroes[0].url : null;

      return { coverUrl, bannerUrl };
    } catch (error) {
      console.error(`[SteamGridDB] Error fetching assets for AppID ${appid}:`, error);
      return { coverUrl: null, bannerUrl: null };
    }
  }
}
