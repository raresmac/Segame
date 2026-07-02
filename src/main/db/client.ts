import { drizzle } from 'drizzle-orm/libsql';
import { createClient } from '@libsql/client';
import { migrate } from 'drizzle-orm/libsql/migrator';
import * as path from 'path';
import * as fs from 'fs';
import * as schema from './schema';

// Resolve directory path for data storage inside the root directory of the application
const rootDir = process.cwd();
const dataDir = path.join(rootDir, '.data');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'segame.db');

// Create the LibSQL local client pointing to the file url
const client = createClient({
  url: `file:${dbPath}`,
});

export const db = drizzle(client, { schema });

export async function initDb() {
  console.log(`[Database] Initializing at: ${dbPath}`);
  
  // Resolve migrations path
  // Since tsc doesn't copy static .sql files to dist/, we load directly from src/ in development
  const devMigrationsPath = path.join(process.cwd(), 'src', 'main', 'db', 'migrations');
  const prodMigrationsPath = path.join(process.cwd(), 'resources', 'app', 'dist', 'main', 'db', 'migrations');
  
  const migrationsFolder = fs.existsSync(devMigrationsPath)
    ? devMigrationsPath
    : fs.existsSync(prodMigrationsPath)
      ? prodMigrationsPath
      : null;

  if (migrationsFolder) {
    try {
      console.log(`[Database] Running migrations from: ${migrationsFolder}`);
      // LibSQL migrator is asynchronous
      await migrate(db, { migrationsFolder });
      console.log('[Database] Migrations applied successfully');
    } catch (error) {
      console.error('[Database] Failed to apply migrations:', error);
    }
  } else {
    console.warn('[Database] Migrations folder not found. Skipping auto-migrations.');
  }
}
