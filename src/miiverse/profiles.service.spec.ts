import { DatabaseService } from '../database/database.service';
import { ProfilesService } from './profiles.service';

describe('ProfilesService - retrato de cuenta', () => {
  const query = jest.fn();
  const service = new ProfilesService({ query } as unknown as DatabaseService);
  beforeEach(() => query.mockReset());

  it('permite ver el perfil de una cuenta sin publicaciones', async () => {
    const account = { username: 'eli', avatar_url: '/miiverse/users/7/avatar?v=hash',
      posts_count: 0, yeahs_received: 0, communities_count: 0, first_post_at: null };
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([account]);
    await expect(service.getUserProfile('eli', { page: 1, limit: 20, sort: 'recent' }))
      .resolves.toEqual({ ...account, posts: [] });
  });

  it('permite abrir el perfil desde la plaza incluso sin publicaciones ni retrato', async () => {
    const account = { username: 'nuevo', avatar_url: null, posts_count: 0,
      yeahs_received: 0, communities_count: 0, first_post_at: null };
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([account]);
    await expect(service.getUserProfile('nuevo', { page: 1, limit: 20, sort: 'recent' }))
      .resolves.toEqual({ ...account, posts: [] });
    expect(query.mock.calls[1][0]).not.toContain("AND u.mii->>'portrait'");
  });

  it('sirve únicamente la imagen pública del usuario', async () => {
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2WQAAAAASUVORK5CYII=';
    query.mockResolvedValueOnce([{ portrait: 'data:image/png;base64,' + png }]);
    await expect(service.getAvatar(7)).resolves.toEqual(Buffer.from(png, 'base64'));
    expect(query).toHaveBeenCalledWith(expect.stringContaining("mii->>'portrait'"), [7]);
  });

  it('responde 404 cuando no hay retrato guardado', async () => {
    query.mockResolvedValueOnce([{ portrait: null }]);
    await expect(service.getAvatar(7)).rejects.toMatchObject({ status: 404 });
  });
});
