import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { NormalizedKeypoint } from '../types';

// Neutral standing pose in normalised space (hip centre = 0,0; scale = hip-to-shoulder)
const STANDING_POSE: NormalizedKeypoint[] = [
  { x:  0.00, y: -2.10, z: 0, score: 1 }, // 0  nose
  { x: -0.12, y: -2.25, z: 0, score: 1 }, // 1  left eye
  { x:  0.12, y: -2.25, z: 0, score: 1 }, // 2  right eye
  { x: -0.22, y: -2.18, z: 0, score: 1 }, // 3  left ear
  { x:  0.22, y: -2.18, z: 0, score: 1 }, // 4  right ear
  { x: -0.50, y: -1.00, z: 0, score: 1 }, // 5  left shoulder
  { x:  0.50, y: -1.00, z: 0, score: 1 }, // 6  right shoulder
  { x: -0.65, y: -0.30, z: 0, score: 1 }, // 7  left elbow
  { x:  0.65, y: -0.30, z: 0, score: 1 }, // 8  right elbow
  { x: -0.60, y:  0.45, z: 0, score: 1 }, // 9  left wrist
  { x:  0.60, y:  0.45, z: 0, score: 1 }, // 10 right wrist
  { x: -0.30, y:  0.00, z: 0, score: 1 }, // 11 left hip
  { x:  0.30, y:  0.00, z: 0, score: 1 }, // 12 right hip
  { x: -0.32, y:  0.80, z: 0, score: 1 }, // 13 left knee
  { x:  0.32, y:  0.80, z: 0, score: 1 }, // 14 right knee
  { x: -0.32, y:  1.65, z: 0, score: 1 }, // 15 left ankle
  { x:  0.32, y:  1.65, z: 0, score: 1 }, // 16 right ankle
];

const BONES: [number, number][] = [
  [5, 6],
  [5, 7], [7, 9],
  [6, 8], [8, 10],
  [5, 11], [6, 12],
  [11, 12],
  [11, 13], [13, 15],
  [12, 14], [14, 16],
];
const NUM_KP = 17;
const TO_FIRST_MS = 350;
const HOLD_MS = 500;
const TO_LIVE_MS = 350;

type AnimState =
  | { phase: 'live' }
  | { phase: 'to-first'; from: NormalizedKeypoint[]; frames: NormalizedKeypoint[][]; fi: number; start: number; color: string }
  | { phase: 'playing'; frames: NormalizedKeypoint[][]; fi: number; start: number; color: string }
  | { phase: 'holding'; pose: NormalizedKeypoint[]; start: number; color: string }
  | { phase: 'to-live'; from: NormalizedKeypoint[]; to: NormalizedKeypoint[]; start: number };

export interface FigureTarget {
  keyPose: NormalizedKeypoint[];
  frames?: NormalizedKeypoint[][];
  frameInterval?: number;
  color: string;
}

interface Props {
  live?: NormalizedKeypoint[];   // omit to show a static standing figure
  target: FigureTarget | null;
  onAnimDone?: () => void;
}

function easeInOut(t: number) {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function lerpPose(a: NormalizedKeypoint[], b: NormalizedKeypoint[], t: number, ease = true): NormalizedKeypoint[] {
  const et = ease ? easeInOut(Math.min(Math.max(t, 0), 1)) : Math.min(Math.max(t, 0), 1);
  return Array.from({ length: NUM_KP }, (_, i) => ({
    x: lerp(a[i]?.x ?? 0, b[i]?.x ?? 0, et),
    y: lerp(a[i]?.y ?? 0, b[i]?.y ?? 0, et),
    z: lerp(a[i]?.z ?? 0, b[i]?.z ?? 0, et),
    score: Math.max(a[i]?.score ?? 0, b[i]?.score ?? 0),
  }));
}

export function FigureCanvas({ live, target, onAnimDone }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const liveRef = useRef<NormalizedKeypoint[]>(live ?? STANDING_POSE);
  const animRef = useRef<AnimState>({ phase: 'live' });
  const onDoneRef = useRef(onAnimDone);

  liveRef.current = live ?? STANDING_POSE;
  onDoneRef.current = onAnimDone;

  useEffect(() => {
    if (!target) return;
    const from = liveRef.current.length >= NUM_KP ? [...liveRef.current] : target.keyPose;
    const frames = target.frames && target.frames.length > 0 ? target.frames : [target.keyPose];
    const fi = target.frameInterval ?? 80;
    animRef.current = { phase: 'to-first', from, frames, fi, start: performance.now(), color: target.color };
  }, [target]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x08080f);
    scene.fog = new THREE.Fog(0x08080f, 8, 20);

    const w = container.clientWidth || 400;
    const h = container.clientHeight || 600;
    const camera = new THREE.PerspectiveCamera(58, w / h, 0.1, 50);
    camera.position.set(0, 0.6, 5.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2;
    controls.maxDistance = 12;
    controls.target.set(0, 0, 0);
    controls.update();

    const ro = new ResizeObserver(() => {
      const nw = container.clientWidth, nh = container.clientHeight;
      if (nw === 0 || nh === 0) return;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    const key = new THREE.DirectionalLight(0xffffff, 1.3);
    key.position.set(2, 4, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x4466ff, 0.5);
    rim.position.set(-3, 1, -3);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0xff2244, 0.15);
    fill.position.set(0, -2, 2);
    scene.add(fill);

    const grid = new THREE.GridHelper(6, 10, 0x1a1a33, 0x111122);
    grid.position.y = -1.5;
    scene.add(grid);

    const figureGroup = new THREE.Group();
    scene.add(figureGroup);

    const sphereGeo = new THREE.SphereGeometry(0.055, 10, 10);
    const headGeo = new THREE.SphereGeometry(0.115, 12, 12);
    const matBase = { shininess: 90, specular: new THREE.Color(0x888888) };
    const jointMat = new THREE.MeshPhongMaterial({ color: 0x22ff88, ...matBase });
    const headMat  = new THREE.MeshPhongMaterial({ color: 0x22ff88, ...matBase });
    const boneMat  = new THREE.LineBasicMaterial({ color: 0x22ff88, linewidth: 2 });

    const joints: THREE.Mesh[] = Array.from({ length: NUM_KP }, (_, i) => {
      const m = new THREE.Mesh(i === 0 ? headGeo : sphereGeo, i === 0 ? headMat : jointMat.clone());
      m.visible = false;
      figureGroup.add(m);
      return m;
    });

    const bonePosArr = new Float32Array(BONES.length * 6);
    const boneGeo = new THREE.BufferGeometry();
    boneGeo.setAttribute('position', new THREE.BufferAttribute(bonePosArr, 3));
    const boneLines = new THREE.LineSegments(boneGeo, boneMat);
    figureGroup.add(boneLines);

    function setColor(hex: string) {
      const c = new THREE.Color(hex);
      jointMat.color = c;
      headMat.color = c;
      boneMat.color = c;
      joints.forEach(j => { (j.material as THREE.MeshPhongMaterial).color = c; });
    }

    function applyPose(kps: NormalizedKeypoint[]) {
      joints.forEach((mesh, i) => {
        const kp = kps[i];
        if (!kp || (kp.score ?? 0) < 0.12) { mesh.visible = false; return; }
        mesh.visible = true;
        mesh.position.set(kp.x, -kp.y, kp.z ?? 0);
      });
      BONES.forEach(([a, b], i) => {
        const kpA = kps[a], kpB = kps[b];
        const base = i * 6;
        if (kpA && kpB && (kpA.score ?? 0) > 0.12 && (kpB.score ?? 0) > 0.12) {
          bonePosArr[base]   = kpA.x; bonePosArr[base+1] = -kpA.y; bonePosArr[base+2] = kpA.z ?? 0;
          bonePosArr[base+3] = kpB.x; bonePosArr[base+4] = -kpB.y; bonePosArr[base+5] = kpB.z ?? 0;
        } else {
          for (let j = 0; j < 6; j++) bonePosArr[base + j] = 0;
        }
      });
      boneGeo.attributes.position.needsUpdate = true;
    }

    let rafId: number;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      controls.update();

      const anim = animRef.current;
      let pose: NormalizedKeypoint[] = liveRef.current;

      if (anim.phase === 'live') {
        pose = liveRef.current;
        setColor('#22ff88');

      } else if (anim.phase === 'to-first') {
        const t = (now - anim.start) / TO_FIRST_MS;
        pose = lerpPose(anim.from, anim.frames[0], t);
        setColor(anim.color);
        if (t >= 1) {
          animRef.current = { phase: 'playing', frames: anim.frames, fi: anim.fi, start: now, color: anim.color };
        }

      } else if (anim.phase === 'playing') {
        const rawIdx = (now - anim.start) / anim.fi;
        setColor(anim.color);
        if (anim.frames.length < 2 || rawIdx >= anim.frames.length - 1) {
          pose = anim.frames[anim.frames.length - 1];
          animRef.current = { phase: 'holding', pose, start: now, color: anim.color };
        } else {
          const fi = Math.floor(rawIdx);
          pose = lerpPose(anim.frames[fi], anim.frames[fi + 1], rawIdx - fi, false);
        }

      } else if (anim.phase === 'holding') {
        pose = anim.pose;
        setColor(anim.color);
        if (now - anim.start > HOLD_MS) {
          const snap = liveRef.current.length >= NUM_KP ? [...liveRef.current] : anim.pose;
          animRef.current = { phase: 'to-live', from: anim.pose, to: snap, start: now };
          onDoneRef.current?.();
        }

      } else {
        const t = (now - anim.start) / TO_LIVE_MS;
        pose = lerpPose(anim.from, anim.to, t);
        setColor('#22ff88');
        if (t >= 1) animRef.current = { phase: 'live' };
      }

      if (pose.length >= NUM_KP) applyPose(pose);
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      boneGeo.dispose();
      sphereGeo.dispose();
      headGeo.dispose();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={mountRef} style={{ width: '100%', height: '100%', touchAction: 'none' }} />;
}
