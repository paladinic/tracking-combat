export type MoveType = 'attack' | 'special' | 'defense';

export interface Keypoint {
  x: number;
  y: number;
  z?: number;      // world depth in body-length units (+ = toward camera)
  score?: number;
  name?: string;
}

export interface NormalizedKeypoint {
  x: number;
  y: number;
  z?: number;      // same scale as x/y after normalisation
  score?: number;
}

export interface CombatMove {
  id: string;
  name: string;
  keyPose: NormalizedKeypoint[];
  frames?: NormalizedKeypoint[][];
  frameInterval?: number;
  type: MoveType;
  damage: number;
  color: string;
  createdAt: number;
}

export type Page = 'home' | 'studio' | 'arena' | 'practice';
