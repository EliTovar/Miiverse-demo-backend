import { of } from 'rxjs';
import { Socket, Server } from 'socket.io';
import { MultiplayerGateway } from './multiplayer.gateway';
import { JwtService } from '@nestjs/jwt';
import { AIService } from '../ai/ai.service';
import { UsersService } from '../users/users.service';
import { MovementControlsService } from '../users/movement-controls.service';

describe('MultiplayerGateway - presencia', () => {
  const account = (id: number) => ({ id, username: 'user' + id, pos_x: 0, pos_y: 0, pos_z: 0, rot_y: 0 });
  function setup() {
    const findById = jest.fn().mockImplementation((id: number) => Promise.resolve(account(id)));
    const updatePosition = jest.fn().mockResolvedValue(undefined);
    const gateway = new MultiplayerGateway(
      { verify: (token: string) => ({ sub: Number(token) }) } as JwtService,
      {} as AIService,
      { findById, updatePosition, miiChanges$: of() } as unknown as UsersService,
      { changes$: of() } as unknown as MovementControlsService,
    );
    const broadcast = jest.fn();
    gateway.server = { emit: broadcast } as unknown as Server;
    function client(id: string, token: string) {
      return {
        id, connected: true, handshake: { auth: { token }, headers: {} },
        data: {}, emit: jest.fn(), broadcast: { emit: jest.fn() }, disconnect: jest.fn(),
      };
    }
    return { gateway, client, findById, updatePosition, broadcast };
  }

  it('registra dos cuentas, entrega la lista y separa los puntos de aparición', async () => {
    const { gateway, client } = setup();
    const a = client('socket-a', '1'), b = client('socket-b', '2');
    await gateway.handleConnection(a as unknown as Socket);
    await gateway.handleConnection(b as unknown as Socket);
    const players = b.emit.mock.calls.find(([event]) => event === 'current-players')![1];
    expect(players.map(p => p.id)).toEqual(['socket-a', 'socket-b']);
    expect(Math.hypot(players[0].position.x - players[1].position.x, players[0].position.z - players[1].position.z)).toBeGreaterThanOrEqual(6);
    expect(b.broadcast.emit).toHaveBeenCalledWith('player-joined', expect.objectContaining({ id: 'socket-b' }));
    gateway.handleRequestPlayers(a as unknown as Socket);
    expect(a.emit).toHaveBeenLastCalledWith('current-players', players);
    gateway.onModuleDestroy();
  });

  it('no registra dos veces el mismo socket autenticado', async () => {
    const { gateway, client, findById } = setup();
    const a = client('socket-a', '1');
    await gateway.handleConnection(a as unknown as Socket);
    await gateway.handleAuthenticate(a as unknown as Socket, { token: '1' });
    expect(findById).toHaveBeenCalledTimes(1);
    expect(a.broadcast.emit).toHaveBeenCalledTimes(1);
    gateway.onModuleDestroy();
  });

  it('elimina al desconectado antes de guardar y persiste x=0', async () => {
    const { gateway, client, broadcast, updatePosition } = setup();
    const a = client('socket-a', '1');
    await gateway.handleConnection(a as unknown as Socket);
    await gateway.handleDisconnect(a as unknown as Socket);
    expect(broadcast).toHaveBeenCalledWith('player-left', 'socket-a');
    expect(updatePosition).toHaveBeenCalledWith(1, { x: 0, y: 0, z: 0 }, { y: 0 });
    gateway.handleRequestPlayers(a as unknown as Socket);
    expect(a.emit).toHaveBeenLastCalledWith('current-players', []);
    gateway.onModuleDestroy();
  });

  it('ignora una autenticación que termina después de desconectarse', async () => {
    const { gateway, client, findById } = setup();
    let resolve!: (value: ReturnType<typeof account>) => void;
    findById.mockReturnValueOnce(new Promise(done => { resolve = done; }));
    const a = client('socket-a', '1');
    const pending = gateway.handleConnection(a as unknown as Socket);
    a.connected = false;
    await gateway.handleDisconnect(a as unknown as Socket);
    resolve(account(1));
    await pending;
    expect(a.broadcast.emit).not.toHaveBeenCalled();
    gateway.onModuleDestroy();
  });
});
