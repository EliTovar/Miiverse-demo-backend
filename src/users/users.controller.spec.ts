import { UsersController } from './users.controller';
import { Role } from '../auth/constants/roles.enum';
import { UsersService } from './users.service';

describe('UsersController', () => {
  const getMii = jest.fn();
  const saveMii = jest.fn();
  const controller = new UsersController({ getMii, saveMii } as unknown as UsersService);
  const user = { id: 7, username: 'mii', role: Role.USER };

  it('GET /users/profile devuelve el usuario del token', () => {
    expect(controller.getProfile(user)).toEqual(user);
  });

  it('carga y guarda el Mii del usuario autenticado', async () => {
    const data = Buffer.alloc(126);
    data[0] = 4;
    const mii = { editorData: data.toString('base64'), avatar: { studio: '00'.repeat(46), parts: Array(9).fill(-1) } };
    getMii.mockResolvedValue(mii);
    saveMii.mockResolvedValue(mii);
    await expect(controller.getMii(user)).resolves.toEqual({ mii });
    await expect(controller.saveMii(user, { ...mii, userId: 99 })).resolves.toEqual({ mii });
    expect(getMii).toHaveBeenCalledWith(user.id);
    expect(saveMii).toHaveBeenCalledWith(user.id, mii);
  });

  it('rechaza una apariencia incompleta antes de persistirla', async () => {
    saveMii.mockClear();
    await expect(controller.saveMii(user, { editorData: 'a' })).rejects.toMatchObject({ status: 400 });
    expect(saveMii).not.toHaveBeenCalled();
  });
});
