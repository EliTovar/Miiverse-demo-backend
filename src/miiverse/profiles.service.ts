import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { parseMiiPortrait } from '../users/account-mii';
import {
  MiiversePost,
  MiiverseTopPlayer,
  MiiverseTopPlayers,
  MiiverseUserProfile,
  MiiverseUserSummary,
  PageQuery,
} from './miiverse-post.entity';
import {
  accountAvatarPath,
  authorAvatarPath,
  drawingPath,
  ORDER_BY,
  POST_COLUMNS,
  POST_COMMUNITY_KEY,
} from './miiverse-sql';

/** Usuarios vistos desde la red social: búsqueda, perfil público y Top Players. */
@Injectable()
export class ProfilesService {
  constructor(private readonly db: DatabaseService) {}

  /**
   * Búsqueda por nombre, incluyendo cuentas con retrato que aún no tienen posts.
   * Sin texto devuelve los más activos. Máximo 30 resultados.
   */
  async searchUsers(search?: string): Promise<MiiverseUserSummary[]> {
    const term = search?.trim();
    return this.db.query<MiiverseUserSummary>(
      `SELECT * FROM (
        SELECT p.username,
               (ARRAY_AGG(${authorAvatarPath('p')} ORDER BY p.created_at DESC))[1] AS avatar_url,
               COUNT(*)::int AS posts_count
          FROM miiverse_posts p
         WHERE $1::text IS NULL OR p.username ILIKE '%' || $1 || '%'
         GROUP BY p.username
        UNION ALL
        SELECT DISTINCT ON (u.username) u.username, ${accountAvatarPath('u')}, 0
          FROM users u
         WHERE ($1::text IS NULL OR u.username ILIKE '%' || $1 || '%')
           AND u.mii->>'portrait' IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM miiverse_posts p WHERE p.username = u.username)
      ) profiles
        ORDER BY posts_count DESC, username ASC
        LIMIT 30`,
      [term ? term : null],
    );
  }

  /**
   * Perfil público a partir de sus posts o, si todavía no publica, de su Mii.
   * Se busca por `username` para conservar los perfiles de ejemplo.
   */
  async getUserProfile(
    username: string,
    query: PageQuery,
  ): Promise<MiiverseUserProfile> {
    const [summary] = await this.db.query<Omit<MiiverseUserProfile, 'posts'>>(
      `SELECT p.username,
              (ARRAY_AGG(${authorAvatarPath('p')} ORDER BY p.created_at DESC))[1] AS avatar_url,
              COUNT(*)::int AS posts_count,
              COALESCE(SUM(yeahs), 0)::int AS yeahs_received,
              COUNT(DISTINCT NULLIF(${POST_COMMUNITY_KEY}, ''))::int AS communities_count,
              MIN(created_at) AS first_post_at
         FROM miiverse_posts p
        WHERE username = $1
        GROUP BY username`,
      [username],
    );
    if (!summary) {
      const [account] = await this.db.query<Omit<MiiverseUserProfile, 'posts'>>(
        `SELECT u.username, ${accountAvatarPath('u')} AS avatar_url,
                0 AS posts_count, 0 AS yeahs_received, 0 AS communities_count,
                NULL::timestamptz AS first_post_at
           FROM users u WHERE u.username = $1
           ORDER BY u.id LIMIT 1`,
        [username],
      );
      if (!account) throw new NotFoundException('El usuario no existe');
      return { ...account, posts: [] };
    }

    const posts = await this.db.query<MiiversePost>(
      `SELECT ${POST_COLUMNS} FROM miiverse_posts p WHERE username = $1
        ORDER BY ${ORDER_BY[query.sort]} LIMIT $2 OFFSET $3`,
      [username, query.limit, (query.page - 1) * query.limit],
    );
    return { ...summary, posts };
  }

  /** Solo expone el retrato público, nunca los datos del editor ni el email. */
  async getAvatar(id: number): Promise<Buffer> {
    const [row] = await this.db.query<{ portrait: string | null }>(
      "SELECT mii->>'portrait' AS portrait FROM users WHERE id = $1", [id],
    );
    const portrait = parseMiiPortrait(row?.portrait);
    if (!portrait) throw new NotFoundException('El usuario no tiene retrato');
    return Buffer.from(portrait.slice('data:image/png;base64,'.length), 'base64');
  }

  // ─── Top Players semanal ──────────────────────────────────────────────────

  /**
   * Los 5 usuarios que más Yeahs recibieron en sus publicaciones (dibujos o
   * texto) durante una semana de lunes a domingo, en la zona horaria `tz`.
   * `weeksAgo` = 0 es la semana actual, 1 la anterior, etc. Se cuenta cuándo
   * se dio cada Yeah (miiverse_yeahs.created_at), no cuándo se publicó el post.
   * Los Yeahs de ejemplo (contador aleatorio de los posts seed) no cuentan.
   */
  async getTopPlayers(
    weeksAgo: number,
    timeZone: string,
  ): Promise<MiiverseTopPlayers> {
    const players = await this.db.query<MiiverseTopPlayer>(
      `WITH week AS (
         SELECT (date_trunc('week', NOW() AT TIME ZONE $1) - ($2::int * INTERVAL '7 days')) AT TIME ZONE $1 AS start
       ),
       per_post AS (
         SELECT p.id, p.username, ${authorAvatarPath('p')} AS mii_avatar_url, ${drawingPath('p')} AS drawing_url, p.created_at, COUNT(*)::int AS yeahs
           FROM miiverse_yeahs y
           JOIN miiverse_posts p ON p.id = y.post_id
           CROSS JOIN week w
          WHERE y.created_at >= w.start AND y.created_at < w.start + INTERVAL '7 days'
          GROUP BY p.id
       )
       SELECT username,
              SUM(yeahs)::int AS yeahs,
              COUNT(*)::int AS posts_count,
              (ARRAY_AGG(mii_avatar_url ORDER BY created_at DESC))[1] AS avatar_url,
              (ARRAY_AGG(id ORDER BY yeahs DESC, created_at DESC))[1] AS top_post_id,
              (ARRAY_AGG(drawing_url ORDER BY yeahs DESC, created_at DESC)
                 FILTER (WHERE drawing_url IS NOT NULL))[1] AS top_drawing_url
         FROM per_post
        GROUP BY username
        ORDER BY yeahs DESC, username ASC
        LIMIT 5`,
      [timeZone, weeksAgo],
    );
    const [{ start, end }] = await this.db.query<{ start: Date; end: Date }>(
      `SELECT (date_trunc('week', NOW() AT TIME ZONE $1) - ($2::int * INTERVAL '7 days')) AT TIME ZONE $1 AS start,
              (date_trunc('week', NOW() AT TIME ZONE $1) - (($2::int - 1) * INTERVAL '7 days')) AT TIME ZONE $1 AS "end"`,
      [timeZone, weeksAgo],
    );
    return { week_start: start, week_end: end, players };
  }
}
