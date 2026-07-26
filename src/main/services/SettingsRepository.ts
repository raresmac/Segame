import { LibSQLDatabase } from 'drizzle-orm/libsql';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema';

/**
 * Data Access Object for reading and storing application configuration settings.
 */
export class SettingsRepository {
  private db: LibSQLDatabase<typeof schema>;

  constructor(db: LibSQLDatabase<typeof schema>) {
    this.db = db;
  }

  /**
   * Retrieves a single setting value from the database, falling back to process environment variables.
   */
  async getSettingValue(key: string): Promise<string> {
    const list = await this.db.select().from(schema.settings).where(eq(schema.settings.key, key));
    const record = list[0];
    if (record?.value) {
      return record.value;
    }
    return process.env[key] || '';
  }

  /**
   * Returns a key-value dictionary of all stored application settings.
   */
  async getAllSettings(): Promise<Record<string, string>> {
    const list = await this.db.select().from(schema.settings);
    const result: Record<string, string> = {};

    for (const row of list) {
      result[row.key] = row.value;
    }

    const defaultKeys = [
      'STEAM_API_KEY',
      'STEAM_USER_ID',
      'IGDB_CLIENT_ID',
      'IGDB_CLIENT_SECRET',
      'STEAMGRIDDB_API_KEY',
    ];

    for (const key of defaultKeys) {
      if (!result[key]) {
        result[key] = process.env[key] || '';
      }
    }

    return result;
  }

  /**
   * Persists a key-value map of configuration settings into the database.
   */
  async saveSettings(settingsMap: Record<string, string>): Promise<void> {
    for (const [key, value] of Object.entries(settingsMap)) {
      await this.db
        .insert(schema.settings)
        .values({ key, value })
        .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
    }
  }
}
