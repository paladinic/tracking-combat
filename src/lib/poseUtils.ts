import type { Keypoint, NormalizedKeypoint } from '../types';

const SKELETON: [number, number][] = [
  [5, 6],
  [5, 7], [7, 9],
  [6, 8], [8, 10],
  [5, 11], [6, 12],
  [11, 12],
  [11, 13], [13, 15],
  [12, 14], [14, 16],
];

export function normalizePose(keypoints: Keypoint[]): NormalizedKeypoint[] {
  if (keypoints.length < 17) return [];
  const lh = keypoints[11];
  const rh = keypoints[12];
  const ls = keypoints[5];
  const rs = keypoints[6];
  if (!lh || !rh || !ls || !rs) return [];
  if ((lh.score ?? 0) < 0.2 || (rh.score ?? 0) < 0.2) return [];

  const cx = (lh.x + rh.x) / 2;
  const cy = (lh.y + rh.y) / 2;
  const shoulderY = (ls.y + rs.y) / 2;
  const scale = Math.max(Math.abs(cy - shoulderY), 10);

  return keypoints.map(kp => ({
    x: (kp.x - cx) / scale,
    y: (kp.y - cy) / scale,
    z: kp.z,  // already in body-length units from usePoseDetection
    score: kp.score,
  }));
}

export function poseSimilarity(a: NormalizedKeypoint[], b: NormalizedKeypoint[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  const indices = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
  let total = 0;
  let count = 0;
  for (const i of indices) {
    if (i >= a.length || i >= b.length) continue;
    if ((a[i].score ?? 1) < 0.3 || (b[i].score ?? 1) < 0.3) continue;
    const dx = a[i].x - b[i].x;
    const dy = a[i].y - b[i].y;
    total += Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 2);
    count++;
  }
  return count > 0 ? total / count : 0;
}

export function drawPose(
  ctx: CanvasRenderingContext2D,
  keypoints: Keypoint[],
  color = '#00ff88',
  alpha = 1,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';

  for (const [a, b] of SKELETON) {
    const ka = keypoints[a];
    const kb = keypoints[b];
    if (!ka || !kb) continue;
    if ((ka.score ?? 0) < 0.3 || (kb.score ?? 0) < 0.3) continue;
    ctx.beginPath();
    ctx.moveTo(ka.x, ka.y);
    ctx.lineTo(kb.x, kb.y);
    ctx.stroke();
  }

  for (const kp of keypoints) {
    if ((kp.score ?? 0) < 0.3) continue;
    ctx.beginPath();
    ctx.arc(kp.x, kp.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
