import { useEffect, useRef, useState, useCallback } from 'react';
import type { Page, CombatMove, Keypoint } from '../types';
import { getMoves } from '../lib/storage';
import { normalizePose } from '../lib/poseUtils';
import { findMatch, getCooldownPct, resetCooldowns } from '../lib/moveMatching';
import { useCamera, VIDEO_W, VIDEO_H } from '../hooks/useCamera';
import type { CameraDebug } from '../hooks/useCamera';
import { usePoseDetection } from '../hooks/usePoseDetection';
import { PoseOverlay } from '../components/PoseOverlay';
import { CameraCanvas } from '../components/CameraCanvas';
import { MoveCard } from '../components/MoveCard';
import { CombatGame } from '../game/CombatGame';

interface Props {
  onNav: (p: Page) => void;
}

type GameStatus = 'playing' | 'won' | 'lost';

export function Arena({ onNav }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<CombatGame | null>(null);

  const [moves] = useState<CombatMove[]>(() => getMoves());
  const [gameStatus, setGameStatus] = useState<GameStatus>('playing');
  const [lastMove, setLastMove] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const { videoRef, isReady, error: camError, debug: camDebug } = useCamera();
  const { keypoints, isLoaded, modelError } = usePoseDetection(videoRef, isReady);

  // Boot the game once canvas is mounted
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const game = new CombatGame(canvas, {
      onGameOver: winner => setGameStatus(winner === 'player' ? 'won' : 'lost'),
      onMoveUsed: name => setLastMove(name),
    });
    gameRef.current = game;
    game.start();
    return () => game.stop();
  }, []);

  // Keep live refs for the detection loop
  const movesRef = useRef(moves);
  const keypointsRef = useRef(keypoints);
  const statusRef = useRef(gameStatus);
  movesRef.current = moves;
  keypointsRef.current = keypoints;
  statusRef.current = gameStatus;

  // Pose-matching loop at 400 ms cadence
  useEffect(() => {
    if (!isLoaded) return;
    const id = setInterval(() => {
      if (statusRef.current !== 'playing') return;
      const norm = normalizePose(keypointsRef.current);
      const match = findMatch(norm, movesRef.current);
      if (match && gameRef.current) {
        gameRef.current.triggerMove(match.name, match.damage, match.color, match.type);
      }
      setTick(t => t + 1);
    }, 400);
    return () => clearInterval(id);
  }, [isLoaded]);

  const restart = useCallback(() => {
    resetCooldowns();
    setGameStatus('playing');
    setLastMove(null);
    gameRef.current?.reset();
  }, []);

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
        <h1
          className="font-mono font-black tracking-widest text-base"
          style={{ color: '#ff2244', textShadow: '0 0 20px #ff224488' }}
        >
          ARENA
        </h1>
        <div className="ml-auto font-mono text-xs flex gap-3 items-center">
          {modelError && <span className="text-red-400" title={modelError}>MODEL ERROR</span>}
          {!isLoaded && !modelError && <span className="text-yellow-500">LOADING POSE…</span>}
          {lastMove && (
            <span className="text-white">
              <span className="text-gray-500">Last: </span>
              <span style={{ color: '#ff2244' }}>{lastMove}</span>
            </span>
          )}
        </div>
      </div>

      {/* ── Mobile layout: camera → game → moves ── */}
      {/* ── Desktop layout: game+instructions | sidebar ── */}
      <div className="flex flex-col md:flex-row flex-1 min-h-0">

        {/* ── Game column ── */}
        <div className="flex flex-col flex-1 min-w-0">

          {/* Game canvas */}
          <div className="relative bg-black flex-1 flex items-center justify-center min-h-0" style={{ minHeight: 200 }}>
            <canvas
              ref={canvasRef}
              width={900}
              height={450}
              className="w-full h-full"
              style={{ objectFit: 'contain', display: 'block' }}
            />

            {/* Game-over overlay */}
            {gameStatus !== 'playing' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 gap-5 p-4">
                <div
                  className="font-mono font-black text-4xl sm:text-5xl tracking-widest text-center"
                  style={{
                    color: gameStatus === 'won' ? '#22ff88' : '#ff2244',
                    textShadow: `0 0 40px ${gameStatus === 'won' ? '#22ff88' : '#ff2244'}`,
                  }}
                >
                  {gameStatus === 'won' ? 'VICTORY!' : 'DEFEATED'}
                </div>
                <p className="font-mono text-gray-400 text-sm text-center">
                  {gameStatus === 'won'
                    ? 'Your combat training paid off!'
                    : 'Train more moves in the Studio.'}
                </p>
                <div className="flex flex-wrap gap-3 justify-center">
                  <button
                    onClick={restart}
                    className="px-7 py-3 font-mono font-bold rounded-lg active:scale-95 transition-all"
                    style={{ border: '2px solid #ff2244', color: '#ff2244' }}
                  >
                    FIGHT AGAIN
                  </button>
                  <button
                    onClick={() => onNav('studio')}
                    className="px-7 py-3 font-mono font-bold rounded-lg active:scale-95 transition-all"
                    style={{ border: '2px solid #4488ff', color: '#4488ff' }}
                  >
                    ADD MOVES
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="px-4 py-2 border-t border-arena-border bg-arena-panel font-mono text-xs text-gray-600 text-center shrink-0">
            Perform your recorded moves in front of the camera to attack!
            {!isLoaded && ' (Loading pose detection…)'}
          </div>

          {/* ── Camera preview — shown inline on mobile, hidden on md (moves to sidebar) ── */}
          <div className="md:hidden border-t border-arena-border">
            <CameraPreview
              videoRef={videoRef}
              keypoints={keypoints}
              isReady={isReady}
              isLoaded={isLoaded}
              camError={camError}
              camDebug={camDebug}
            />
          </div>

          {/* ── Move buttons — horizontal scroll on mobile ── */}
          <div className="md:hidden border-t border-arena-border bg-arena-panel p-3">
            <div className="font-mono text-xs text-gray-500 mb-2">YOUR MOVES</div>
            {moves.length === 0 ? (
              <p className="font-mono text-xs text-gray-600 text-center py-2">
                No moves —{' '}
                <button onClick={() => onNav('studio')} className="text-blue-400 underline">
                  go to Studio
                </button>
              </p>
            ) : (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {moves.map(m => (
                  <button
                    key={`${m.id}-${tick}`}
                    onClick={() => {
                      if (gameStatus !== 'playing' || !gameRef.current) return;
                      if (getCooldownPct(m.id) < 1) return;
                      gameRef.current.triggerMove(m.name, m.damage, m.color, m.type);
                      setTick(t => t + 1);
                    }}
                    disabled={gameStatus !== 'playing' || getCooldownPct(m.id) < 1}
                    className="shrink-0 py-2 px-3 text-xs font-mono rounded border transition-all active:scale-95 disabled:opacity-30"
                    style={{ borderColor: m.color + '66', color: m.color, background: m.color + '11' }}
                  >
                    {m.name}
                    <br />
                    <span className="text-gray-500 text-xs">
                      {getCooldownPct(m.id) >= 1 ? 'READY' : `${Math.round(getCooldownPct(m.id) * 100)}%`}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Desktop sidebar ── */}
        <div className="hidden md:flex flex-col w-72 border-l border-arena-border bg-arena-panel">

          {/* Camera preview */}
          <div className="p-3 border-b border-arena-border">
            <div className="font-mono text-xs text-gray-500 mb-2">CAMERA FEED</div>
            <CameraPreview
              videoRef={videoRef}
              keypoints={keypoints}
              isReady={isReady}
              isLoaded={isLoaded}
              camError={camError}
              camDebug={camDebug}
            />
          </div>

          {/* Move list with cooldowns */}
          <div className="flex-1 p-3 overflow-y-auto">
            <div className="font-mono text-xs text-gray-500 mb-3">
              YOUR MOVES ({moves.length})
            </div>
            {moves.length === 0 ? (
              <p className="text-gray-600 font-mono text-xs text-center py-4">
                No moves recorded.{' '}
                <button onClick={() => onNav('studio')} className="text-blue-400 underline">
                  Go to Studio
                </button>
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {moves.map(m => (
                  <MoveCard key={`${m.id}-${tick}`} move={m} cooldownPct={getCooldownPct(m.id)} compact />
                ))}
              </div>
            )}
          </div>

          {/* Manual trigger buttons */}
          {moves.length > 0 && (
            <div className="p-3 border-t border-arena-border">
              <div className="font-mono text-xs text-gray-500 mb-2">MANUAL TRIGGER</div>
              <div className="grid grid-cols-2 gap-1">
                {moves.slice(0, 6).map(m => (
                  <button
                    key={m.id}
                    onClick={() => {
                      if (gameStatus !== 'playing' || !gameRef.current) return;
                      if (getCooldownPct(m.id) < 1) return;
                      gameRef.current.triggerMove(m.name, m.damage, m.color, m.type);
                      setTick(t => t + 1);
                    }}
                    disabled={gameStatus !== 'playing' || getCooldownPct(m.id) < 1}
                    className="py-1.5 text-xs font-mono rounded truncate active:scale-95 disabled:opacity-30 transition-all"
                    style={{ border: `1px solid ${m.color}55`, color: m.color, background: m.color + '11' }}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
              <p className="font-mono text-xs text-gray-700 mt-2 text-center">
                Tap as backup if camera misses
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Shared camera preview component used in both mobile and desktop layouts
function CameraPreview({
  videoRef,
  keypoints,
  isReady,
  isLoaded,
  camError,
  camDebug,
}: {
  videoRef: React.RefObject<HTMLVideoElement>;
  keypoints: Keypoint[];
  isReady: boolean;
  isLoaded: boolean;
  camError: string | null;
  camDebug: CameraDebug;
}) {
  return (
    <div
      className="relative rounded overflow-hidden bg-black w-full"
      style={{ aspectRatio: '4/3' }}
      onClick={() => videoRef.current?.play()}
    >
      {camError ? (
        <div className="w-full h-full flex items-center justify-center text-red-400 font-mono text-xs p-2 text-center">
          {camError}
        </div>
      ) : (
        <>
          {/* Hidden video — stream source for pose detection */}
          <video ref={videoRef} autoPlay muted playsInline style={{ display: 'none' }} />
          {/* Canvas renders frames — avoids GPU compositing grey */}
          <CameraCanvas videoRef={videoRef} mirror style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            <PoseOverlay keypoints={keypoints} width={VIDEO_W} height={VIDEO_H} color="#ff2244" />
          </div>
          <div className="absolute bottom-0 inset-x-0 bg-black/70 px-2 py-0.5 font-mono text-xs flex gap-1 flex-wrap pointer-events-none">
            <span className={isReady ? 'text-green-400' : 'text-gray-500'}>{camDebug.phase} rs:{camDebug.readyState}</span>
            {camDebug.error && <span className="text-red-400">{camDebug.error.slice(0, 20)}</span>}
          </div>
        </>
      )}
    </div>
  );
}
