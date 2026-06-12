// Typy protokołu odwzorowane 1:1 z klas biblioteki messenger (Java/Gson).

// com.jtjmpm.MessageType
export type MessageType =
  | 'WELCOME'
  | 'LOBBY_JOINED'
  | 'CREATE_LOBBY'
  | 'JOIN_LOBBY'
  | 'LEAVE_LOBBY'
  | 'DESTROY_LOBBY'
  | 'LOBBY_DESTROYED'
  | 'TOGGLE_READY'
  | 'GAME_START'
  | 'GET_SPELLS_LIST'
  | 'AVAILABLE_SPELLS'
  | 'PLAYER_MOVE'
  | 'MOVE_RESULT'
  | 'SHAPE_DRAWN'
  | 'GAME_STATE_UPDATE'
  | 'COMBAT_EVENT'
  | 'GAME_OVER'
  | 'RESTART_MATCH'
  | 'ROUND_OVER'
  | 'COUNTDOWN'
  | 'ROUND_START'
  | 'ERROR';

// com.jtjmpm.WsErrorName
export type WsErrorName = 'LOBBY_ERROR';

// com.jtjmpm.messages.SpellType
export type SpellType = 'OFFENSE' | 'DEFENCE' | 'SUPPORT';

// com.jtjmpm.messages.CastStatus
export type CastStatus = 'SUCCESS' | 'FAILED_ACCURACY' | 'FAILED_MANA' | 'FAILED_DEATH';

// com.jtjmpm.messages.MatchStatus
export type MatchStatus = 'LOBBY' | 'IN_PROGRESS' | 'BETWEEN_ROUNDS' | 'GAME_OVER';

// com.jtjmpm.messages.CombatEventType
export type CombatEventType = 'HIT' | 'HEAL' | 'BLOCKED' | 'STATUS_APPLIED';

// com.jtjmpm.messages.GameOverReason
export type GameOverReason = 'DRAW' | 'WIN';

// java.awt.geom.Point2D.Double (serializacja Gson: pola x, y)
export interface Point2D {
  x: number;
  y: number;
}

// com.jtjmpm.ControllerRotation
export interface ControllerRotation {
  x: number;
  y: number;
  z: number;
  scalar: number;
}

// com.jtjmpm.PlayerMoveResult
export interface PlayerMoveResult {
  points: Point2D[];
  accuracy: number;
}

// com.jtjmpm.messages.WsMessage
export interface WsMessage {
  type: MessageType;
}

// com.jtjmpm.messages.WelcomeMessage
export interface WelcomeMessage extends WsMessage {
  type: 'WELCOME';
  myPlayerId: string;
}

// com.jtjmpm.messages.LobbyMessage (type: CREATE_LOBBY | JOIN_LOBBY | LEAVE_LOBBY | DESTROY_LOBBY)
export interface LobbyMessage extends WsMessage {
  type: 'CREATE_LOBBY' | 'JOIN_LOBBY' | 'LEAVE_LOBBY' | 'DESTROY_LOBBY';
  lobbyName: string;
}

// com.jtjmpm.messages.LobbyJoinedMessage
export interface LobbyJoinedMessage extends WsMessage {
  type: 'LOBBY_JOINED';
  lobbyName: string;
}

// com.jtjmpm.messages.WsErrorMessage (LobbyErrorMessage nie dodaje pól)
export interface WsErrorMessage extends WsMessage {
  type: 'ERROR';
  name: WsErrorName;
  description: string;
}

// com.jtjmpm.messages.GetSpellsListMessage
export interface GetSpellsListMessage extends WsMessage {
  type: 'GET_SPELLS_LIST';
}

// com.jtjmpm.messages.SpellDTO
export interface SpellDTO {
  name: string;
  description: string;
  type: SpellType;
  displayPower: number;
  manaCost: number;
}

// com.jtjmpm.messages.AvailableSpellsMessage
export interface AvailableSpellsMessage extends WsMessage {
  type: 'AVAILABLE_SPELLS';
  spells: SpellDTO[];
}

// com.jtjmpm.messages.ReadyMessage (type zawsze TOGGLE_READY)
export interface ReadyMessage extends WsMessage {
  type: 'TOGGLE_READY';
  selectedSpells: string[];
}

// com.jtjmpm.messages.PlayerMoveMessage
export interface PlayerMoveMessage extends WsMessage {
  type: 'PLAYER_MOVE';
  move: ControllerRotation[];
  spellIndex: number;
}

// com.jtjmpm.messages.MoveResultMessage (accuracyRating i actualTargetId
// są ustawiane tylko przy CastStatus.SUCCESS — Gson pomija nulle)
export interface MoveResultMessage extends WsMessage {
  type: 'MOVE_RESULT';
  result: PlayerMoveResult;
  playerId: string;
  spellId: string;
  castDurationMs: number;
  status: CastStatus;
  accuracyRating?: string;
  actualTargetId?: string;
}

// com.jtjmpm.messages.CountdownMessage
export interface CountdownMessage extends WsMessage {
  type: 'COUNTDOWN';
  count: number;
}

// com.jtjmpm.messages.StartGameMessage (initialPattern bywa pomijany)
export interface StartGameMessage extends WsMessage {
  type: 'GAME_START';
  initialPattern?: Point2D[];
  initialPatternName?: string;
}

// com.jtjmpm.messages.RoundStartMessage
export interface RoundStartMessage extends WsMessage {
  type: 'ROUND_START';
  initialPattern: Point2D[];
  initialPatternName: string;
}

// com.jtjmpm.messages.RoundOverMessage
export interface RoundOverMessage extends WsMessage {
  type: 'ROUND_OVER';
  roundWinnerId: string | null;
}

// com.jtjmpm.messages.ShapeMessage
export interface ShapeMessage extends WsMessage {
  type: 'SHAPE_DRAWN';
  points: Point2D[];
  accuracy: number;
  shapeName: string;
}

// com.jtjmpm.messages.StatusEffectDTO
export interface StatusEffectDTO {
  effectName: string;
  durationTicks: number;
  isPositive: boolean;
}

// com.jtjmpm.messages.PlayerDTO
export interface PlayerDTO {
  id: string;
  hp: number;
  mana: number;
  maxHp: number;
  maxMana: number;
  ready: boolean;
  activeEffects: StatusEffectDTO[];
  wins: number;
}

// com.jtjmpm.messages.GameStateDTO (players: Map<String, PlayerDTO>)
export interface GameStateDTO {
  name: string;
  hostId: string;
  status: MatchStatus;
  players: Record<string, PlayerDTO>;
}

// com.jtjmpm.messages.CombatEventMessage
export interface CombatEventMessage extends WsMessage {
  type: 'COMBAT_EVENT';
  targetId: string;
  combatType: CombatEventType;
  value: number;
}

// com.jtjmpm.messages.GameStateUpdateMessage
export interface GameStateUpdateMessage extends WsMessage {
  type: 'GAME_STATE_UPDATE';
  gameState: GameStateDTO;
  events: CombatEventMessage[];
}

// com.jtjmpm.messages.GameOverMessage
export interface GameOverMessage extends WsMessage {
  type: 'GAME_OVER';
  winnerId: string;
  reason: GameOverReason;
}

// com.jtjmpm.messages.RestartMatchMessage
export interface RestartMatchMessage extends WsMessage {
  type: 'RESTART_MATCH';
}
