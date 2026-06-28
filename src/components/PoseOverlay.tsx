import { useEffect, useRef } from 'react';
import type { Keypoint } from '../types';
import { drawPose } from '../lib/poseUtils';

interface Props {
  keypoints: Keypoint[];
  width: number;
  height: number;
  color?: string;
}

export function PoseOverlay({ keypoints, width, height, color = '#00ff88' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    if (keypoints.length > 0) drawPose(ctx, keypoints, color);
  }, [keypoints, color, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="absolute inset-0 pointer-events-none"
      style={{ width: '100%', height: '100%' }}
    />
  );
}
