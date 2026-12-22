import { useEffect, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import {
  hasAvailableSpin,
  pickSliceIndexFromAngle,
  SPIN_SLICES,
  type SaveData,
  type SpinSlice,
} from '../game/rules';

interface LuckySpinModalProps {
  save: SaveData;
  onSpinStart: () => boolean;
  onTick: () => void;
  onPrizeWon: (slice: SpinSlice) => void;
  onClose: () => void;
}

export function LuckySpinModal({ save, onSpinStart, onTick, onPrizeWon, onClose }: LuckySpinModalProps) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [lastResult, setLastResult] = useState<SpinSlice | null>(null);
  const rotRef = useRef(0);
  const rafRef = useRef(0);
  const lastSliceRef = useRef(-1);

  const canSpin = hasAvailableSpin(save) && !spinning;

  useEffect(() => {
    return () => {
      window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleSpin = () => {
    if (!canSpin) return;
    const ok = onSpinStart();
    if (!ok) return;

    setSpinning(true);
    setLastResult(null);

    const startRot = rotRef.current;
    const extraTurns = 5 + Math.floor(Math.random() * 3);
    const randomOffset = Math.random() * Math.PI * 2;
    const targetRot = startRot + extraTurns * Math.PI * 2 + randomOffset;
    const duration = 3100;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3.6);
      const cur = startRot + (targetRot - startRot) * eased;
      rotRef.current = cur;
      setRotation(cur);

      const sliceIdx = pickSliceIndexFromAngle(cur, SPIN_SLICES.length);
      if (sliceIdx !== lastSliceRef.current) {
        lastSliceRef.current = sliceIdx;
        onTick();
      }

      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        setSpinning(false);
        const winner = SPIN_SLICES[pickSliceIndexFromAngle(cur, SPIN_SLICES.length)];
        setLastResult(winner);
        onPrizeWon(winner);
      }
    };

    rafRef.current = window.requestAnimationFrame(step);
  };

  const count = SPIN_SLICES.length;
  const stepDeg = 360 / count;
  const radius = 126;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
      role="dialog"
      aria-modal="true"
      aria-label="Lucky Spin Wheel"
    >
      <div className="arcade-card modal-pop w-full max-w-md rounded-3xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-slate-900">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-cyan-300" />
            <h2 className="text-2xl font-black tracking-wide text-cyan-300 game-stroke-sm">LUCKY SPIN</h2>
          </div>
          <button
            type="button"
            disabled={spinning}
            onClick={onClose}
            aria-label="Close Lucky Spin"
            className="arcade-btn w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 flex items-center justify-center text-slate-200 cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center gap-4">
          {/* Wheel stage */}
          <div className="relative w-[276px] h-[276px] flex items-center justify-center">
            {/* Top pointer arrow */}
            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[14px] border-r-[14px] border-t-[26px] border-l-transparent border-r-transparent border-t-amber-300 drop-shadow-[0_3px_0_rgba(15,23,42,0.9)]" />

            <svg
              viewBox="-140 -140 280 280"
              className="w-full h-full drop-shadow-[0_10px_24px_rgba(0,0,0,0.5)]"
              style={{ transform: `rotate(${(rotation * 180) / Math.PI}deg)` }}
            >
              <circle cx="0" cy="0" r={radius + 10} fill="#0f172a" stroke="#facc15" strokeWidth="5" />
              {SPIN_SLICES.map((slice, idx) => {
                const startRad = ((idx * stepDeg - 90) * Math.PI) / 180;
                const endRad = (((idx + 1) * stepDeg - 90) * Math.PI) / 180;
                const x1 = Math.cos(startRad) * radius;
                const y1 = Math.sin(startRad) * radius;
                const x2 = Math.cos(endRad) * radius;
                const y2 = Math.sin(endRad) * radius;
                const midDeg = idx * stepDeg + stepDeg / 2;
                return (
                  <g key={slice.id}>
                    <path
                      d={`M 0 0 L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z`}
                      fill={slice.color}
                      stroke="#0f172a"
                      strokeWidth="3"
                    />
                    <g transform={`rotate(${midDeg}) translate(0, -84)`}>
                      <text
                        x="0"
                        y="5"
                        textAnchor="middle"
                        fill={slice.textColor}
                        fontSize={slice.label.length > 4 ? '14' : '18'}
                        fontWeight="900"
                        fontFamily="ui-rounded, 'Trebuchet MS', system-ui, sans-serif"
                      >
                        {slice.label}
                      </text>
                    </g>
                  </g>
                );
              })}
              <circle cx="0" cy="0" r="22" fill="#facc15" stroke="#0f172a" strokeWidth="5" />
              <circle cx="0" cy="0" r="8" fill="#0f172a" />
            </svg>
          </div>

          {lastResult && (
            <div className="px-4 py-2 rounded-xl bg-emerald-500/20 border-2 border-emerald-400 text-emerald-200 font-black text-base text-center">
              {lastResult.kind === 'coins'
                ? `YOU WON +${lastResult.value} COINS!`
                : lastResult.kind === 'freeSpin'
                ? 'YOU WON +1 FREE SPIN!'
                : '2x NEXT WIN COINS UNLOCKED!'}
            </div>
          )}

          <button
            type="button"
            disabled={!canSpin}
            onClick={handleSpin}
            className={`arcade-btn w-full py-3.5 rounded-2xl border-2 font-black text-lg tracking-wide cursor-pointer ${
              canSpin
                ? 'bg-cyan-400 border-cyan-100 text-slate-950 shadow-[0_5px_0_#0e7490]'
                : 'bg-slate-700 border-white/10 text-slate-400 cursor-not-allowed'
            }`}
          >
            {spinning
              ? 'SPINNING...'
              : save.bonusSpins > 0
              ? `SPIN! (${save.bonusSpins} BONUS)`
              : canSpin
              ? 'FREE DAILY SPIN!'
              : 'COME BACK TOMORROW'}
          </button>
        </div>
      </div>
    </div>
  );
}
