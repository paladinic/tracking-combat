import { useState, useMemo, useRef } from 'react';
import type { Page, CombatMove } from '../types';
import type { FigureTarget } from '../components/FigureCanvas';
import { getMoves, deleteMove } from '../lib/storage';
import { FigureCanvas } from '../components/FigureCanvas';
import { TrimSlider } from '../components/TrimSlider';

interface Props {
  onNav: (p: Page) => void;
}

interface AnimTarget extends FigureTarget {
  seq: number;
}

export function Practice({ onNav }: Props) {
  const [moves, setMoves] = useState<CombatMove[]>(() => getMoves());
  const [animTarget, setAnimTarget] = useState<AnimTarget | null>(null);
  const [playingMove, setPlayingMove] = useState<string | null>(null);
  const [selectedMove, setSelectedMove] = useState<CombatMove | null>(null);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(1);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const seqRef = useRef(0);

  // Memoised so FigureCanvas only re-triggers on actual move press
  const figureTarget = useMemo<FigureTarget | null>(
    () =>
      animTarget
        ? {
            keyPose: animTarget.keyPose,
            frames: animTarget.frames,
            frameInterval: animTarget.frameInterval,
            color: animTarget.color,
          }
        : null,
    [animTarget],
  );

  function playMove(move: CombatMove, s: number, e: number) {
    seqRef.current += 1;
    const frames = move.frames ?? [];
    const si = Math.round(s * frames.length);
    const ei = Math.round(e * frames.length);
    const slice = frames.slice(si, ei);
    setAnimTarget({
      keyPose: move.keyPose,
      frames: slice.length > 0 ? slice : frames.length > 0 ? frames : undefined,
      frameInterval: move.frameInterval,
      color: move.color,
      seq: seqRef.current,
    });
    setPlayingMove(move.name);
  }

  const handleMovePress = (move: CombatMove) => {
    const isNew = selectedMove?.id !== move.id;
    const s = isNew ? 0 : trimStart;
    const e = isNew ? 1 : trimEnd;
    if (isNew) { setTrimStart(0); setTrimEnd(1); }
    setSelectedMove(move);
    playMove(move, s, e);
  };

  const handlePlayTrimmed = () => {
    if (!selectedMove) return;
    playMove(selectedMove, trimStart, trimEnd);
  };

  const handleAnimDone = () => setPlayingMove(null);

  const handleDelete = (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      setTimeout(() => setConfirmDeleteId(null), 2500);
      return;
    }
    setConfirmDeleteId(null);
    deleteMove(id);
    const updated = getMoves();
    setMoves(updated);
    if (selectedMove?.id === id) {
      setSelectedMove(null);
      setAnimTarget(null);
      setPlayingMove(null);
    }
  };

  const hasTrimableFrames = selectedMove && (selectedMove.frames?.length ?? 0) > 1;
  const selectedColor = selectedMove?.color ?? '#22ff88';

  return (
    <div className="min-h-screen bg-arena-bg text-white flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-arena-border bg-arena-panel shrink-0">
        <button
          onClick={() => onNav('home')}
          className="font-mono text-gray-500 hover:text-white transition-colors text-sm"
        >
          ← BACK
        </button>
        <h1 className="font-mono font-black tracking-widest text-base" style={{ color: '#22ff88' }}>
          PRACTICE DOJO
        </h1>
        <div className="ml-auto font-mono text-xs">
          {playingMove ? (
            <span style={{ color: animTarget?.color ?? '#ff2244' }}>▶ {playingMove.toUpperCase()}</span>
          ) : (
            <span className="text-gray-500">SELECT A MOVE</span>
          )}
        </div>
      </div>

      {/* 3-D stick figure — takes all remaining space */}
      <div className="flex-1 min-h-0">
        <FigureCanvas target={figureTarget} onAnimDone={handleAnimDone} />
      </div>

      {/* Bottom panel */}
      <div
        className="shrink-0 border-t border-arena-border bg-arena-panel"
        style={{ maxHeight: '46vh', overflowY: 'auto' }}
      >
        {moves.length === 0 ? (
          <div className="p-4 font-mono text-xs text-gray-600 text-center">
            No moves recorded —{' '}
            <button onClick={() => onNav('studio')} className="text-blue-400 underline">
              go to Studio
            </button>
          </div>
        ) : (
          <>
            {/* Move list */}
            <div className="p-3">
              <div className="font-mono text-xs text-gray-500 mb-2">MOVES</div>
              <div className="flex flex-col gap-1.5">
                {moves.map(move => {
                  const isSelected = selectedMove?.id === move.id;
                  const isPlaying = playingMove === move.name && isSelected;
                  const isConfirm = confirmDeleteId === move.id;
                  const dur = move.frames
                    ? ((move.frames.length * (move.frameInterval ?? 80)) / 1000).toFixed(1) + 's'
                    : null;
                  return (
                    <div
                      key={move.id}
                      className="flex items-center gap-2 rounded px-3 py-2"
                      style={{
                        border: `1px solid ${isSelected ? move.color : move.color + '44'}`,
                        background: isSelected ? move.color + '18' : 'transparent',
                      }}
                    >
                      <button
                        onClick={() => handleMovePress(move)}
                        className="flex-1 text-left active:scale-95 transition-transform min-w-0"
                      >
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span
                            className="font-mono text-sm font-bold truncate"
                            style={{ color: move.color }}
                          >
                            {isPlaying ? '▶ ' : ''}{move.name}
                          </span>
                          <span className="font-mono text-xs text-gray-600 shrink-0">
                            {move.type} · {move.damage} dmg{dur ? ` · ${dur}` : ''}
                          </span>
                        </div>
                      </button>
                      <button
                        onClick={() => handleDelete(move.id)}
                        className="shrink-0 font-mono text-xs px-2 py-1 rounded active:scale-95 transition-all"
                        style={
                          isConfirm
                            ? { background: '#ff2244', color: '#fff' }
                            : { color: '#ff224466', border: '1px solid #ff224422' }
                        }
                        aria-label={isConfirm ? 'Confirm delete' : 'Delete move'}
                      >
                        {isConfirm ? 'DELETE?' : '×'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Trim slider — only for selected moves with multiple frames */}
            {hasTrimableFrames && (
              <div className="border-t border-arena-border">
                <TrimSlider
                  totalFrames={selectedMove!.frames!.length}
                  frameInterval={selectedMove!.frameInterval ?? 80}
                  startFrac={trimStart}
                  endFrac={trimEnd}
                  onChange={(s, e) => { setTrimStart(s); setTrimEnd(e); }}
                />
                <div className="px-4 pb-3">
                  <button
                    onClick={handlePlayTrimmed}
                    className="w-full py-2 font-mono text-sm font-bold rounded active:scale-95 transition-transform"
                    style={{
                      border: `2px solid ${selectedColor}`,
                      color: selectedColor,
                      background: selectedColor + '18',
                    }}
                  >
                    ▶ PLAY TRIMMED
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
