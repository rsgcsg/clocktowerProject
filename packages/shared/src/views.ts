import type { GameState, PlayerState } from "./game-state.js";

export interface PublicPlayerView {
  id: string;
  displayName: string;
  seat: number;
  alive: boolean;
  deadVoteAvailable: boolean;
}

export interface PlayerGameView {
  gameId: string;
  roomCode: string;
  phase: GameState["phase"];
  dayNumber: number;
  nightNumber: number;
  self?: PlayerState;
  players: PublicPlayerView[];
  privateInfo: Array<{ id: string; message: string; createdAt: string }>;
}

export interface StorytellerGameView extends GameState {
  visibility: "storyteller";
}

export function toPublicPlayerView(player: PlayerState): PublicPlayerView {
  return {
    id: player.id,
    displayName: player.displayName,
    seat: player.seat,
    alive: player.alive,
    deadVoteAvailable: player.deadVoteAvailable
  };
}

export function toPlayerGameView(state: GameState, playerId: string): PlayerGameView {
  const self = state.players.find((player) => player.id === playerId);

  return {
    gameId: state.id,
    roomCode: state.roomCode,
    phase: state.phase,
    dayNumber: state.dayNumber,
    nightNumber: state.nightNumber,
    self,
    players: state.players.map(toPublicPlayerView),
    privateInfo: state.privateInfo
      .filter((info) => info.recipientPlayerId === playerId)
      .map((info) => ({ id: info.id, message: info.message, createdAt: info.createdAt }))
  };
}

export function toStorytellerGameView(state: GameState): StorytellerGameView {
  return {
    ...state,
    visibility: "storyteller"
  };
}

