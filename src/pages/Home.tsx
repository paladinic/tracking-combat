import type { Page } from '../types';
import { getMoves } from '../lib/storage';

interface Props {
  onNav: (p: Page) => void;
}

export function Home({ onNav }: Props) {
  const moveCount = getMoves().length;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-10 bg-arena-bg p-8">
      {/* Title */}
      <div className="text-center">
        <div className="text-6xl font-mono font-black tracking-widest text-white mb-2"
          style={{ textShadow: '0 0 40px #ff2244, 0 0 80px #ff224488' }}>
          COMBAT
        </div>
        <div className="text-6xl font-mono font-black tracking-widest"
          style={{ color: '#4488ff', textShadow: '0 0 40px #4488ff, 0 0 80px #4488ff88' }}>
          STUDIO
        </div>
        <p className="text-gray-500 font-mono mt-4 text-sm">
          Record your moves. Fight with your body.
        </p>
      </div>

      {/* Stats bar */}
      <div className="font-mono text-gray-400 text-sm border border-arena-border rounded px-6 py-2 bg-arena-panel">
        {moveCount === 0
          ? 'No moves recorded yet — visit the Studio'
          : `${moveCount} move${moveCount !== 1 ? 's' : ''} in your arsenal`}
      </div>

      {/* Buttons */}
      <div className="flex flex-col gap-4 w-full max-w-xs sm:flex-row sm:max-w-none sm:flex-wrap sm:justify-center">
        <button
          onClick={() => onNav('studio')}
          className="group relative px-10 py-5 font-mono font-bold text-lg tracking-widest rounded-lg overflow-hidden transition-all hover:scale-105"
          style={{ border: '2px solid #4488ff', color: '#4488ff' }}
        >
          <span className="absolute inset-0 opacity-0 group-hover:opacity-10 bg-blue-400 transition-opacity" />
          ENTER STUDIO
          <div className="text-xs font-normal text-gray-500 mt-1">Record combat moves</div>
        </button>

        <button
          onClick={() => onNav('arena')}
          className="group relative px-10 py-5 font-mono font-bold text-lg tracking-widest rounded-lg overflow-hidden transition-all hover:scale-105"
          style={{ border: '2px solid #ff2244', color: '#ff2244' }}
          disabled={moveCount === 0}
        >
          <span className="absolute inset-0 opacity-0 group-hover:opacity-10 bg-red-400 transition-opacity" />
          ENTER ARENA
          <div className="text-xs font-normal text-gray-500 mt-1">
            {moveCount === 0 ? 'Record moves first' : 'Fight with your moves'}
          </div>
        </button>

        <button
          onClick={() => onNav('practice')}
          className="group relative px-10 py-5 font-mono font-bold text-lg tracking-widest rounded-lg overflow-hidden transition-all hover:scale-105"
          style={{ border: '2px solid #22ff88', color: '#22ff88' }}
          disabled={moveCount === 0}
        >
          <span className="absolute inset-0 opacity-0 group-hover:opacity-10 bg-green-400 transition-opacity" />
          PRACTICE DOJO
          <div className="text-xs font-normal text-gray-500 mt-1">
            {moveCount === 0 ? 'Record moves first' : '3-D figure training'}
          </div>
        </button>
      </div>

      {/* Instructions */}
      <div className="max-w-md text-center font-mono text-xs text-gray-600 leading-relaxed">
        <p>1. Go to <span className="text-blue-400">Studio</span> — stand in front of camera and record your combat moves.</p>
        <p className="mt-2">2. Open the <span className="text-green-400">Practice Dojo</span> — a 3-D stick figure mirrors your live pose and animates your recorded moves.</p>
        <p className="mt-2">3. Enter the <span className="text-red-400">Arena</span> — perform your moves in front of the camera to fight the enemy.</p>
      </div>
    </div>
  );
}
