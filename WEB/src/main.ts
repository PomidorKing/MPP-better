import './style.css';
import type {
  AvailableSpellsMessage,
  CountdownMessage,
  GameOverMessage,
  GameStateUpdateMessage,
  LobbyJoinedMessage,
  MoveResultMessage,
  PlayerDTO,
  Point2D,
  RoundOverMessage,
  RoundStartMessage,
  ShapeMessage,
  SpellDTO,
  WelcomeMessage,
  WsErrorMessage,
} from './protocol';
import { WebConstants } from './constants';
import { GameSocket } from './socket';
import { OrientationRecorder, requestSensorPermission } from './orientation';
import { drawPattern } from './pattern';
import { showToast } from './toast';

const socket = new GameSocket();
const recorder = new OrientationRecorder(WebConstants.maxMoveSamples);

let myPlayerId = '';
let connected = false;
let sensorChecked = false;
let availableSpells: SpellDTO[] = [];
let selectedSpells: string[] = [];
let myReady = false;
let roundActive = false;
let activeSpellIndex = -1;
let matchEnded = false;

function $<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

function showScreen(id: string): void {
  document.querySelectorAll<HTMLElement>('.screen').forEach((screen) => {
    screen.classList.toggle('active', screen.id === id);
  });
}

function vibrate(ms: number): void {
  if ('vibrate' in navigator) navigator.vibrate(ms);
}

function updateConnectionStatus(): void {
  const status = $('connection-status');
  status.textContent = connected ? 'API: CONNECTED' : 'API: CONNECTING...';
  status.classList.toggle('status-ok', connected);
  $<HTMLButtonElement>('join-button').disabled = !connected;
  $<HTMLButtonElement>('create-button').disabled = !connected;
}

function setupStartScreen(): void {
  const sensorButton = $<HTMLButtonElement>('sensor-button');
  sensorButton.addEventListener('click', async () => {
    const granted = await requestSensorPermission();
    sensorChecked = true;
    const status = $('sensor-status');
    status.textContent = granted ? 'MOTION SENSOR: READY' : 'MOTION SENSOR: DENIED';
    status.classList.toggle('status-ok', granted);
    status.classList.toggle('status-bad', !granted);
    if (!granted) showToast('Motion sensor denied — check browser settings', 'bad');
    sensorButton.classList.add('hidden');
    $('lobby-form').classList.remove('hidden');
  });

  $<HTMLButtonElement>('join-button').addEventListener('click', () => sendLobby('JOIN_LOBBY'));
  $<HTMLButtonElement>('create-button').addEventListener('click', () => sendLobby('CREATE_LOBBY'));
}

function sendLobby(type: 'JOIN_LOBBY' | 'CREATE_LOBBY'): void {
  const name = $<HTMLInputElement>('lobby-name-input').value.trim();
  if (!name) {
    showToast('Enter a lobby name first', 'bad');
    return;
  }
  if (!sensorChecked) {
    showToast('Tap START first', 'bad');
    return;
  }
  socket.send({ type, lobbyName: name });
}

function renderSpells(): void {
  const grid = $('spells-grid');
  grid.innerHTML = '';
  for (const spell of availableSpells) {
    const card = document.createElement('button');
    card.className = 'spell-card';
    card.type = 'button';

    const name = document.createElement('div');
    name.className = 'spell-card-name';
    name.textContent = spell.name;

    const meta = document.createElement('div');
    meta.className = 'spell-card-meta';
    meta.textContent = spell.type + ' | PWR ' + spell.displayPower + ' | MANA ' + spell.manaCost;

    const description = document.createElement('div');
    description.className = 'spell-card-description';
    description.textContent = spell.description;

    card.append(name, meta, description);
    card.addEventListener('click', () => toggleSpell(spell.name, card));
    grid.appendChild(card);
  }
  syncSpellSelection();
}

function toggleSpell(spellName: string, card: HTMLElement): void {
  if (myReady) return;
  if (selectedSpells.includes(spellName)) {
    selectedSpells = selectedSpells.filter((name) => name !== spellName);
    card.classList.remove('selected');
  } else if (selectedSpells.length < WebConstants.spellLoadoutSize) {
    selectedSpells.push(spellName);
    card.classList.add('selected');
  }
  syncSpellSelection();
}

function syncSpellSelection(): void {
  const cards = document.querySelectorAll<HTMLElement>('.spell-card');
  cards.forEach((card) => {
    const name = card.querySelector('.spell-card-name')?.textContent ?? '';
    card.classList.toggle('selected', selectedSpells.includes(name));
  });
  const readyButton = $<HTMLButtonElement>('ready-button');
  readyButton.disabled = selectedSpells.length !== WebConstants.spellLoadoutSize;
  readyButton.textContent = myReady ? 'UNREADY' : 'READY';
  $('selection-status').textContent =
    'SELECTED ' + selectedSpells.length + '/' + WebConstants.spellLoadoutSize;
}

function setupSpellsScreen(): void {
  $<HTMLButtonElement>('ready-button').addEventListener('click', () => {
    socket.send({ type: 'TOGGLE_READY', selectedSpells });
  });
}

function enterGame(): void {
  matchEnded = false;
  roundActive = false;
  $('gameover-overlay').classList.add('hidden');
  buildSpellButtons();
  updateSpellButtons();
  showScreen('screen-game');
}

function buildSpellButtons(): void {
  const container = $('spell-buttons');
  container.innerHTML = '';
  selectedSpells.forEach((spellName, index) => {
    const button = document.createElement('button');
    button.className = 'cast-button';
    button.type = 'button';
    button.textContent = spellName;
    button.addEventListener('pointerdown', (event) => startCast(event, button, index));
    button.addEventListener('pointerup', (event) => finishCast(event, button, index, true));
    button.addEventListener('pointercancel', (event) => finishCast(event, button, index, false));
    button.addEventListener('contextmenu', (event) => event.preventDefault());
    container.appendChild(button);
  });
}

function startCast(event: PointerEvent, button: HTMLButtonElement, index: number): void {
  if (!roundActive || activeSpellIndex !== -1) return;
  event.preventDefault();
  try {
    button.setPointerCapture(event.pointerId);
  } catch {}
  activeSpellIndex = index;
  button.classList.add('recording');
  recorder.start();
}

function finishCast(
  event: PointerEvent,
  button: HTMLButtonElement,
  index: number,
  send: boolean,
): void {
  if (activeSpellIndex !== index) return;
  event.preventDefault();
  const move = recorder.stop();
  button.classList.remove('recording');
  activeSpellIndex = -1;
  if (send) {
    socket.send({ type: 'PLAYER_MOVE', move, spellIndex: index });
    vibrate(WebConstants.vibrationMs);
  }
}

function cancelRecording(): void {
  if (activeSpellIndex === -1) return;
  recorder.stop();
  document.querySelectorAll('.cast-button.recording').forEach((button) => {
    button.classList.remove('recording');
  });
  activeSpellIndex = -1;
}

function updateSpellButtons(): void {
  document.querySelectorAll<HTMLButtonElement>('.cast-button').forEach((button) => {
    button.disabled = !roundActive || matchEnded;
  });
}

function setPattern(points: Point2D[], name: string): void {
  $('pattern-name').textContent = name;
  drawPattern($<HTMLCanvasElement>('pattern-canvas'), points);
}

function setBar(id: string, value: number, max: number): void {
  const percent = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  $(id).style.width = percent + '%';
}

function handleGameState(message: GameStateUpdateMessage): void {
  const players = message.gameState.players;
  const me: PlayerDTO | undefined = players[myPlayerId];
  const enemy = Object.values(players).find((player) => player.id !== myPlayerId);

  myReady = me?.ready ?? false;
  syncSpellSelection();
  $('players-status').textContent = enemy
    ? 'YOU: ' + readyLabel(myReady) + '  |  OPPONENT: ' + readyLabel(enemy.ready)
    : 'WAITING FOR OPPONENT...';

  if (me) {
    setBar('me-hp-bar', me.hp, me.maxHp);
    setBar('me-mana-bar', me.mana, me.maxMana);
    $('me-hp-text').textContent = Math.ceil(me.hp) + ' HP';
    $('me-mana-text').textContent = Math.floor(me.mana) + ' MP';
  }
  if (enemy) {
    setBar('enemy-hp-bar', enemy.hp, enemy.maxHp);
    $('enemy-hp-text').textContent = Math.ceil(enemy.hp) + ' HP';
  }
  $('wins-status').textContent = 'WINS ' + (me?.wins ?? 0) + ' : ' + (enemy?.wins ?? 0);

  const onGameScreen = $('screen-game').classList.contains('active');
  if (message.gameState.status === 'LOBBY' && onGameScreen) {
    resetToSpellSelection();
  }
}

function readyLabel(ready: boolean): string {
  return ready ? 'READY' : 'NOT READY';
}

function resetToSpellSelection(): void {
  matchEnded = false;
  roundActive = false;
  myReady = false;
  selectedSpells = [];
  cancelRecording();
  $('gameover-overlay').classList.add('hidden');
  renderSpells();
  showScreen('screen-spells');
}

function handleCountdown(message: CountdownMessage): void {
  const overlay = $('countdown-overlay');
  overlay.textContent = message.count > 0 ? String(message.count) : 'GO!';
  overlay.classList.remove('hidden');
  setTimeout(() => overlay.classList.add('hidden'), WebConstants.countdownFlashMs);
  vibrate(WebConstants.vibrationMs);
  if (message.count === 0) {
    roundActive = true;
    updateSpellButtons();
  }
}

function handleMoveResult(message: MoveResultMessage): void {
  const percent = Math.round(message.result.accuracy * 100);
  if (message.playerId !== myPlayerId) {
    if (message.status === 'SUCCESS') {
      showToast('OPPONENT CAST ' + message.spellId.toUpperCase() + ' (' + percent + '%)');
    }
    return;
  }
  switch (message.status) {
    case 'SUCCESS':
      showToast(
        message.spellId.toUpperCase() + ': ' + percent + '% ' + (message.accuracyRating ?? ''),
        'good',
      );
      vibrate(WebConstants.vibrationMs);
      break;
    case 'FAILED_ACCURACY':
      showToast('MISSED PATTERN: ' + percent + '%', 'bad');
      break;
    case 'FAILED_MANA':
      showToast('NOT ENOUGH MANA', 'bad');
      break;
    case 'FAILED_DEATH':
      showToast('YOU ARE DOWN', 'bad');
      break;
  }
}

function handleRoundOver(message: RoundOverMessage): void {
  roundActive = false;
  cancelRecording();
  updateSpellButtons();
  if (!message.roundWinnerId) {
    showToast('ROUND OVER');
  } else if (message.roundWinnerId === myPlayerId) {
    showToast('ROUND WON!', 'good');
  } else {
    showToast('ROUND LOST', 'bad');
  }
}

function handleGameOver(message: GameOverMessage): void {
  matchEnded = true;
  roundActive = false;
  cancelRecording();
  updateSpellButtons();
  const title = $('gameover-title');
  if (message.reason === 'DRAW') {
    title.textContent = 'DRAW';
  } else {
    title.textContent = message.winnerId === myPlayerId ? 'VICTORY!' : 'DEFEAT';
  }
  $('gameover-overlay').classList.remove('hidden');
  vibrate(WebConstants.gameOverVibrationMs);
}

function setupGameScreen(): void {
  $<HTMLButtonElement>('restart-button').addEventListener('click', () => {
    socket.send({ type: 'RESTART_MATCH' });
  });
}

function setupSocket(): void {
  socket.onOpen = () => {
    connected = true;
    updateConnectionStatus();
  };
  socket.onClose = () => {
    connected = false;
    cancelRecording();
    $('disconnect-overlay').classList.remove('hidden');
  };

  socket.on<WelcomeMessage>('WELCOME', (message) => {
    myPlayerId = message.myPlayerId;
  });
  socket.on<LobbyJoinedMessage>('LOBBY_JOINED', (message) => {
    $('lobby-title').textContent = 'LOBBY: ' + message.lobbyName;
    $('players-status').textContent = 'WAITING FOR OPPONENT...';
    showScreen('screen-spells');
    socket.send({ type: 'GET_SPELLS_LIST' });
  });
  socket.on<WsErrorMessage>('ERROR', (message) => {
    showToast(message.description, 'bad');
  });
  socket.on<AvailableSpellsMessage>('AVAILABLE_SPELLS', (message) => {
    availableSpells = message.spells;
    renderSpells();
  });
  socket.on<GameStateUpdateMessage>('GAME_STATE_UPDATE', handleGameState);
  socket.on('GAME_START', () => enterGame());
  socket.on<CountdownMessage>('COUNTDOWN', handleCountdown);
  socket.on<RoundStartMessage>('ROUND_START', (message) => {
    setPattern(message.initialPattern, message.initialPatternName);
  });
  socket.on<ShapeMessage>('SHAPE_DRAWN', (message) => {
    setPattern(message.points, message.shapeName);
  });
  socket.on<MoveResultMessage>('MOVE_RESULT', handleMoveResult);
  socket.on<RoundOverMessage>('ROUND_OVER', handleRoundOver);
  socket.on<GameOverMessage>('GAME_OVER', handleGameOver);
  socket.on('LOBBY_DESTROYED', () => {
    showToast('LOBBY CLOSED', 'bad');
    location.reload();
  });

  socket.connect();
}

$<HTMLButtonElement>('reload-button').addEventListener('click', () => location.reload());
setupStartScreen();
setupSpellsScreen();
setupGameScreen();
setupSocket();
updateConnectionStatus();
showScreen('screen-start');
