import { useEffect, useRef, useState, useCallback } from 'react';
import { PoseLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import type { Keypoint } from '../types';
import { VIDEO_W, VIDEO_H } from './useCamera';

const DETECT_INTERVAL_MS = 66; // ~15 fps

// MediaPipe 33-landmark index for each of the 17 COCO keypoints
const MP_IDX = [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
// Heavy model: significantly better depth estimation and fast-motion tracking than lite/full
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task';

// ─── One-Euro Filter ────────────────────────────────────────────────────────
// Adaptive low-pass filter: slow at rest (removes jitter), fast on movement (no lag).
// Paper: Casiez et al. 2012, "1€ Filter: A Simple Speed-based Low-pass Filter"
class OneEuro {
  private prev = 0;
  private prevDx = 0;
  private lastT = -1;

  constructor(
    private fMin: number,    // min cutoff Hz — higher = less jitter smoothing
    private beta: number,    // speed coefficient — higher = less lag on fast moves
    private dCut: number,    // derivative cutoff Hz
  ) {}

  private alpha(dt: number, fc: number) {
    const tau = 1 / (2 * Math.PI * fc);
    return 1 / (1 + tau / dt);
  }

  run(raw: number, t: number): number {
    if (this.lastT < 0) { this.lastT = t; this.prev = raw; return raw; }
    const dt = Math.max((t - this.lastT) / 1000, 0.001); // seconds
    this.lastT = t;
    const ad = this.alpha(dt, this.dCut);
    const dx = (raw - this.prev) / dt;
    this.prevDx = ad * dx + (1 - ad) * this.prevDx;
    const fc = this.fMin + this.beta * Math.abs(this.prevDx);
    const a = this.alpha(dt, fc);
    this.prev = a * raw + (1 - a) * this.prev;
    return this.prev;
  }

  reset() { this.lastT = -1; }
}

// 17 keypoints × 3 axes (x, y, z) = 51 filters
// fMin=1.5 → smooths stationary jitter; beta=0.4 → keeps up with fast punches/kicks
function makeFilters() {
  return Array.from({ length: 17 }, () => ({
    x: new OneEuro(1.5, 0.4, 1.0),
    y: new OneEuro(1.5, 0.4, 1.0),
    z: new OneEuro(1.0, 0.2, 1.0), // z (depth) is noisier → slightly more smoothing
  }));
}
// ────────────────────────────────────────────────────────────────────────────

export function usePoseDetection(
  videoRef: React.RefObject<HTMLVideoElement>,
  isReady: boolean,
) {
  const [keypoints, setKeypoints] = useState<Keypoint[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);

  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const rafRef = useRef(0);
  const lastRunRef = useRef(0);
  const filtersRef = useRef(makeFilters());

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_URL);
        const lm = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
        if (cancelled) { lm.close(); return; }
        landmarkerRef.current = lm;
        setIsLoaded(true);
      } catch (err) {
        if (!cancelled) setModelError(err instanceof Error ? err.message : String(err));
      }
    }

    init();
    return () => {
      cancelled = true;
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
  }, []);

  const runFrame = useCallback(
    (time: number) => {
      rafRef.current = requestAnimationFrame(runFrame);
      const video = videoRef.current;
      const landmarker = landmarkerRef.current;

      if (
        !video || !landmarker ||
        video.readyState < 2 || video.videoWidth === 0 ||
        time - lastRunRef.current < DETECT_INTERVAL_MS
      ) return;

      lastRunRef.current = time;

      try {
        const result = landmarker.detectForVideo(video, time);
        const screen = result.landmarks[0];
        const world  = result.worldLandmarks[0];

        if (screen && world) {
          const torso = Math.abs((world[11].y + world[12].y) / 2) || 0.5;
          const filters = filtersRef.current;

          const kps: Keypoint[] = MP_IDX.map((mi, ci) => {
            const f = filters[ci];
            return {
              x: f.x.run((1 - screen[mi].x) * VIDEO_W, time),
              y: f.y.run(screen[mi].y * VIDEO_H, time),
              z: f.z.run(world[mi].z / torso, time),
              score: screen[mi].visibility ?? 0,
            };
          });
          setKeypoints(kps);
        } else {
          // Reset filters when tracking is lost so stale state doesn't bleed into next detection
          filtersRef.current.forEach(f => { f.x.reset(); f.y.reset(); f.z.reset(); });
          setKeypoints([]);
        }
      } catch {
        /* skip bad frame */
      }
    },
    [videoRef],
  );

  useEffect(() => {
    if (isLoaded && isReady) {
      rafRef.current = requestAnimationFrame(runFrame);
      return () => cancelAnimationFrame(rafRef.current);
    }
  }, [isLoaded, isReady, runFrame]);

  return { keypoints, isLoaded, modelError };
}
