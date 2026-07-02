export interface IGDBMetadata {
  igdbId: number;
  summary: string;
  storyline: string;
  rating: number;
  releaseDate: number; // Unix timestamp
  genres: string[];
  developers: string[];
}

export class IGDBService {
  private clientId: string;
  private clientSecret: string;
  private accessToken: string | null = null;
  private tokenExpiresAt: number = 0;

  constructor(clientId: string, clientSecret: string) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
  }

  // Get or refresh access token
  private async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpiresAt) {
      return this.accessToken;
    }

    if (!this.clientId || !this.clientSecret) {
      throw new Error('IGDB Client ID or Client Secret is missing');
    }

    const url = `https://id.twitch.tv/oauth2/token?client_id=${this.clientId}&client_secret=${this.clientSecret}&grant_type=client_credentials`;
    const response = await fetch(url, { method: 'POST' });
    
    if (!response.ok) {
      throw new Error(`Twitch OAuth returned status ${response.status}`);
    }

    const data = (await response.json()) as any;
    this.accessToken = data.access_token;
    // Buffer of 60 seconds
    this.tokenExpiresAt = Date.now() + (data.expires_in - 60) * 1000;
    
    return this.accessToken!;
  }

  // Query IGDB endpoint helper
  private async queryIGDB(endpoint: string, queryBody: string): Promise<any> {
    const token = await this.getAccessToken();
    const url = `https://api.igdb.com/v4/${endpoint}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Client-ID': this.clientId,
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'text/plain',
      },
      body: queryBody,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`IGDB query failed on ${endpoint}: Status ${response.status} - ${errorText}`);
    }

    return response.json();
  }

  // Maps a Steam AppID to metadata using the external_games endpoint
  async fetchMetadataForApp(appid: number): Promise<IGDBMetadata | null> {
    try {
      // Step 1: Match Steam AppID to IGDB game id
      // category = 1 matches Steam external links
      const externalGames = await this.queryIGDB(
        'external_games',
        `fields game; where uid = "${appid}" & category = 1;`
      );

      if (!externalGames || externalGames.length === 0 || !externalGames[0].game) {
        console.warn(`[IGDB] No match found for Steam AppID: ${appid}`);
        return null;
      }

      const gameId = externalGames[0].game;

      // Step 2: Fetch game details
      const gameDetails = await this.queryIGDB(
        'games',
        `fields summary, storyline, rating, first_release_date, genres.name, involved_companies.company.name, involved_companies.developer; where id = ${gameId};`
      );

      if (!gameDetails || gameDetails.length === 0) {
        return null;
      }

      const game = gameDetails[0];

      // Extract genres
      const genres = game.genres ? game.genres.map((g: any) => g.name) : [];

      // Extract developers
      const developers: string[] = [];
      if (game.involved_companies) {
        game.involved_companies.forEach((ic: any) => {
          if (ic.developer && ic.company?.name) {
            developers.push(ic.company.name);
          }
        });
      }

      return {
        igdbId: gameId,
        summary: game.summary || '',
        storyline: game.storyline || '',
        rating: game.rating || 0,
        releaseDate: game.first_release_date || 0,
        genres,
        developers,
      };
    } catch (error) {
      console.error(`[IGDB] Error fetching metadata for AppID ${appid}:`, error);
      return null;
    }
  }

  // Search games by name query on IGDB
  async searchGames(query: string): Promise<any[]> {
    try {
      // Query IGDB games endpoint for matching titles
      const games = await this.queryIGDB(
        'games',
        `search "${query}"; fields name, summary, storyline, rating, first_release_date, genres.name, involved_companies.company.name, involved_companies.developer, cover.url; limit 10;`
      );

      if (!games) return [];

      return games.map((g: any) => {
        const genres = g.genres ? g.genres.map((gen: any) => gen.name) : [];
        const developers: string[] = [];
        if (g.involved_companies) {
          g.involved_companies.forEach((ic: any) => {
            if (ic.developer && ic.company?.name) {
              developers.push(ic.company.name);
            }
          });
        }

        // Convert IGDB image url to high-res cover size if present
        let coverUrl = null;
        if (g.cover && g.cover.url) {
          // Replace t_thumb with t_cover_big
          coverUrl = g.cover.url.startsWith('//')
            ? `https:${g.cover.url.replace('t_thumb', 't_cover_big')}`
            : g.cover.url.replace('t_thumb', 't_cover_big');
        }

        return {
          igdbId: g.id,
          name: g.name,
          summary: g.summary || '',
          storyline: g.storyline || '',
          rating: g.rating || 0,
          releaseDate: g.first_release_date || 0,
          genres,
          developers,
          coverUrl,
        };
      });
    } catch (error) {
      console.error(`[IGDB] Error searching games for query "${query}":`, error);
      return [];
    }
  }
}
