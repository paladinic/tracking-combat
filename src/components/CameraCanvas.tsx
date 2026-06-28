import { useEffect, useRef } from 'react';

interface Props {
  videoRef: React.RefObject<HTMLVideoElement>;
  mirror?: boolean;
  style?: React.CSSProperties;
  className?: string;
}

/**
 * Draws the video element's frames onto a 2D canvas.
 * This bypasses browser GPU-compositing bugs that can cause <video>
 * to appear grey even when readyState=4 and paused=false.
 */
export function CameraCanvas({ videoRef, mirror = false, style, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let rafId: number;
    let lastDraw = 0;
    const INTERVAL = 50; // 20 fps cap — 60 fps was burning CPU for no visible benefit

    const draw = (time: number) => {
      if (time - lastDraw >= INTERVAL) {
        const video = videoRef.current;
        if (video && video.readyState >= 2 && video.videoWidth > 0) {
          if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
          }
          const ctx = canvas.getContext('2d');
          if (ctx) {
            if (mirror) {
              ctx.save();
              ctx.translate(canvas.width, 0);
              ctx.scale(-1, 1);
            }
            ctx.drawImage(video, 0, 0);
            if (mirror) ctx.restore();
          }
        }
        lastDraw = time;
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [videoRef, mirror]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ display: 'block', ...style }}
    />
  );
}
