import { drizzle, LibSQLDatabase } from 'drizzle-orm/libsql';
import { createClient, Client } from '@libsql/client';
import { migrate } from 'drizzle-orm/libsql/migrator';
import * as path from 'path';
import * as fs from 'fs';
import * as schema from '../db/schema';

/**
 * Encapsulates embedded LibSQL/SQLite database connectivity and Drizzle schema migrations.
 */
export class DatabaseService {
  private client: Client | null = null;
  private database: LibSQLDatabase<typeof schema> | null = null;
  private dbPath: string = '';

  constructor() {
    const rootDir = process.cwd();
    const dataDir = path.join(rootDir, '.data');

    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    this.dbPath = path.join(dataDir, 'segame.db');
  }

  /**
   * Initializes the database connection and runs pending schema migrations.
   */
  async initialize(): Promise<LibSQLDatabase<typeof schema>> {
    console.log(`[DatabaseService] Connecting to SQLite database at ${this.dbPath}`);

    this.client = createClient({
      url: `file:${this.dbPath}`,
    });

    this.database = drizzle(this.client, { schema });

    await this.runMigrations();

    return this.database;
  }

  /**
   * Access the initialized Drizzle ORM database instance.
   */
  get db(): LibSQLDatabase<typeof schema> {
    if (!this.database) {
      throw new Error('[DatabaseService] Database is not initialized. Call initialize() first.');
    }
    return this.database;
  }

  /**
   * Locates and applies SQL migrations asynchronously.
   */
  private async runMigrations(): Promise<void> {
    const devMigrationsPath = path.join(process.cwd(), 'src', 'main', 'db', 'migrations');
    const prodMigrationsPath = path.join(process.cwd(), 'resources', 'app', 'dist', 'main', 'db', 'migrations');

    const migrationsFolder = fs.existsSync(devMigrationsPath)
      ? devMigrationsPath
      : fs.existsSync(prodMigrationsPath)
        ? prodMigrationsPath
        : null;

    if (!migrationsFolder) {
      console.warn('[DatabaseService] Migration directory not located. Skipping migration execution.');
      return;
    }

    try {
      console.log(`[DatabaseService] Running migrations from ${migrationsFolder}`);
      await migrate(this.database!, { migrationsFolder });
      console.log('[DatabaseService] Migrations successfully applied.');
    } catch (error) {
      console.error('[DatabaseService] Migration failure:', error);
    }
  }
}
