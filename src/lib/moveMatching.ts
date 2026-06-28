import type { CombatMove, NormalizedKeypoint } from '../types';
import { poseSimilarity } from './poseUtils';

const THRESHOLD = 0.72;
const COOLDOWN_MS = 2000;

const lastTrigger: Record<string, number> = {};

export function findMatch(
  current: NormalizedKeypoint[],
  moves: CombatMove[],
): CombatMove | null {
  if (current.length === 0 || moves.length === 0) return null;
  const now = Date.now();
  let best: CombatMove | null = null;
  let bestScore = THRESHOLD;

  for (const move of moves) {
    if (now < (lastTrigger[move.id] ?? 0) + COOLDOWN_MS) continue;
    const score = poseSimilarity(current, move.keyPose);
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }

  if (best) lastTrigger[best.id] = now;
  return best;
}

export function resetCooldowns(): void {
  for (const k in lastTrigger) delete lastTrigger[k];
}

export function getCooldownPct(moveId: string): number {
  const elapsed = Date.now() - (lastTrigger[moveId] ?? 0);
  return Math.min(1, elapsed / COOLDOWN_MS);
}
