import { useEffect, useState } from 'react';
import { Check, Coins, Gift, X } from 'lucide-react';
import {
  DAILY_REWARDS,
  formatCountdown,
  getDailyStatus,
  msUntilMidnight,
  type SaveData,
} from '../game/rules';

interface DailyGiftModalProps {
  save: SaveData;
  onClaim: () => void;
  onClose: () => void;
}

export function DailyGiftModal({ save, onClaim, onClose }: DailyGiftModalProps) {
  const [countdown, setCountdown] = useState(() => formatCountdown(msUntilMidnight()));
  const status = getDailyStatus(save);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(formatCountdown(msUntilMidnight()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Gift"
    >
      <div className="arcade-card modal-pop w-full max-w-md rounded-3xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-slate-900">
          <div className="flex items-center gap-2.5">
            <Gift className="w-6 h-6 text-amber-300" />
            <h2 className="text-2xl font-black tracking-wide text-amber-300 game-stroke-sm">DAILY GIFT</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Daily Gift"
            className="arcade-btn w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 flex items-center justify-center text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-4 gap-2">
            {DAILY_REWARDS.map((amt, idx) => {
              const isClaimed = status.canClaim ? idx < status.streakDisplay : idx < status.streakDisplay;
              const isToday = status.canClaim && idx === status.nextDayIndex;
              const isDay7 = idx === 6;
              return (
                <div
                  key={idx}
                  className={`rounded-2xl p-2.5 flex flex-col items-center justify-center border-2 text-center ${
                    isDay7 ? 'col-span-2' : ''
                  } ${
                    isToday
                      ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                      : isClaimed
                      ? 'bg-emerald-900/45 border-emerald-400/40 text-emerald-300'
                      : 'bg-slate-800/80 border-white/10 text-slate-300'
                  }`}
                >
                  <span className="text-[11px] font-black tracking-wider opacity-85">DAY {idx + 1}</span>
                  <div className="flex items-center gap-1 mt-1 font-black text-base tabular-nums">
                    {isClaimed ? (
                      <Check className="w-4 h-4 text-emerald-300" />
                    ) : (
                      <Coins className="w-4 h-4 text-amber-300" />
                    )}
                    <span>{amt}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {status.canClaim ? (
            <button
              type="button"
              onClick={onClaim}
              className="arcade-btn w-full py-3.5 rounded-2xl bg-amber-400 border-2 border-amber-100 text-slate-950 font-black text-lg tracking-wide cursor-pointer shadow-[0_5px_0_#b45309]"
            >
              CLAIM +{status.rewardAmount} COINS
            </button>
          ) : (
            <div className="rounded-2xl bg-slate-800 border border-white/10 p-3.5 text-center">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Next Gift In</div>
              <div className="text-2xl font-black text-cyan-300 tabular-nums mt-0.5">{countdown}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
