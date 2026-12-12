import * as bcrypt from 'bcrypt';
import { UsersService } from './users.service';
import { DatabaseService } from '../database/database.service';

/** BD falsa: guarda la última consulta y devuelve lo que le digamos. */
function fakeDb(rows: unknown[] = []) {
  const query = jest.fn().mockResolvedValue(rows);
  return { db: { query } as unknown as DatabaseService, query };
}

describe('UsersService', () => {
  it('consulta solo el último dibujo de la cuenta en orden descendente', async () => {
    const { db, query } = fakeDb([{ category: 'Splatoon 3' }]);
    await expect(new UsersService(db).getLatestDrawingCategory(7)).resolves.toEqual({
      hasDrawing: true, category: 'Splatoon 3',
    });
    expect(query).toHaveBeenCalledWith(expect.stringContaining("NULLIF(drawing_url, '') IS NOT NULL"), [7]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('ORDER BY created_at DESC, id DESC'), [7]);
  });

  it('distingue cuenta sin dibujos de dibujo sin categoría', async () => {
    await expect(new UsersService(fakeDb([]).db).getLatestDrawingCategory(7)).resolves.toEqual({
      hasDrawing: false, category: null,
    });
    await expect(new UsersService(fakeDb([{ category: null }]).db).getLatestDrawingCategory(7)).resolves.toEqual({
      hasDrawing: true, category: null,
    });
  });
  it('createUser guarda la contraseña hasheada, nunca en texto plano', async () => {
    const { db, query } = fakeDb([{ id: 1, username: 'mii', email: 'mii@test.com' }]);
    const service = new UsersService(db);

    const user = await service.createUser('mii', 'mii@test.com', 'secreta123');

    const [, params] = query.mock.calls[0] as [string, string[]];
    const storedHash = params[2];
    expect(storedHash).not.toBe('secreta123');
    await expect(bcrypt.compare('secreta123', storedHash)).resolves.toBe(true);
    expect(user).toEqual({ id: 1, username: 'mii', email: 'mii@test.com' });
  });

  it('findById consulta por id con parámetro (sin concatenar SQL)', async () => {
    const { db, query } = fakeDb([{ id: 3, username: 'eli' }]);
    const service = new UsersService(db);

    await expect(service.findById(3)).resolves.toEqual({ id: 3, username: 'eli' });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('WHERE id = $1'), [3]);
  });
});
