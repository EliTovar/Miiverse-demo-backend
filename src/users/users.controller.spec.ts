import { UsersController } from './users.controller';
import { Role } from '../auth/constants/roles.enum';
import { UsersService } from './users.service';

describe('UsersController', () => {
  const getMii = jest.fn();
  const saveMii = jest.fn();
  const getAppearance = jest.fn();
  const saveAppearance = jest.fn();
  const controller = new UsersController({ getMii, saveMii, getAppearance, saveAppearance } as unknown as UsersService);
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

  it('carga y guarda el Mii por piezas del usuario autenticado', async () => {
    const appearance = {
      head: 'head-00', hair: 'hair-026', hairFlip: false, eyebrows: '04', eyes: '004',
      nose: 'nose-01', mouth: '049', mustache: null, beard: null, mole: false,
      glasses: null, height: 0.5, weight: 0.5, top: 'tshirt-long', bottoms: 'pants-long', shoes: 'sneaker',
      colors: {
        skin: '#fbdcbc', hair: '#5a3420', eyes: '#1c1c1c', mouth: '#e9b49c',
        glasses: '#303030', favorite: '#d93a2e', bottoms: '#5a5f6a', shoes: '#5a5f6a',
      },
      adjust: {},
    };
    getAppearance.mockResolvedValue(appearance);
    saveAppearance.mockResolvedValue(appearance);
    await expect(controller.getAppearance(user)).resolves.toEqual({ appearance });
    await expect(controller.saveAppearance(user, appearance)).resolves.toEqual({ appearance });
    expect(saveAppearance).toHaveBeenCalledWith(user.id, appearance);
  });

  it('rechaza un Mii por piezas inválido antes de persistirlo', async () => {
    saveAppearance.mockClear();
    await expect(controller.saveAppearance(user, { head: 'head-00' })).rejects.toMatchObject({ status: 400 });
    expect(saveAppearance).not.toHaveBeenCalled();
  });
});
