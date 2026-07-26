import { IGDBMetadata, ExternalSearchResult } from '../../shared/types';

/**
 * Service for fetching game metadata and artwork from Twitch IGDB v4 API.
 */
export class IGDBService {
  private clientId: string;
  private clientSecret: string;
  private accessToken: string | null = null;
  private tokenExpiresAt: number = 0;

  constructor(clientId: string, clientSecret: string) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
  }

  /**
   * Retrieves or refreshes OAuth2 bearer token from Twitch.
   */
  private async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpiresAt) {
      return this.accessToken;
    }

    if (!this.clientId || !this.clientSecret) {
      throw new Error('IGDB Client ID or Client Secret missing in configuration');
    }

    const url = `https://id.twitch.tv/oauth2/token?client_id=${this.clientId}&client_secret=${this.clientSecret}&grant_type=client_credentials`;
    const response = await fetch(url, { method: 'POST' });

    if (!response.ok) {
      throw new Error(`Twitch OAuth HTTP ${response.status}`);
    }

    const data = (await response.json()) as any;
    this.accessToken = data.access_token;
    // Buffer expiration by 60 seconds
    this.tokenExpiresAt = Date.now() + (data.expires_in - 60) * 1000;

    return this.accessToken!;
  }

  /**
   * Internal wrapper for querying IGDB endpoints with standard OAuth headers.
   */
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
      throw new Error(`IGDB ${endpoint} request failed: HTTP ${response.status} - ${errorText}`);
    }

    return response.json();
  }

  /**
   * Maps a Steam AppID to IGDB game details and genres/developers metadata.
   */
  async fetchMetadataForApp(appid: number): Promise<IGDBMetadata | null> {
    try {
      const externalGames = await this.queryIGDB(
        'external_games',
        `fields game; where uid = "${appid}" & category = 1;`
      );

      if (!externalGames || externalGames.length === 0 || !externalGames[0].game) {
        return null;
      }

      const gameId = externalGames[0].game;

      const gameDetails = await this.queryIGDB(
        'games',
        `fields summary, storyline, rating, first_release_date, genres.name, involved_companies.company.name, involved_companies.developer; where id = ${gameId};`
      );

      if (!gameDetails || gameDetails.length === 0) {
        return null;
      }

      const game = gameDetails[0];
      const genres = game.genres ? game.genres.map((g: any) => g.name) : [];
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
      console.error(`[IGDBService] Metadata query error for AppID ${appid}:`, error);
      return null;
    }
  }

  /**
   * Performs title search across IGDB database for adding non-Steam games.
   */
  async searchGames(query: string): Promise<ExternalSearchResult[]> {
    try {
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

        let coverUrl: string | null = null;
        if (g.cover && g.cover.url) {
          coverUrl = g.cover.url.startsWith('//')
            ? `https:${g.cover.url.replace('t_thumb', 't_720p')}`
            : g.cover.url.replace('t_thumb', 't_720p');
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
      console.error(`[IGDBService] Search query failure for "${query}":`, error);
      return [];
    }
  }
}
