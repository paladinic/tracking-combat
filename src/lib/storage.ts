import type { CombatMove } from '../types';

const KEY = 'combat-moves-v2';

export function getMoves(): CombatMove[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as CombatMove[]) : [];
  } catch {
    return [];
  }
}

export function saveMove(move: CombatMove): void {
  const moves = getMoves();
  const idx = moves.findIndex(m => m.id === move.id);
  if (idx >= 0) moves[idx] = move;
  else moves.push(move);
  localStorage.setItem(KEY, JSON.stringify(moves));
}

export function deleteMove(id: string): void {
  localStorage.setItem(KEY, JSON.stringify(getMoves().filter(m => m.id !== id)));
}
