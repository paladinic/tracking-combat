import { useRef } from 'react';

interface Props {
  totalFrames: number;
  frameInterval: number;
  startFrac: number;
  endFrac: number;
  onChange: (start: number, end: number) => void;
}

const MIN_GAP = 0.04;

export function TrimSlider({ totalFrames, frameInterval, startFrac, endFrac, onChange }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);

  function toFrac(clientX: number) {
    if (!trackRef.current) return 0;
    const { left, width } = trackRef.current.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - left) / width));
  }

  function handleProps(which: 'start' | 'end') {
    return {
      onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
        e.currentTarget.setPointerCapture(e.pointerId);
        e.stopPropagation();
      },
      onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const f = toFrac(e.clientX);
        if (which === 'start') onChange(Math.min(f, endFrac - MIN_GAP), endFrac);
        else onChange(startFrac, Math.max(f, startFrac + MIN_GAP));
      },
      onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      },
    };
  }

  const totalMs = totalFrames * frameInterval;
  const fmt = (f: number) => ((f * totalMs) / 1000).toFixed(1) + 's';

  const ticks = Math.min(totalFrames, 48);

  return (
    <div className="select-none px-4 pt-2 pb-1">
      <div className="flex justify-between font-mono text-xs mb-1.5">
        <span className="text-gray-500">TRIM</span>
        <span style={{ color: '#22ff88' }}>
          {fmt(startFrac)} — {fmt(endFrac)}
          <span className="text-gray-600"> / {fmt(1)}</span>
        </span>
      </div>

      <div
        ref={trackRef}
        className="relative rounded"
        style={{ height: 32, background: '#0d1117' }}
      >
        {/* Dimmed outer regions */}
        <div
          className="absolute inset-y-0 left-0 rounded-l"
          style={{ width: `${startFrac * 100}%`, background: '#0d1117cc' }}
        />
        <div
          className="absolute inset-y-0 right-0 rounded-r"
          style={{ width: `${(1 - endFrac) * 100}%`, background: '#0d1117cc' }}
        />

        {/* Active region highlight */}
        <div
          className="absolute inset-y-0"
          style={{
            left: `${startFrac * 100}%`,
            right: `${(1 - endFrac) * 100}%`,
            background: '#22ff8818',
          }}
        />

        {/* Frame ticks */}
        {Array.from({ length: ticks }, (_, i) => {
          const pct = ticks > 1 ? (i / (ticks - 1)) * 100 : 0;
          const active = pct / 100 >= startFrac && pct / 100 <= endFrac;
          return (
            <div
              key={i}
              className="absolute top-2 bottom-2 w-px pointer-events-none"
              style={{
                left: `${pct}%`,
                background: active ? '#22ff8840' : '#22ff8810',
              }}
            />
          );
        })}

        {/* Start handle */}
        <div
          className="absolute inset-y-0 z-10"
          style={{
            left: `${startFrac * 100}%`,
            transform: 'translateX(-50%)',
            width: 28,
            touchAction: 'none',
            cursor: 'ew-resize',
          }}
          {...handleProps('start')}
        >
          <div
            className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-2 rounded"
            style={{ background: '#22ff88', boxShadow: '0 0 6px #22ff8880' }}
          />
        </div>

        {/* End handle */}
        <div
          className="absolute inset-y-0 z-10"
          style={{
            left: `${endFrac * 100}%`,
            transform: 'translateX(-50%)',
            width: 28,
            touchAction: 'none',
            cursor: 'ew-resize',
          }}
          {...handleProps('end')}
        >
          <div
            className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-2 rounded"
            style={{ background: '#22ff88', boxShadow: '0 0 6px #22ff8880' }}
          />
        </div>
      </div>
    </div>
  );
}
