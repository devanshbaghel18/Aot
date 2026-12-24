import { WebSocketServer } from 'ws';
import http from 'node:http';

const PORT = Number(process.env.PORT || process.env.MP_PORT || 8787);
const HOST = process.env.PORT ? '0.0.0.0' : '127.0.0.1';
const MAX_PLAYERS = 5;
const MAX_MSG_BYTES = 16 * 1024;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** @type {Map<string, { code: string, hostId: string, mode: string, inMatch: boolean, members: Map<string, any>, lastTitans: any[] | null, wave: number }>} */
const rooms = new Map();
let nextClientSeq = 1;

function makeCode() {
  for (let tries = 0; tries < 40; tries++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `W${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

function safeSend(ws, obj) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(obj));
  }
}

function sanitizeName(name) {
  const cleaned = String(name || 'Scout').replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 14);
  return cleaned || 'Scout';
}

function broadcastRoom(room, obj, excludeId = null) {
  const raw = JSON.stringify(obj);
  for (const [id, m] of room.members) {
    if (id !== excludeId && m.ws.readyState === 1) {
      m.ws.send(raw);
    }
  }
}

function serializeRoster(room) {
  return {
    type: 'roster',
    code: room.code,
    hostId: room.hostId,
    mode: room.mode,
    inMatch: room.inMatch,
    wave: room.wave,
    members: Array.from(room.members.values()).map((m) => ({
      id: m.id,
      name: m.name,
      loadout: m.loadout,
      slot: m.slot,
      ready: m.ready,
      hp: m.hp,
      maxHp: m.maxHp,
      kills: m.kills,
      downed: m.downed,
      muted: m.muted,
    })),
  };
}

function pickFreeSlot(room) {
  const used = new Set(Array.from(room.members.values()).map((m) => m.slot));
  for (let s = 0; s < MAX_PLAYERS; s++) {
    if (!used.has(s)) return s;
  }
  return -1;
}

function removeFromRoom(client) {
  const code = client.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  client.roomCode = null;
  if (!room) return;

  room.members.delete(client.id);
  if (room.members.size === 0) {
    rooms.delete(code);
    return;
  }

  // Promote lowest slot to Host if previous Host left
  if (room.hostId === client.id) {
    const next = Array.from(room.members.values()).sort((a, b) => a.slot - b.slot)[0];
    room.hostId = next.id;
  }

  broadcastRoom(room, { type: 'peer_left', id: client.id });
  broadcastRoom(room, serializeRoster(room));
}

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, maxPlayers: MAX_PLAYERS }));
    return;
  }
  res.writeHead(404);
  res.end();
});

const wss = new WebSocketServer({ server, maxPayload: MAX_MSG_BYTES });

wss.on('connection', (ws) => {
  const client = {
    id: `s${nextClientSeq++}`,
    ws,
    roomCode: null,
    isAlive: true,
  };

  ws.on('pong', () => {
    client.isAlive = true;
  });

  safeSend(ws, { type: 'welcome', id: client.id, maxPlayers: MAX_PLAYERS });

  ws.on('message', (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'ping') {
      safeSend(ws, { type: 'pong', ts: msg.ts });
      return;
    }

    if (msg.type === 'create_room') {
      removeFromRoom(client);
      const code = makeCode();
      const mode = ['hunt', 'colossal', 'freeroam', 'campaign'].includes(msg.mode) ? msg.mode : 'hunt';
      const room = {
        code,
        hostId: client.id,
        mode,
        inMatch: false,
        wave: 1,
        members: new Map(),
        lastTitans: null,
      };
      room.members.set(client.id, {
        id: client.id,
        ws,
        name: sanitizeName(msg.name),
        loadout: ['scout', 'captain', 'spear'].includes(msg.loadout) ? msg.loadout : 'scout',
        slot: 0,
        ready: true,
        hp: 100,
        maxHp: 100,
        kills: 0,
        downed: false,
        muted: true,
      });
      rooms.set(code, room);
      client.roomCode = code;
      safeSend(ws, serializeRoster(room));
      return;
    }

    if (msg.type === 'join_room') {
      const code = String(msg.code || '').toUpperCase().trim().slice(0, 6);
      const room = rooms.get(code);
      if (!room) {
        safeSend(ws, { type: 'error', message: `Room ${code || '?'} not found` });
        return;
      }
      if (room.members.size >= MAX_PLAYERS) {
        safeSend(ws, { type: 'error', message: `Room ${code} is full (${MAX_PLAYERS}/${MAX_PLAYERS})` });
        return;
      }
      removeFromRoom(client);
      const slot = pickFreeSlot(room);
      room.members.set(client.id, {
        id: client.id,
        ws,
        name: sanitizeName(msg.name),
        loadout: ['scout', 'captain', 'spear'].includes(msg.loadout) ? msg.loadout : 'scout',
        slot,
        ready: true,
        hp: 100,
        maxHp: 100,
        kills: 0,
        downed: false,
        muted: true,
      });
      client.roomCode = code;
      safeSend(ws, serializeRoster(room));
      broadcastRoom(room, serializeRoster(room), client.id);
      if (room.inMatch) {
        safeSend(ws, { type: 'match_start', mode: room.mode, wave: room.wave });
        if (room.lastTitans) {
          safeSend(ws, { type: 'titans', wave: room.wave, list: room.lastTitans });
        }
      }
      return;
    }

    if (msg.type === 'leave_room') {
      removeFromRoom(client);
      safeSend(ws, { type: 'left' });
      return;
    }

    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room) return;
    const selfMember = room.members.get(client.id);
    if (!selfMember) return;

    switch (msg.type) {
      case 'update_meta': {
        if (msg.name !== undefined) selfMember.name = sanitizeName(msg.name);
        if (['scout', 'captain', 'spear'].includes(msg.loadout)) selfMember.loadout = msg.loadout;
        if (typeof msg.muted === 'boolean') selfMember.muted = msg.muted;
        if (typeof msg.downed === 'boolean') selfMember.downed = msg.downed;
        if (typeof msg.hp === 'number') selfMember.hp = Math.max(0, Math.round(msg.hp));
        if (typeof msg.maxHp === 'number') selfMember.maxHp = Math.max(1, Math.round(msg.maxHp));
        if (typeof msg.kills === 'number') selfMember.kills = Math.max(0, Math.round(msg.kills));
        broadcastRoom(room, serializeRoster(room));
        break;
      }
      case 'set_mode': {
        if (room.hostId !== client.id) return;
        if (['hunt', 'colossal', 'freeroam', 'campaign'].includes(msg.mode)) {
          room.mode = msg.mode;
          broadcastRoom(room, serializeRoster(room));
        }
        break;
      }
      case 'start_match': {
        if (room.hostId !== client.id) return;
        room.inMatch = true;
        room.wave = 1;
        for (const m of room.members.values()) {
          m.kills = 0;
          m.downed = false;
        }
        broadcastRoom(room, serializeRoster(room));
        broadcastRoom(room, { type: 'match_start', mode: room.mode, wave: 1 });
        break;
      }
      case 'state': {
        // High-frequency Scout transform & hook relay (unmodified, exclude sender)
        if (msg.s && typeof msg.s === 'object') {
          selfMember.hp = typeof msg.s.hp === 'number' ? Math.max(0, Math.round(msg.s.hp)) : selfMember.hp;
          selfMember.downed = Boolean(msg.s.dn);
          broadcastRoom(room, { type: 'state', id: client.id, s: msg.s }, client.id);
        }
        break;
      }
      case 'titans': {
        if (room.hostId !== client.id || !Array.isArray(msg.list)) return;
        room.wave = Number(msg.wave) || room.wave;
        room.lastTitans = msg.list;
        broadcastRoom(room, { type: 'titans', wave: room.wave, list: msg.list }, client.id);
        break;
      }
      case 'horses': {
        if (!Array.isArray(msg.list)) return;
        broadcastRoom(room, { type: 'horses', id: client.id, list: msg.list }, client.id);
        break;
      }
      case 'combat': {
        broadcastRoom(room, { type: 'combat', from: client.id, ev: msg.ev }, client.id);
        break;
      }
      case 'voice_offer':
      case 'voice_answer':
      case 'voice_ice': {
        // Directed WebRTC audio signaling strictly to target peer inside the same room
        const target = room.members.get(String(msg.to || ''));
        if (target && target.ws.readyState === 1) {
          safeSend(target.ws, {
            type: msg.type,
            from: client.id,
            sdp: msg.sdp,
            candidate: msg.candidate,
          });
        }
        break;
      }
    }
  });

  ws.on('close', () => removeFromRoom(client));
  ws.on('error', () => removeFromRoom(client));
});

const interval = setInterval(() => {
  for (const ws of wss.clients) {
    ws.ping();
  }
}, 20000);

wss.on('close', () => clearInterval(interval));

server.listen(PORT, HOST, () => {
  console.log(`[AOT Relay] Listening on ws://${HOST}:${PORT} (max ${MAX_PLAYERS} players/room)`);
});
