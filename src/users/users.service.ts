import * as bcrypt from 'bcrypt';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Subject } from 'rxjs';
import { DatabaseService } from '../database/database.service';
import type { AccountMii, PlayableMii } from './account-mii';
import type { MiiAppearance } from './mii-appearance';

@Injectable()
export class UsersService {
  /**
   * Avisa cuando un usuario guarda su Mii, para que el multijugador lo
   * reenvíe a los demás. Trae `avatar` (Mii Creator) o `appearance` (editor por piezas).
   */
  private readonly miiChanges = new Subject<{ userId: number; avatar?: PlayableMii; appearance?: MiiAppearance }>();
  readonly miiChanges$ = this.miiChanges.asObservable();

  constructor(private readonly db: DatabaseService) {}

  async createUser(username: string, email: string, password: string) {
    // 🔐 Hashear password
    const passwordHash = await bcrypt.hash(password, 10);

    const [user] = await this.db.query<{
      id: number;
      username: string;
      email: string;
    }>(
      `INSERT INTO users (username, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, username, email`,
      [username, email, passwordHash],
    );

    return user;
  }

  async findById(id: number) {
    const [user] = await this.db.query<{
      id: number;
      username: string;
      email: string;
      pos_x: number;
      pos_y: number;
      pos_z: number;
      rot_y: number;
      avatar: PlayableMii | null;
      appearance: MiiAppearance | null;
    }>(
      "SELECT id, username, email, pos_x, pos_y, pos_z, rot_y, mii->'avatar' AS avatar, appearance FROM users WHERE id = $1",
      [id],
    );
    return user;
  }

  async getMii(userId: number): Promise<AccountMii | null> {
    const [user] = await this.db.query<{ mii: AccountMii | null }>(
      'SELECT mii FROM users WHERE id = $1', [userId],
    );
    if (!user) throw new NotFoundException('Usuario no encontrado.');
    return user.mii;
  }

  /** Categoría pública del último dibujo de la cuenta, no del último post de texto. */
  async getLatestDrawingCategory(userId: number): Promise<{ hasDrawing: boolean; category: string | null }> {
    const [drawing] = await this.db.query<{ category: string | null }>(
      `SELECT NULLIF(btrim(game_title), '') AS category
         FROM miiverse_posts
        WHERE user_id = $1 AND NULLIF(drawing_url, '') IS NOT NULL
        ORDER BY created_at DESC, id DESC
        LIMIT 1`,
      [userId],
    );
    return { hasDrawing: Boolean(drawing), category: drawing?.category ?? null };
  }

  async saveMii(userId: number, mii: AccountMii): Promise<AccountMii> {
    const [user] = await this.db.query<{ mii: AccountMii }>(
      'UPDATE users SET mii = $1::jsonb WHERE id = $2 RETURNING mii', [JSON.stringify(mii), userId],
    );
    if (!user) throw new NotFoundException('Usuario no encontrado.');
    this.miiChanges.next({ userId, avatar: user.mii.avatar });
    return user.mii;
  }

  async getAppearance(userId: number): Promise<MiiAppearance | null> {
    const [user] = await this.db.query<{ appearance: MiiAppearance | null }>(
      'SELECT appearance FROM users WHERE id = $1', [userId],
    );
    if (!user) throw new NotFoundException('Usuario no encontrado.');
    return user.appearance;
  }

  async saveAppearance(userId: number, appearance: MiiAppearance): Promise<MiiAppearance> {
    const [user] = await this.db.query<{ appearance: MiiAppearance }>(
      'UPDATE users SET appearance = $1::jsonb WHERE id = $2 RETURNING appearance', [JSON.stringify(appearance), userId],
    );
    if (!user) throw new NotFoundException('Usuario no encontrado.');
    this.miiChanges.next({ userId, appearance: user.appearance });
    return user.appearance;
  }

  async updatePosition(
    id: number,
    pos: { x: number; y: number; z: number },
    rot: { y: number },
  ) {
    await this.db.query(
      `UPDATE users 
       SET pos_x = $1, pos_y = $2, pos_z = $3, rot_y = $4 
       WHERE id = $5`,
      [pos.x, pos.y, pos.z, rot.y, id],
    );
  }
}
