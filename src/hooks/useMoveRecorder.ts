import { useRef, useState, useCallback } from 'react';
import type { Keypoint, NormalizedKeypoint, CombatMove, MoveType } from '../types';
import { normalizePose } from '../lib/poseUtils';
import { saveMove } from '../lib/storage';

export type RecordingState = 'idle' | 'countdown' | 'recording' | 'saved';

export interface RecorderConfig {
  name: string;
  type: MoveType;
  damage: number;
  color: string;
}

export function useMoveRecorder(keypointsRef: React.MutableRefObject<Keypoint[]>) {
  const [recState, setRecState] = useState<RecordingState>('idle');
  const [countdown, setCountdown] = useState(3);
  const stopFnRef = useRef<(() => void) | null>(null);

  const start = useCallback(
    (config: RecorderConfig): Promise<CombatMove | null> => {
      return new Promise(resolve => {
        let count = 3;
        setCountdown(count);
        setRecState('countdown');

        const tick = setInterval(() => {
          count--;
          setCountdown(count);
          if (count > 0) return;
          clearInterval(tick);

          setRecState('recording');
          const frames: NormalizedKeypoint[][] = [];

          const collectInterval = setInterval(() => {
            const norm = normalizePose(keypointsRef.current);
            if (norm.length > 0) frames.push(norm);
          }, 80);

          stopFnRef.current = () => {
            stopFnRef.current = null;
            clearInterval(collectInterval);

            if (frames.length === 0) {
              setRecState('idle');
              resolve(null);
              return;
            }

            const keyPose = frames.reduce((best, frame) => {
              const energy = frame.reduce((s, kp) => s + Math.abs(kp.x) + Math.abs(kp.y), 0);
              const bestE = best.reduce((s, kp) => s + Math.abs(kp.x) + Math.abs(kp.y), 0);
              return energy > bestE ? frame : best;
            }, frames[0]);

            const move: CombatMove = {
              id: crypto.randomUUID(),
              name: config.name || 'Unnamed Move',
              keyPose,
              frames,
              frameInterval: 80,
              type: config.type,
              damage: config.damage,
              color: config.color,
              createdAt: Date.now(),
            };

            saveMove(move);
            setRecState('saved');
            setTimeout(() => setRecState('idle'), 1500);
            resolve(move);
          };
        }, 1000);
      });
    },
    [keypointsRef],
  );

  const stop = useCallback(() => {
    stopFnRef.current?.();
  }, []);

  return { recState, countdown, start, stop };
}
