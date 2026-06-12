import { eulerToQuaternion } from '../src/orientation.ts';

const WS_URL = process.env.WS_URL ?? 'ws://localhost:3000';
const LOBBY = 'verify-' + Math.random().toString(36).slice(2, 8);
const LOADOUT = ['Water Beam', 'Air Slash', 'Toxic Dart', 'Ice Shard'];
const GESTURE_SAMPLES = 140;
const GESTURE_SCALE_DEG = 45;
const NOISE_DEG = 0.4;
const MATCH_TIMEOUT_MS = 180000;

function log(who, text) {
  console.log(`[${who}] ${text}`);
}

function patternToEulerStream(pattern) {
  const path = [];
  for (let i = 0; i < GESTURE_SAMPLES; i++) {
    const t = (i / (GESTURE_SAMPLES - 1)) * (pattern.length - 1);
    const lo = Math.floor(t);
    const hi = Math.min(pattern.length - 1, lo + 1);
    const frac = t - lo;
    path.push({
      x: pattern[lo].x + (pattern[hi].x - pattern[lo].x) * frac,
      y: pattern[lo].y + (pattern[hi].y - pattern[lo].y) * frac,
    });
  }
  const alpha0 = 180;
  const beta0 = 20;
  return path.map((p) => {
    const noise = () => (Math.random() - 0.5) * 2 * NOISE_DEG;
    const alpha = (alpha0 - p.x * GESTURE_SCALE_DEG + noise() + 360) % 360;
    const beta = beta0 + p.y * GESTURE_SCALE_DEG + noise();
    const gamma = noise();
    return eulerToQuaternion(alpha, beta, gamma);
  });
}

function serverParse(samples) {
  const points = [];
  let startYaw = NaN;
  let startPitch = NaN;
  let yawOffset = 0;
  let lastRawYaw = NaN;
  for (const { x, y, z, scalar: w } of samples) {
    const r01 = 2 * (x * y - w * z);
    const r11 = 1 - 2 * (x * x + z * z);
    const r21 = 2 * (y * z + w * x);
    const rawYaw = Math.atan2(r01, r11);
    const rawPitch = Math.asin(Math.max(-1, Math.min(1, -r21)));
    if (!Number.isNaN(lastRawYaw)) {
      const delta = rawYaw - lastRawYaw;
      if (delta < -Math.PI) yawOffset += 2 * Math.PI;
      else if (delta > Math.PI) yawOffset -= 2 * Math.PI;
    }
    lastRawYaw = rawYaw;
    const continuousYaw = rawYaw + yawOffset;
    if (Number.isNaN(startYaw)) {
      startYaw = continuousYaw;
      startPitch = rawPitch;
    }
    points.push({ x: continuousYaw - startYaw, y: -(rawPitch - startPitch) });
  }
  return points;
}

function normalizeShape(points) {
  if (points.length === 0) return points;
  const minX = Math.min(...points.map((p) => p.x));
  const maxX = Math.max(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y));
  const maxY = Math.max(...points.map((p) => p.y));
  const scale = Math.max(maxX - minX, maxY - minY) || 1;
  const anchor = points[0];
  return points.map((p) => ({ x: (p.x - anchor.x) / scale, y: (p.y - anchor.y) / scale }));
}

function mathSelfCheck() {
  const square = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
    { x: 0, y: 0 },
  ];
  const parsed = serverParse(patternToEulerStream(square));
  const normalized = normalizeShape(parsed);
  const normalizedTarget = normalizeShape(square);
  let worst = 0;
  for (const target of normalizedTarget) {
    const nearest = Math.min(
      ...normalized.map((p) => Math.hypot(p.x - target.x, p.y - target.y)),
    );
    worst = Math.max(worst, nearest);
  }
  if (worst > 0.08) {
    throw new Error(`math self-check failed, worst corner distance ${worst.toFixed(3)}`);
  }
  console.log(
    `[selfcheck] euler->quaternion->server-parse reproduces the drawn shape (max deviation ${worst.toFixed(4)})`,
  );
}

class Client {
  constructor(name) {
    this.name = name;
    this.ws = new WebSocket(WS_URL);
    this.playerId = null;
    this.pattern = null;
    this.patternName = null;
    this.mana = 0;
    this.waiters = new Map();
    this.accuracies = [];
    this.ws.addEventListener('message', (event) => this.onMessage(String(event.data)));
  }

  onMessage(raw) {
    const message = JSON.parse(raw);
    switch (message.type) {
      case 'WELCOME':
        this.playerId = message.myPlayerId;
        log(this.name, `welcome, id=${this.playerId}`);
        break;
      case 'ROUND_START':
        this.pattern = message.initialPattern;
        this.patternName = message.initialPatternName;
        log(this.name, `round start, pattern=${this.patternName}`);
        break;
      case 'SHAPE_DRAWN':
        this.pattern = message.points;
        this.patternName = message.shapeName;
        break;
      case 'GAME_STATE_UPDATE': {
        const me = message.gameState.players[this.playerId];
        if (me) this.mana = me.mana;
        break;
      }
      case 'MOVE_RESULT':
        if (message.playerId === this.playerId) {
          this.accuracies.push(message.result.accuracy);
          log(
            this.name,
            `MOVE_RESULT ${message.spellId}: status=${message.status} accuracy=${(message.result.accuracy * 100).toFixed(0)}%`,
          );
        }
        break;
    }
    const waiter = this.waiters.get(message.type);
    if (waiter) {
      this.waiters.delete(message.type);
      waiter(message);
    }
  }

  waitFor(type, timeoutMs = 30000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters.delete(type);
        reject(new Error(`${this.name}: timeout waiting for ${type}`));
      }, timeoutMs);
      this.waiters.set(type, (message) => {
        clearTimeout(timer);
        resolve(message);
      });
    });
  }

  async open() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', () => reject(new Error('cannot connect ' + WS_URL)), {
        once: true,
      });
    });
  }

  send(message) {
    this.ws.send(JSON.stringify(message));
  }

  cast(spellIndex) {
    if (!this.pattern) throw new Error(this.name + ': no pattern to draw');
    const move = patternToEulerStream(this.pattern);
    this.send({ type: 'PLAYER_MOVE', move, spellIndex });
  }
}

async function main() {
  mathSelfCheck();

  const a = new Client('A');
  const b = new Client('B');
  await Promise.all([a.open(), b.open()]);
  const welcomeDeadline = Date.now() + 10000;
  while (!a.playerId || !b.playerId) {
    if (Date.now() > welcomeDeadline) throw new Error('timeout waiting for WELCOME');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  a.send({ type: 'CREATE_LOBBY', lobbyName: LOBBY });
  await a.waitFor('LOBBY_JOINED');
  log('A', `created lobby ${LOBBY}`);
  b.send({ type: 'JOIN_LOBBY', lobbyName: LOBBY });
  await b.waitFor('LOBBY_JOINED');
  log('B', 'joined lobby');

  a.send({ type: 'GET_SPELLS_LIST' });
  const spells = await a.waitFor('AVAILABLE_SPELLS');
  const names = spells.spells.map((s) => s.name);
  for (const wanted of LOADOUT) {
    if (!names.includes(wanted)) throw new Error('spell missing from registry: ' + wanted);
  }
  log('A', `spell list ok (${names.length} spells)`);

  a.send({ type: 'TOGGLE_READY', selectedSpells: LOADOUT });
  b.send({ type: 'TOGGLE_READY', selectedSpells: LOADOUT });

  const gameStart = a.waitFor('GAME_START', 20000);
  await gameStart;
  log('A', 'GAME_START received');
  await a.waitFor('ROUND_START', 20000);
  if (!b.pattern) await b.waitFor('ROUND_START', 20000);

  let gameOver = null;
  a.waitFor('GAME_OVER', MATCH_TIMEOUT_MS).then((message) => {
    gameOver = message;
  });

  b.cast(0);

  const deadline = Date.now() + MATCH_TIMEOUT_MS;
  while (!gameOver && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1400));
    if (gameOver) break;
    if (a.pattern && a.mana >= 5) a.cast(0);
  }

  if (!gameOver) throw new Error('match did not finish within timeout');

  const winner = gameOver.winnerId === a.playerId ? 'A' : 'B';
  log('A', `GAME_OVER, winner=${winner} reason=${gameOver.reason}`);

  const allAccuracies = [...a.accuracies, ...b.accuracies];
  const best = Math.max(...allAccuracies);
  const nonZero = allAccuracies.filter((value) => value > 0).length;
  console.log(
    `[result] casts=${allAccuracies.length}, non-zero accuracies=${nonZero}, best=${(best * 100).toFixed(0)}%`,
  );
  if (best < 0.5) throw new Error('accuracy suspiciously low, conversion likely wrong');
  if (winner !== 'A') throw new Error('unexpected winner');

  console.log('[result] FULL FLOW OK: join -> spells -> ready -> countdown -> moves -> game over');
  a.ws.close();
  b.ws.close();
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('[result] FAILED: ' + error.message);
    process.exit(1);
  });
