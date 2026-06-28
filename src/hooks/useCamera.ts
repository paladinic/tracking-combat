import { useEffect, useRef, useState } from 'react';

export const VIDEO_W = 640;
export const VIDEO_H = 480;

export interface CameraDebug {
  phase: string;
  readyState: number;
  hasSrc: boolean;
  paused: boolean;
  error: string | null;
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [debug, setDebug] = useState<CameraDebug>({
    phase: 'init', readyState: 0, hasSrc: false, paused: true, error: null,
  });

  const snap = (phase: string, extra?: Partial<CameraDebug>) => {
    const v = videoRef.current;
    setDebug({
      phase,
      readyState: v?.readyState ?? -1,
      hasSrc: !!v?.srcObject,
      paused: v?.paused ?? true,
      error: null,
      ...extra,
    });
  };

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;

    snap('requesting');

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        });

        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }

        const video = videoRef.current;
        if (!video) { stream.getTracks().forEach(t => t.stop()); snap('no-ref'); return; }

        snap('got-stream');
        video.srcObject = stream;
        snap('src-set');

        try {
          await video.play();
          snap('playing');
          if (!cancelled) setIsReady(true);
        } catch (playErr) {
          const msg = playErr instanceof Error ? playErr.message : String(playErr);
          snap('play-failed', { error: msg });
          // still mark ready so UI unblocks — autoPlay attr may start it
          if (!cancelled) setIsReady(true);
        }
      } catch (camErr) {
        const msg = camErr instanceof Error ? camErr.message : String(camErr);
        snap('cam-denied', { error: msg });
        if (!cancelled) setError(msg);
      }
    })();

    return () => {
      cancelled = true;
      stream?.getTracks().forEach(t => t.stop());
      const v = videoRef.current;
      if (v) v.srcObject = null;
    };
  }, []);

  return { videoRef, isReady, error, debug };
}
