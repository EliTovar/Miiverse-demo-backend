import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Pool, PoolConfig } from 'pg';

/**
 * Conexión a PostgreSQL (ver .env.example):
 * - Producción (Render): DATABASE_URL, la "Internal Database URL" de la base.
 * - Local: DB_HOST, DB_PORT, DB_USER, DB_PASSWORD y DB_NAME. Solo la
 *   contraseña es obligatoria.
 */
function connectionConfig(): PoolConfig {
  if (process.env.DATABASE_URL) {
    return { connectionString: process.env.DATABASE_URL };
  }
  if (!process.env.DB_PASSWORD) {
    throw new Error('Falta DATABASE_URL o DB_PASSWORD en el archivo .env (ver .env.example)');
  }
  return {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    user: process.env.DB_USER ?? 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME ?? 'SocialMedia',
  };
}

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private pool!: Pool;

  async onModuleInit(): Promise<void> {
    this.pool = new Pool(connectionConfig());

    await this.pool.query('SELECT 1');
    console.log('🟢 PostgreSQL conectado');
    await this.createSchema();
  }

  private async createSchema() {
    // La tabla users se crea aquí para que una base de datos vacía funcione.
    // IF NOT EXISTS: no toca una tabla users que ya exista.
    const query = `
      CREATE TABLE IF NOT EXISTS users (
        id            SERIAL PRIMARY KEY,
        username      VARCHAR(100) NOT NULL,
        email         VARCHAR(255) NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role          VARCHAR(20) NOT NULL DEFAULT 'user',
        created_at    TIMESTAMPTZ DEFAULT NOW()
      );

      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS pos_x float8 DEFAULT 0,
      ADD COLUMN IF NOT EXISTS pos_y float8 DEFAULT 0,
      ADD COLUMN IF NOT EXISTS pos_z float8 DEFAULT 0,
      ADD COLUMN IF NOT EXISTS rot_y float8 DEFAULT 0,
      ADD COLUMN IF NOT EXISTS mii jsonb,
      ADD COLUMN IF NOT EXISTS appearance jsonb,
      ADD COLUMN IF NOT EXISTS keyboard_controls boolean;

      CREATE TABLE IF NOT EXISTS world_controls (
        id boolean PRIMARY KEY DEFAULT TRUE CHECK (id),
        keyboard_enabled boolean NOT NULL DEFAULT FALSE
      );
      INSERT INTO world_controls (id) VALUES (TRUE) ON CONFLICT DO NOTHING;
    `;
    await this.pool.query(query);
    console.log('🛠️ Schema de persistencia verificado/actualizado');
  }

  async query<T = any>(text: string, params: any[] = []): Promise<T[]> {
    const result = await this.pool.query(text, params);
    return result.rows as T[];
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
