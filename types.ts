export enum GameState {
  MENU = 'MENU',
  LOADING_LEVEL = 'LOADING_LEVEL',
  PLAYING = 'PLAYING',
  LEVEL_COMPLETE = 'LEVEL_COMPLETE',
  GAME_OVER = 'GAME_OVER'
}

export enum Difficulty {
  BEGINNER = 'BEGINNER', // CVC words
  INTERMEDIATE = 'INTERMEDIATE', // Blends
  ADVANCED = 'ADVANCED' // Sight words
}

export interface Vector2 {
  x: number;
  y: number;
}

export interface Ball {
  pos: Vector2;
  vel: Vector2;
  radius: number;
  active: boolean;
  color: string;
}

export interface Particle {
  pos: Vector2;
  vel: Vector2;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface Brick {
  id: string;
  pos: Vector2;
  width: number;
  height: number;
  value: string; // The letter
  active: boolean;
  isTarget: boolean; // Is this the next letter needed?
  color: string;
}

export interface LevelData {
  sentence: string;
  missingWord: string;
  imagePrompt: string;
  imageData?: string; // Base64
}

export interface GameSession {
  score: number;
  level: number;
  difficulty: Difficulty;
  currentWordProgress: string; // Letters collected so far
}