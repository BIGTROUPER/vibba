import BetterSqlite3 from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';

export interface DbConfig {
  path: string;
  readonly?: boolean;
}

export interface DatabaseConnection {
  db: BetterSQLite3Database<typeof schema>;
  sqlite: BetterSqlite3.Database;
  close: () => void;
}

export function createDatabase(config: DbConfig): DatabaseConnection {
  const sqlite = new BetterSqlite3(config.path, {
    readonly: config.readonly ?? false,
    fileMustExist: false,
  });

  // Enable WAL mode for better concurrent performance
  sqlite.pragma('journal_mode = WAL');

  // Enable foreign keys
  sqlite.pragma('foreign_keys = ON');

  const db = drizzle(sqlite, { schema });

  return {
    db,
    sqlite,
    close: () => sqlite.close(),
  };
}

export type Database = BetterSQLite3Database<typeof schema>;
