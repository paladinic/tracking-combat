import type { CombatMove } from '../types';

const TYPE_LABELS = { attack: 'ATK', special: 'SPC', defense: 'DEF' };

interface Props {
  move: CombatMove;
  onDelete?: (id: string) => void;
  cooldownPct?: number;
  compact?: boolean;
}

export function MoveCard({ move, onDelete, cooldownPct = 1, compact }: Props) {
  const ready = cooldownPct >= 1;

  if (compact) {
    return (
      <div
        className="relative flex items-center gap-2 rounded px-2 py-1 text-xs font-mono overflow-hidden"
        style={{ borderLeft: `3px solid ${move.color}`, background: '#0d0d1a' }}
      >
        <div
          className="absolute inset-0 opacity-20 transition-all duration-100"
          style={{
            background: move.color,
            clipPath: `inset(0 ${100 - cooldownPct * 100}% 0 0)`,
          }}
        />
        <span style={{ color: move.color }} className="font-bold shrink-0">
          {TYPE_LABELS[move.type]}
        </span>
        <span className="text-white truncate">{move.name}</span>
        <span className="text-gray-400 shrink-0">{move.damage}dmg</span>
        {ready ? (
          <span className="text-green-400 shrink-0">READY</span>
        ) : (
          <span className="text-gray-500 shrink-0">{Math.round(cooldownPct * 100)}%</span>
        )}
      </div>
    );
  }

  return (
    <div
      className="relative rounded-lg p-3 flex items-center gap-3 group"
      style={{ border: `1px solid ${move.color}44`, background: '#0d0d1a' }}
    >
      <div
        className="w-10 h-10 rounded flex items-center justify-center font-mono font-bold text-sm shrink-0"
        style={{ background: move.color + '22', color: move.color }}
      >
        {TYPE_LABELS[move.type]}
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-white font-mono font-bold text-sm truncate">{move.name}</div>
        <div className="text-gray-500 text-xs font-mono">{move.damage} damage</div>
      </div>

      {onDelete && (
        <button
          onClick={() => onDelete(move.id)}
          className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-600 hover:text-red-400 font-mono text-lg leading-none"
        >
          ×
        </button>
      )}
    </div>
  );
}
