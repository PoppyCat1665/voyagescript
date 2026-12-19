import { DurableObject } from 'cloudflare:workers';

interface Env {
  ROOMS: DurableObjectNamespace<VoyageRoom>;
}

interface SocketAttachment {
  peerId: string;
  role: 'host' | 'peer';
}

interface ClientWireMessage {
  kind: 'intent' | 'bcast';
  payload: unknown;
  targetPeerId?: string;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function sanitizePeerId(raw: string | null): string {
  const cleaned = (raw ?? '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
  if (cleaned) return cleaned;
  return `p_${crypto.randomUUID().slice(0, 12)}`;
}

export class VoyageRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Reply to lightweight keepalive pings without waking the Durable Object from hibernation.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const peerId = sanitizePeerId(url.searchParams.get('peerId'));
    const role: 'host' | 'peer' = url.searchParams.get('role') === 'host' ? 'host' : 'peer';

    const existingSockets = this.ctx.getWebSockets();
    const existingPeers: string[] = [];
    for (const sock of existingSockets) {
      const att = sock.deserializeAttachment() as SocketAttachment | null;
      if (!att) continue;
      if (att.peerId === peerId) {
        try {
          sock.serializeAttachment(null);
          sock.close(1000, 'Replaced by new connection');
        } catch {
          // ignore
        }
      } else {
        existingPeers.push(att.peerId);
      }
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ peerId, role } satisfies SocketAttachment);

    server.send(
      JSON.stringify({
        type: 'welcome',
        peerId,
        peers: existingPeers,
      }),
    );

    const joinFrame = JSON.stringify({
      type: 'peer-join',
      peerId,
    });
    for (const sock of this.ctx.getWebSockets()) {
      const att = sock.deserializeAttachment() as SocketAttachment | null;
      if (!att || att.peerId === peerId) continue;
      try {
        sock.send(joinFrame);
      } catch {
        // ignore stale socket
      }
    }

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, rawMessage: string | ArrayBuffer): Promise<void> {
    if (typeof rawMessage !== 'string') return;
    if (rawMessage === 'ping') {
      ws.send('pong');
      return;
    }

    const sender = ws.deserializeAttachment() as SocketAttachment | null;
    if (!sender) return;

    let parsed: ClientWireMessage;
    try {
      parsed = JSON.parse(rawMessage) as ClientWireMessage;
    } catch {
      return;
    }

    if ((parsed.kind !== 'intent' && parsed.kind !== 'bcast') || parsed.payload === undefined) {
      return;
    }

    const envelope = JSON.stringify({
      type: 'msg',
      kind: parsed.kind,
      payload: parsed.payload,
      fromPeerId: sender.peerId,
    });

    for (const sock of this.ctx.getWebSockets()) {
      const att = sock.deserializeAttachment() as SocketAttachment | null;
      if (!att || att.peerId === sender.peerId) continue;
      if (parsed.targetPeerId && att.peerId !== parsed.targetPeerId) continue;
      try {
        sock.send(envelope);
      } catch {
        // ignore stale socket
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    this.notifyPeerLeave(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    this.notifyPeerLeave(ws);
  }

  private notifyPeerLeave(ws: WebSocket): void {
    const sender = ws.deserializeAttachment() as SocketAttachment | null;
    if (!sender) return;
    const sockets = this.ctx.getWebSockets();
    for (const sock of sockets) {
      if (sock === ws) continue;
      const att = sock.deserializeAttachment() as SocketAttachment | null;
      if (att && att.peerId === sender.peerId) {
        return;
      }
    }
    const leaveFrame = JSON.stringify({
      type: 'peer-leave',
      peerId: sender.peerId,
    });
    for (const sock of sockets) {
      if (sock === ws) continue;
      try {
        sock.send(leaveFrame);
      } catch {
        // ignore stale socket
      }
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (path === '/' || path === '/health') {
      return new Response(
        JSON.stringify({
          ok: true,
          service: 'voyagescript-relay',
          protocol: 'ws-room-v1',
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            ...CORS_HEADERS,
          },
        },
      );
    }

    const roomMatch = /^\/room\/([A-Za-z0-9_-]{3,32})$/.exec(path);
    if (!roomMatch) {
      return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
      });
    }

    const roomCode = roomMatch[1].toUpperCase();
    const id = env.ROOMS.idFromName(roomCode);
    const stub = env.ROOMS.get(id);
    return stub.fetch(request);
  },
};
