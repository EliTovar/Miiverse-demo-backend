import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Subject } from 'rxjs';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class MovementControlsService {
  private readonly changes = new Subject<void>();
  readonly changes$ = this.changes.asObservable();

  constructor(private readonly db: DatabaseService) {}

  async getForUser(userId: number): Promise<{ keyboardEnabled: boolean }> {
    const [row] = await this.db.query<{ keyboardEnabled: boolean }>(
      `SELECT COALESCE(u.keyboard_controls, (SELECT keyboard_enabled FROM world_controls WHERE id), FALSE) AS "keyboardEnabled"
         FROM users u WHERE u.id = $1`, [userId],
    );
    if (!row) throw new NotFoundException('Usuario no encontrado.');
    return row;
  }

  async getAdminPolicy(adminId: number): Promise<{ globalEnabled: boolean; ownOverride: boolean | null }> {
    const [row] = await this.db.query<{ globalEnabled: boolean; ownOverride: boolean | null }>(
      `SELECT COALESCE((SELECT keyboard_enabled FROM world_controls WHERE id), FALSE) AS "globalEnabled",
              keyboard_controls AS "ownOverride" FROM users WHERE id = $1`, [adminId],
    );
    if (!row) throw new NotFoundException('Usuario no encontrado.');
    return row;
  }

  async setGlobal(enabled: unknown): Promise<{ globalEnabled: boolean }> {
    if (typeof enabled !== 'boolean') throw new BadRequestException('El permiso global debe ser booleano.');
    const [row] = await this.db.query<{ globalEnabled: boolean }>(
      `INSERT INTO world_controls (id, keyboard_enabled) VALUES (TRUE, $1)
       ON CONFLICT (id) DO UPDATE SET keyboard_enabled = EXCLUDED.keyboard_enabled
       RETURNING keyboard_enabled AS "globalEnabled"`, [enabled],
    );
    this.changes.next();
    return row;
  }

  async setUser(id: number, override: unknown): Promise<{ id: number; keyboard_controls: boolean | null }> {
    if (override !== null && typeof override !== 'boolean') {
      throw new BadRequestException('El permiso debe ser true, false o null (heredar).');
    }
    const [row] = await this.db.query<{ id: number; keyboard_controls: boolean | null }>(
      'UPDATE users SET keyboard_controls = $2 WHERE id = $1 RETURNING id, keyboard_controls',
      [id, override],
    );
    if (!row) throw new NotFoundException('Usuario no encontrado.');
    this.changes.next();
    return row;
  }
}
