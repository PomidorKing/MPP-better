const WS_URL = process.env.WS_URL ?? 'ws://localhost:3000';
const LOBBY = process.env.LOBBY ?? 'webtest';
const MODE = process.env.MODE ?? 'join';
const LOADOUT = ['Water Beam', 'Air Slash', 'Toxic Dart', 'Ice Shard'];

const ws = new WebSocket(WS_URL);

ws.addEventListener('open', () => {
  console.log('[opponent] connected to ' + WS_URL);
  ws.send(
    JSON.stringify({
      type: MODE === 'create' ? 'CREATE_LOBBY' : 'JOIN_LOBBY',
      lobbyName: LOBBY,
    }),
  );
});

ws.addEventListener('message', (event) => {
  const message = JSON.parse(String(event.data));
  switch (message.type) {
    case 'LOBBY_JOINED':
      console.log('[opponent] in lobby ' + message.lobbyName + ', toggling ready');
      ws.send(JSON.stringify({ type: 'TOGGLE_READY', selectedSpells: LOADOUT }));
      break;
    case 'ERROR':
      console.log('[opponent] error: ' + message.description);
      break;
    case 'GAME_OVER':
      console.log('[opponent] game over, winner=' + message.winnerId);
      ws.close();
      process.exit(0);
  }
});

setTimeout(() => process.exit(0), 600000);
