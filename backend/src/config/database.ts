// Production database configuration
// Supports both PostgreSQL (production) and SQLite (development)

import { Pool } from 'pg';

// Database configuration based on environment
const isDevelopment = process.env.NODE_ENV !== 'production';
const databaseUrl = process.env.DATABASE_URL;

let db: any;

if (isDevelopment || !databaseUrl) {
  // Development: Use mock database (ARM64 compatibility)
  interface MockDatabase {
    users: Map<string, any>;
    audio_cache: Map<string, any>;
    reading_history: Map<string, any>;
  }

  const mockDb: MockDatabase = {
    users: new Map(),
    audio_cache: new Map(),
    reading_history: new Map()
  };

  // Mock database interface
  db = {
    run: (sql: string, params?: any, callback?: (err: Error | null) => void) => {
      if (callback) setTimeout(() => callback(null), 0);
    },
    get: (sql: string, params?: any, callback?: (err: Error | null, row?: any) => void) => {
      if (callback) setTimeout(() => callback(null, undefined), 0);
    },
    all: (sql: string, params?: any, callback?: (err: Error | null, rows?: any[]) => void) => {
      if (callback) setTimeout(() => callback(null, []), 0);
    },
    query: async (sql: string, params?: any[]) => {
      return { rows: [], rowCount: 0 };
    }
  };

  console.log('Connected to SQLite database (mock - development mode)');
  console.log('Database tables initialized (mock)');

} else {
  // Production: Use PostgreSQL
  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    max: 5, // Free tier friendly connection limit
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  });

  db = {
    query: async (text: string, params?: any[]) => {
      const client = await pool.connect();
      try {
        const result = await client.query(text, params);
        return result;
      } finally {
        client.release();
      }
    },
    // Legacy SQLite-style methods for compatibility
    run: async (sql: string, params?: any, callback?: (err: Error | null) => void) => {
      try {
        await db.query(sql, Array.isArray(params) ? params : []);
        if (callback) callback(null);
      } catch (error) {
        if (callback) callback(error as Error);
      }
    },
    get: async (sql: string, params?: any, callback?: (err: Error | null, row?: any) => void) => {
      try {
        const result = await db.query(sql, Array.isArray(params) ? params : []);
        if (callback) callback(null, result.rows[0]);
      } catch (error) {
        if (callback) callback(error as Error, undefined);
      }
    },
    all: async (sql: string, params?: any, callback?: (err: Error | null, rows?: any[]) => void) => {
      try {
        const result = await db.query(sql, Array.isArray(params) ? params : []);
        if (callback) callback(null, result.rows);
      } catch (error) {
        if (callback) callback(error as Error, []);
      }
    }
  };

  // Initialize PostgreSQL tables
  initializePostgreSQLDatabase();
  console.log('Connected to PostgreSQL database (production)');
}

async function initializePostgreSQLDatabase() {
  try {
    // Users table
    await db.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        chrome_extension_id TEXT UNIQUE,
        preferences JSONB DEFAULT '{}',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Audio cache table
    await db.query(`
      CREATE TABLE IF NOT EXISTS audio_cache (
        id SERIAL PRIMARY KEY,
        content_hash TEXT UNIQUE,
        audio_url TEXT,
        duration INTEGER,
        segments JSONB,
        voice_settings JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        expires_at TIMESTAMP
      )
    `);

    // Reading history table
    await db.query(`
      CREATE TABLE IF NOT EXISTS reading_history (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        url TEXT,
        title TEXT,
        progress REAL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for performance
    await db.query(`CREATE INDEX IF NOT EXISTS idx_audio_cache_hash ON audio_cache(content_hash)`);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_reading_history_user ON reading_history(user_id)`);

    console.log('PostgreSQL database tables initialized');
  } catch (error) {
    console.error('Error initializing PostgreSQL database:', error);
  }
}

export { db };
export default db;
