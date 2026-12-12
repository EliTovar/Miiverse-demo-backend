/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable prettier/prettier */

import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { OnModuleDestroy } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { AIService } from '../ai/ai.service';
import { UsersService } from '../users/users.service';
import { MovementControlsService } from '../users/movement-controls.service';
import { isPlayableMii, PlayableMii } from '../users/account-mii';
import type { MiiAppearance } from '../users/mii-appearance';
import { checkOrigin } from '../common/cors';
import { chooseSpawnPosition } from './spawn-position';

interface Player {
  id: string;        // socket.id
  userId: number;    // id del usuario (DB)
  username: string;  // username real
  position?: any;
  rotation?: any;
  animation?: string;
  ray?: any;
  avatar?: PlayableMii;
  hasAccountMii?: boolean;
  /** Mii del editor por piezas; se usa si no hay `avatar` (Mii Creator). */
  appearance?: MiiAppearance;
}

@WebSocketGateway({
  cors: { origin: checkOrigin },
})
export class MultiplayerGateway //Aqui comienza ------------------
  implements OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy
{
  @WebSocketServer()
  server: Server;

  private players = new Map<string, Player>();
  private lastSaveTimes = new Map<string, number>();
  private readonly miiSubscription;
  private readonly movementSubscription;

  constructor(
    private readonly jwtService: JwtService,
    private readonly aiService: AIService,
    private readonly usersService: UsersService,
    private readonly movementControls: MovementControlsService,
  ) {
    this.movementSubscription = this.movementControls.changes$.subscribe(() => {
      this.server?.emit('movement-controls-changed');
    });
    this.miiSubscription = this.usersService.miiChanges$.subscribe(({ userId, avatar, appearance }) => {
      for (const player of this.players.values()) {
        if (player.userId !== userId) continue;
        const before = JSON.stringify([player.avatar, player.appearance]);
        if (avatar) {
          player.hasAccountMii = true;
          player.avatar = avatar;
        }
        if (appearance) player.appearance = appearance;
        if (JSON.stringify([player.avatar, player.appearance]) === before) continue;
        this.server.emit('player-avatar-changed', this.toNetworkPlayer(player));
      }
    });
  }

  onModuleDestroy() {
    this.miiSubscription.unsubscribe();
    this.movementSubscription.unsubscribe();
  }

  async handleConnection(client: Socket) {
  try {
    const token =
      client.handshake.auth?.token ||
      client.handshake.headers.authorization?.split(' ')[1];

    if (!token) {
      client.data.role = 'spectator';

      client.emit(
        'current-players',
        Array.from(this.players.values()).map(p => this.toNetworkPlayer(p)),
      );
      return;
    }

      try {
        const payload = this.jwtService.verify(token);
        await this.initializePlayer(client, payload);
      } catch (e) {
        console.error('❌ Error de verificación JWT:', e.message);
        client.disconnect();
      }
    } catch (e) {
      console.error('❌ Error general en handleConnection:', e.message);
      client.disconnect();
    }
  }

  private async initializePlayer(client: Socket, payload: any) {
    const existing = this.players.get(client.id);
    if (existing?.userId === payload.sub) {
      client.emit('current-players', Array.from(this.players.values()).map(p => this.toNetworkPlayer(p)));
      return;
    }
    const version = (client.data.authVersion ?? 0) + 1;
    client.data.authVersion = version;
    // 💾 Cargar persistencia desde DB
    const dbUser = await this.usersService.findById(payload.sub);
    if (!client.connected || client.data.authVersion !== version) return;
    if (!dbUser) throw new Error('Usuario no encontrado.');

    const player: Player = {
      id: client.id,
      userId: payload.sub,
      username: dbUser.username,
      position: chooseSpawnPosition(
        { x: dbUser.pos_x, y: dbUser.pos_y, z: dbUser.pos_z },
        [...this.players.values()].filter(p => p.id !== client.id && p.position).map(p => p.position),
      ),
      rotation: { y: Number.isFinite(dbUser.rot_y) ? dbUser.rot_y : 0 },
      animation: 'idle',
      avatar: dbUser?.avatar ?? undefined,
      hasAccountMii: Boolean(dbUser?.avatar),
      appearance: dbUser?.appearance ?? undefined,
    };

    this.players.set(client.id, player);
    client.data.role = 'player';

    client.emit(
      'current-players',
      Array.from(this.players.values()).map((p) => this.toNetworkPlayer(p)),
    );

    client.broadcast.emit('player-joined', this.toNetworkPlayer(player));
  }

  @SubscribeMessage('authenticate')
  async handleAuthenticate(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { token: string },
  ) {
    try {
      const payload = this.jwtService.verify(data.token);
      await this.initializePlayer(client, payload);
    } catch (e) {
      console.error('❌ Error de autenticación dinámica:', e.message);
    }
  }


  async handleDisconnect(client: Socket) {
    client.data.authVersion = (client.data.authVersion ?? 0) + 1;
    const player = this.players.get(client.id);

    if (player) {
      console.log('🚫 Cliente desconectado:', player.username);

      // 💾 Guardado final al desconectar (AWAITED para evitar race conditions)
      this.players.delete(client.id);
      this.lastSaveTimes.delete(client.id);
      this.server.emit('player-left', client.id);
      if (player.position) {
        await this.usersService
          .updatePosition(player.userId, player.position, player.rotation)
          .catch((err) => console.error('Error en guardado final:', err));
      }

    }
  }

  //Reenvíe los jugadores cuando el cliente esté listo.
  @SubscribeMessage('request-current-players')
handleRequestPlayers(@ConnectedSocket() client: Socket) {
  client.emit(
    'current-players',
    Array.from(this.players.values()).map(p => this.toNetworkPlayer(p)),
  );
}


  @SubscribeMessage('set-player-avatar')
  handleAvatar(@ConnectedSocket() client: Socket, @MessageBody() value: unknown) {
    const player = this.players.get(client.id);
    if (client.data.role !== 'player' || !player || player.hasAccountMii || (value !== null && !isPlayableMii(value))) return;

    const now = Date.now();
    if (now - (client.data.lastAvatarChange ?? 0) < 1000) return;
    const avatar = value === null ? undefined : { studio: value.studio, parts: value.parts };
    if (JSON.stringify(player.avatar) === JSON.stringify(avatar)) return;
    client.data.lastAvatarChange = now;
    player.avatar = avatar;

    client.broadcast.emit('player-avatar-changed', this.toNetworkPlayer(player));
  }

  /** Resuelve el jugador por socket en el servidor; no expone el id de cuenta. */
  @SubscribeMessage('get-player-context')
  async handlePlayerContext(@MessageBody() value: unknown) {
    const id = (value as { id?: unknown } | null)?.id;
    if (typeof id !== 'string' || id.length > 128) return { error: 'Jugador no válido.' };
    const player = this.players.get(id);
    if (!player) return { error: 'El jugador ya no está conectado.' };
    try {
      return await this.usersService.getLatestDrawingCategory(player.userId);
    } catch {
      return { error: 'No se pudo obtener la categoría.' };
    }
  }

  /** Lo que los demás clientes reciben de un jugador (sin userId ni datos internos). */
  private toNetworkPlayer(player: Player) {
    return {
      id: player.id,
      username: player.username,
      position: player.position,
      rotation: player.rotation,
      animation: player.animation ?? 'idle',
      avatar: player.avatar,
      appearance: player.appearance,
    };
  }

    @SubscribeMessage('update-position')
  handleUpdatePosition(
    @MessageBody() data: any,
    @ConnectedSocket() client: Socket,
  ) {
    if (client.data.role !== 'player') return;

    const player = this.players.get(client.id);
    if (!player) return;
    if (![data?.position?.x, data?.position?.y, data?.position?.z, data?.rotation?.y].every(Number.isFinite)) return;

    player.position = data.position;
    player.rotation = data.rotation;
    player.animation = data.animation;
    player.ray = data.ray;

    const payload = {
      id: client.id,
      position: data.position,
      rotation: data.rotation,
      animation: data.animation,
      ray: data.ray,
      username: player.username,
    };

    // Igual que antes: enviar a todos
    client.broadcast.emit('player-moved', payload);

    // 🕒 Throttled Save (cada 2 segundos) para no saturar la DB a 30Hz
    const now = Date.now();
    const lastSave = this.lastSaveTimes.get(client.id) || 0;
    if (now - lastSave > 2000) {
      this.lastSaveTimes.set(client.id, now);
      this.usersService.updatePosition(player.userId, player.position, player.rotation)
        .catch(err => console.error('Error guardando posición:', err));
    }
  }



  @SubscribeMessage('show-post-bubble')
  handleShowPostBubble(
    @MessageBody() data: { drawing_url: string },
    @ConnectedSocket() client: Socket,
  ) {
    if (client.data.role !== 'player') return;
    
    // Retransmitir a todos los demás jugadores
    client.broadcast.emit('player-posted', {
      id: client.id,
      drawing_url: data.drawing_url,
    });
  }

    @SubscribeMessage('chat-message')
  handleChat(
    @MessageBody() data: { message: string },
    @ConnectedSocket() client: Socket,
  ) {
    const player = this.players.get(client.id);
    if (!player) return;

    console.log(`💬 Chat de ${player.username}:`, data.message);

    this.server.emit('chat-message', {
      id: client.id,
      username: player.username,
      message: data.message,
    });
  }

  @SubscribeMessage('logout')
  async handleLogout(@ConnectedSocket() client: Socket) {
    client.data.authVersion = (client.data.authVersion ?? 0) + 1;
    client.data.role = 'spectator';
    const player = this.players.get(client.id);

    if (player) {
      console.log('👋 Logout voluntario:', client.id);

      // 💾 Guardado final al cerrar sesión (AWAITED)
      this.players.delete(client.id);
      this.lastSaveTimes.delete(client.id);
      this.server.emit('player-left', client.id);
      if (player.position) {
        await this.usersService
          .updatePosition(player.userId, player.position, player.rotation)
          .catch((err) =>
            console.error('Error guardando posición en logout:', err),
          );
      }

    }

    // 👇 SOLO CAMBIAMOS ROL, NO CERRAMOS SOCKET
    client.data.role = 'spectator';
  }

  @SubscribeMessage('ai-message')
  async handleAIMessage(
    @MessageBody() data: { message: string },
    @ConnectedSocket() client: Socket,
  ) {
    // Solo usuarios con sesión: evita que cualquiera gaste la cuota de Gemini.
    if (client.data.role !== 'player') {
      client.emit('ai-response', { text: '⚠️ Debes iniciar sesión para usar la IA.', isError: true });
      return;
    }

    const player = this.players.get(client.id);
    const username = player?.username || 'Invitado';

    console.log(`[IA] 📥 Petición de ${username}: "${data.message}"`);

    try {
      const onlinePlayers = Array.from(this.players.values())
        .map(p => p.username)
        .join(', ');
      
      const context = `Jugadores conectados actualmente: ${onlinePlayers || 'Ninguno'}.`;

      console.log(`[IA] 🚀 Consultando Gemini...`);
      const response = await this.aiService.ask(data.message, context);
      console.log(`[IA] ✅ Respuesta enviada.`);

      client.emit('ai-response', {
        text: response,
      });

    } catch (err) {
      console.error('❌ [IA] ERROR:', err);
      client.emit('ai-response', {
        text: '⚠️ Error: No pude procesar tu solicitud. Verifica la API KEY o conexión.',
        isError: true
      });
    }
  }
}
