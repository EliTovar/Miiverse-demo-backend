import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { MovementControlsService } from './movement-controls.service';

describe('MovementControlsService', () => {
  let query: jest.Mock;
  let service: MovementControlsService;
  beforeEach(() => {
    query = jest.fn();
    service = new MovementControlsService({ query } as unknown as DatabaseService);
  });

  it('resuelve el permiso individual antes de la regla global y desactiva por defecto', async () => {
    query.mockResolvedValue([{ keyboardEnabled: false }]);
    await expect(service.getForUser(9)).resolves.toEqual({ keyboardEnabled: false });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('COALESCE(u.keyboard_controls, (SELECT keyboard_enabled'), [9]);
    query.mockResolvedValue([{ keyboardEnabled: true }]);
    await expect(service.getForUser(9)).resolves.toEqual({ keyboardEnabled: true });
  });

  it('guarda la regla global y notifica solo después de persistirla', async () => {
    const notify = jest.fn();
    service.changes$.subscribe(notify);
    query.mockResolvedValue([{ globalEnabled: true }]);
    await expect(service.setGlobal(true)).resolves.toEqual({ globalEnabled: true });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('ON CONFLICT'), [true]);
    expect(notify).toHaveBeenCalledTimes(1);
    await expect(service.setGlobal('true')).rejects.toBeInstanceOf(BadRequestException);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it.each([true, false, null])('guarda la excepción %s por cuenta', async override => {
    query.mockResolvedValue([{ id: 5, keyboard_controls: override }]);
    await expect(service.setUser(5, override)).resolves.toEqual({ id: 5, keyboard_controls: override });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('UPDATE users'), [5, override]);
  });

  it('rechaza valores inválidos y cuentas inexistentes', async () => {
    await expect(service.setUser(5, 'false')).rejects.toBeInstanceOf(BadRequestException);
    expect(query).not.toHaveBeenCalled();
    query.mockResolvedValue([]);
    await expect(service.setUser(5, true)).rejects.toBeInstanceOf(NotFoundException);
  });
});
