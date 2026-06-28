import { useRef, useState, useCallback, useEffect } from 'react';
import type { Page, MoveType, CombatMove, Keypoint } from '../types';
import { useCamera, VIDEO_W, VIDEO_H } from '../hooks/useCamera';
import { usePoseDetection } from '../hooks/usePoseDetection';
import { useMoveRecorder } from '../hooks/useMoveRecorder';
import { getMoves, deleteMove } from '../lib/storage';
import { PoseOverlay } from '../components/PoseOverlay';
import { CameraCanvas } from '../components/CameraCanvas';
import { MoveCard } from '../components/MoveCard';

// Lower body keypoints: left hip, right hip, left knee, right knee, left ankle, right ankle
function hasFullBody(kps: { score?: number }[]): boolean {
  if (kps.length < 17) return false;
  const visible = [11, 12, 13, 14, 15, 16].filter(i => (kps[i]?.score ?? 0) > 0.3);
  return visible.length >= 4;
}

const TYPE_OPTIONS: { value: MoveType; label: string; color: string }[] = [
  { value: 'attack', label: 'Attack', color: '#ff2244' },
  { value: 'special', label: 'Special', color: '#aa22ff' },
  { value: 'defense', label: 'Defense', color: '#22ff88' },
];

const PRESETS = [
  { name: 'Punch', type: 'attack' as MoveType, damage: 15, color: '#ff2244' },
  { name: 'Kick', type: 'attack' as MoveType, damage: 20, color: '#ff8800' },
  { name: 'Fireball', type: 'special' as MoveType, damage: 35, color: '#ff6600' },
  { name: 'Shield', type: 'defense' as MoveType, damage: 0, color: '#22ff88' },
  { name: 'Uppercut', type: 'attack' as MoveType, damage: 25, color: '#ff4488' },
  { name: 'Blast', type: 'special' as MoveType, damage: 40, color: '#aa22ff' },
];

interface Props {
  onNav: (p: Page) => void;
}

export function Studio({ onNav }: Props) {
  const { videoRef, isReady, error, debug } = useCamera();
  const keypointsRef = useRef<Keypoint[]>([]);
  const [moves, setMoves] = useState<CombatMove[]>(() => getMoves());
  const [moveName, setMoveName] = useState('Punch');
  const [moveType, setMoveType] = useState<MoveType>('attack');
  const [damage, setDamage] = useState(15);
  const [color, setColor] = useState('#ff2244');

  const { keypoints, isLoaded, modelError } = usePoseDetection(videoRef, isReady);
  keypointsRef.current = keypoints;

  const { recState, countdown, start, stop } = useMoveRecorder(keypointsRef);
  const [nameError, setNameError] = useState<string | null>(null);
  const [recMs, setRecMs] = useState(0);

  useEffect(() => {
    if (recState !== 'recording') { setRecMs(0); return; }
    const t = setInterval(() => setRecMs(d => d + 100), 100);
    return () => clearInterval(t);
  }, [recState]);

  const handleRecord = useCallback(async () => {
    if (recState !== 'idle') return;
    const trimmedName = moveName.trim();
    const taken = getMoves().some(m => m.name.toLowerCase() === trimmedName.toLowerCase());
    if (taken) { setNameError(`"${trimmedName}" already exists — choose a different name`); return; }
    setNameError(null);
    const move = await start({ name: trimmedName, type: moveType, damage, color });
    if (move) setMoves(getMoves());
  }, [recState, start, moveName, moveType, damage, color]);

  const handleDelete = useCallback((id: string) => {
    deleteMove(id);
    setMoves(getMoves());
  }, []);

  const applyPreset = (p: (typeof PRESETS)[0]) => {
    setMoveName(p.name);
    setMoveType(p.type);
    setDamage(p.damage);
    setColor(p.color);
  };

  const selectedType = TYPE_OPTIONS.find(t => t.value === moveType)!;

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
        <h1 className="font-mono font-black tracking-widest text-base" style={{ color: '#4488ff' }}>
          MOVE STUDIO
        </h1>
        <div className="ml-auto font-mono text-xs">
          {modelError ? (
            <span className="text-red-400 text-xs max-w-xs truncate" title={modelError}>ERR: {modelError.slice(0, 60)}</span>
          ) : isLoaded ? (
            <span className="text-green-400">POSE READY</span>
          ) : (
            <span className="text-yellow-500">LOADING MODEL…</span>
          )}
        </div>
      </div>

      {/* Main — stacks vertically on mobile, side-by-side on md+ */}
      <div className="flex flex-col md:flex-row flex-1 min-h-0">

        {/* ── Camera panel ── */}
        <div className="flex flex-col bg-black md:flex-1">
          {/* Camera wrapper — uses aspect-ratio so the video flows naturally (no absolute hacks) */}
          <div
            className="relative w-full overflow-hidden"
            style={{ aspectRatio: '4/3' }}
            onClick={() => videoRef.current?.play()}
          >
            {error ? (
              <div className="w-full h-full flex items-center justify-center bg-gray-950 text-red-400 font-mono text-sm p-4 text-center">
                {error}
              </div>
            ) : (
              <>
                {/* Hidden video element — keeps the stream alive for pose detection */}
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  style={{ display: 'none' }}
                />

                {/* Canvas mirrors the video — bypasses GPU compositing that shows grey */}
                <CameraCanvas
                  videoRef={videoRef}
                  mirror
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />

                {/* Pose skeleton */}
                <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                  <PoseOverlay keypoints={keypoints} width={VIDEO_W} height={VIDEO_H} color={color} />
                </div>

                {/* Countdown */}
                {recState === 'countdown' && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 pointer-events-none">
                    <span className="font-mono font-black text-8xl" style={{ color, textShadow: `0 0 40px ${color}` }}>
                      {countdown}
                    </span>
                  </div>
                )}

                {/* Recording pulse */}
                {recState === 'recording' && (
                  <div className="absolute inset-0 border-4 animate-pulse pointer-events-none" style={{ borderColor: color }}>
                    <div className="absolute top-3 left-3 flex items-center gap-2 font-mono text-sm font-bold" style={{ color }}>
                      <span className="w-3 h-3 rounded-full animate-pulse" style={{ background: color }} />
                      RECORDING — TAP STOP WHEN DONE
                    </div>
                  </div>
                )}

                {/* Saved flash */}
                {recState === 'saved' && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/60 pointer-events-none">
                    <span className="font-mono font-black text-3xl text-green-400" style={{ textShadow: '0 0 20px #22ff88' }}>
                      MOVE SAVED!
                    </span>
                  </div>
                )}

                {/* Body coverage warning */}
                {isLoaded && recState === 'idle' && keypoints.length > 0 && !hasFullBody(keypoints) && (
                  <div className="absolute inset-x-0 top-0 bg-yellow-500/90 px-3 py-2 font-mono text-xs font-bold text-black text-center pointer-events-none">
                    Make sure your whole body is visible before recording
                  </div>
                )}

                {/* Tap hint until playing */}
                {!isReady && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/70 cursor-pointer pointer-events-none">
                    <span className="font-mono text-yellow-400 text-sm">TAP TO START CAMERA</span>
                  </div>
                )}

                {/* Status strip */}
                <div className="absolute bottom-0 inset-x-0 bg-black/80 px-2 py-1 font-mono text-xs flex gap-2 flex-wrap pointer-events-none">
                  <span className={isReady ? 'text-green-400' : 'text-gray-500'}>{isReady ? 'CAM OK' : 'WAITING'}</span>
                  <span className="text-gray-600">|</span>
                  <span className="text-gray-400">{debug.phase} rs:{debug.readyState}</span>
                  {debug.error && <span className="text-red-400">!{debug.error.slice(0, 30)}</span>}
                  <span className={modelError ? 'text-red-400' : isLoaded ? 'text-green-400' : 'text-yellow-500'} style={{ marginLeft: 'auto' }}>
                    {modelError ? 'MODEL ERR' : isLoaded ? 'POSE OK' : 'AI…'}
                  </span>
                </div>
              </>
            )}
          </div>

          <p className="hidden md:block font-mono text-xs text-gray-600 mt-3 px-4 text-center max-w-sm">
            Stand 1–2 m from camera so your full body is visible.
            Pick a move, then tap RECORD and strike your pose.
          </p>
        </div>

        {/* ── Controls panel ── */}
        <div className="flex flex-col border-t md:border-t-0 md:border-l border-arena-border bg-arena-panel md:w-80 overflow-y-auto">
          <div className="p-4 flex flex-col gap-4">

            {/* Presets */}
            <div>
              <div className="font-mono text-xs text-gray-500 mb-2">QUICK PRESETS</div>
              <div className="grid grid-cols-3 gap-1">
                {PRESETS.map(p => (
                  <button
                    key={p.name}
                    onClick={() => applyPreset(p)}
                    className="text-xs font-mono py-1.5 px-2 rounded border transition-colors active:scale-95"
                    style={{ borderColor: p.color + '55', color: p.color, background: p.color + '11' }}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Move name */}
            <div>
              <label className="font-mono text-xs text-gray-500 block mb-1">MOVE NAME</label>
              <input
                type="text"
                value={moveName}
                onChange={e => { setMoveName(e.target.value); setNameError(null); }}
                className="w-full bg-arena-bg border border-arena-border rounded px-3 py-2 font-mono text-sm text-white outline-none focus:border-blue-500"
                placeholder="e.g. Fireball"
                maxLength={24}
              />
              {nameError && (
                <div className="mt-1 font-mono text-xs text-red-400">{nameError}</div>
              )}
            </div>

            {/* Type */}
            <div>
              <label className="font-mono text-xs text-gray-500 block mb-1">MOVE TYPE</label>
              <div className="flex gap-2">
                {TYPE_OPTIONS.map(t => (
                  <button
                    key={t.value}
                    onClick={() => { setMoveType(t.value); setColor(t.color); }}
                    className="flex-1 py-2 rounded font-mono text-xs font-bold transition-all active:scale-95"
                    style={{
                      border: `2px solid ${t.color}`,
                      color: moveType === t.value ? '#000' : t.color,
                      background: moveType === t.value ? t.color : 'transparent',
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Damage */}
            <div>
              <label className="font-mono text-xs text-gray-500 block mb-1">
                DAMAGE: <span style={{ color: selectedType.color }}>{damage}</span>
              </label>
              <input
                type="range" min={0} max={50} value={damage}
                onChange={e => setDamage(Number(e.target.value))}
                style={{ accentColor: color }}
                className="w-full"
              />
            </div>

            {/* Color */}
            <div>
              <label className="font-mono text-xs text-gray-500 block mb-1">EFFECT COLOR</label>
              <div className="flex gap-2 items-center">
                <input
                  type="color" value={color}
                  onChange={e => setColor(e.target.value)}
                  className="w-10 h-10 rounded border border-arena-border bg-transparent cursor-pointer"
                />
                <span className="font-mono text-sm text-gray-400">{color}</span>
              </div>
            </div>

            {/* Record / Stop button */}
            {recState === 'recording' ? (
              <button
                onClick={stop}
                className="w-full py-4 font-mono font-black text-lg tracking-widest rounded-lg transition-all active:scale-95 animate-pulse"
                style={{
                  border: `2px solid ${color}`,
                  color: '#000',
                  background: color,
                  textShadow: 'none',
                }}
              >
                ■ STOP &nbsp;{(recMs / 1000).toFixed(1)}s
              </button>
            ) : (
              <button
                onClick={handleRecord}
                disabled={recState !== 'idle' || !isLoaded || !isReady}
                className="w-full py-4 font-mono font-black text-lg tracking-widest rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
                style={{
                  border: `2px solid ${color}`,
                  color: recState === 'idle' ? color : '#fff',
                  background: recState !== 'idle' ? color + '33' : 'transparent',
                  textShadow: recState === 'idle' ? `0 0 20px ${color}` : 'none',
                }}
              >
                {recState === 'idle' && 'RECORD MOVE'}
                {recState === 'countdown' && `GET READY… ${countdown}`}
                {recState === 'saved' && 'SAVED!'}
              </button>
            )}

            <p className="font-mono text-xs text-gray-600 text-center">
              Countdown → perform your move → tap STOP when done.
            </p>
          </div>

          {/* Saved moves list */}
          <div className="border-t border-arena-border p-4">
            <div className="font-mono text-xs text-gray-500 mb-3 flex items-center justify-between">
              <span>YOUR MOVES ({moves.length})</span>
              {moves.length > 0 && (
                <button onClick={() => onNav('arena')} className="text-red-400 hover:text-red-300 transition-colors">
                  FIGHT →
                </button>
              )}
            </div>
            <div className="flex flex-col gap-2 max-h-52 overflow-y-auto">
              {moves.length === 0 ? (
                <p className="text-gray-600 font-mono text-xs text-center py-4">No moves yet</p>
              ) : (
                moves.map(m => <MoveCard key={m.id} move={m} onDelete={handleDelete} />)
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
