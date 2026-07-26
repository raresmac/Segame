import { LibSQLDatabase } from 'drizzle-orm/libsql';
import { eq, and } from 'drizzle-orm';
import * as schema from '../db/schema';

export interface CollectionRecord {
  id: number;
  name: string;
}

/**
 * Data Access Object for custom user game collections.
 */
export class CollectionRepository {
  private db: LibSQLDatabase<typeof schema>;

  constructor(db: LibSQLDatabase<typeof schema>) {
    this.db = db;
  }

  /**
   * Fetches all user collections ordered alphabetically.
   */
  async getAllCollections(): Promise<CollectionRecord[]> {
    return this.db.select().from(schema.collections).orderBy(schema.collections.name);
  }

  /**
   * Creates a new custom collection.
   */
  async createCollection(name: string): Promise<CollectionRecord> {
    const inserted = await this.db.insert(schema.collections).values({ name }).returning();
    return inserted[0];
  }

  /**
   * Deletes a custom collection by ID.
   */
  async deleteCollection(id: number): Promise<void> {
    await this.db.delete(schema.collections).where(eq(schema.collections.id, id));
  }

  /**
   * Adds a game to a collection.
   */
  async addGameToCollection(appid: number, collectionId: number): Promise<void> {
    await this.db.insert(schema.gameCollections).values({ appid, collectionId });
  }

  /**
   * Removes a game from a collection.
   */
  async removeGameFromCollection(appid: number, collectionId: number): Promise<void> {
    await this.db
      .delete(schema.gameCollections)
      .where(
        and(
          eq(schema.gameCollections.appid, appid),
          eq(schema.gameCollections.collectionId, collectionId)
        )
      );
  }
}
