import { useState } from 'react';
import { Check, Coins, RotateCcw, Shield, Sparkles, Timer, X, Zap } from 'lucide-react';
import {
  getUpgradeCost,
  SKIN_DEFS,
  UPGRADE_DEFS,
  type SaveData,
  type SkinId,
  type UpgradeId,
} from '../game/rules';

interface ShopModalProps {
  save: SaveData;
  onClose: () => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  onSelectOrBuySkin: (id: SkinId) => void;
  onResetProgress: () => void;
}

const UPGRADE_ICON = {
  power: Zap,
  chargeSpeed: Timer,
  grip: Shield,
  coinMult: Coins,
} as const;

export function ShopModal({
  save,
  onClose,
  onBuyUpgrade,
  onSelectOrBuySkin,
  onResetProgress,
}: ShopModalProps) {
  const [tab, setTab] = useState<'upgrades' | 'skins'>('upgrades');
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
      role="dialog"
      aria-modal="true"
      aria-label="Shop"
    >
      <div className="arcade-card modal-pop w-full max-w-lg rounded-3xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-slate-900">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-black tracking-wide text-amber-300 game-stroke-sm">SHOP</h2>
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-amber-400/40 text-amber-300 font-black tabular-nums text-sm">
              <Coins className="w-4 h-4" />
              <span>{Math.round(save.coins)}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Shop"
            className="arcade-btn w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 flex items-center justify-center text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-2 px-5 pt-4">
          <button
            type="button"
            onClick={() => setTab('upgrades')}
            className={`arcade-btn py-2.5 rounded-xl font-black text-sm tracking-wide cursor-pointer border-2 ${
              tab === 'upgrades'
                ? 'bg-cyan-500 text-slate-950 border-cyan-200'
                : 'bg-slate-800 text-slate-300 border-white/10 hover:text-white'
            }`}
          >
            UPGRADES
          </button>
          <button
            type="button"
            onClick={() => setTab('skins')}
            className={`arcade-btn py-2.5 rounded-xl font-black text-sm tracking-wide cursor-pointer border-2 flex items-center justify-center gap-1.5 ${
              tab === 'skins'
                ? 'bg-amber-400 text-slate-950 border-amber-100'
                : 'bg-slate-800 text-slate-300 border-white/10 hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>GLOVE SKINS</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-3 flex-1">
          {tab === 'upgrades' ? (
            UPGRADE_DEFS.map((u) => {
              const Icon = UPGRADE_ICON[u.id];
              const level = save.upgrades[u.id];
              const cost = getUpgradeCost(u.id, level);
              const isMax = cost === null;
              const canAfford = cost !== null && save.coins >= cost;
              return (
                <div
                  key={u.id}
                  className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-800/90 border border-white/10"
                >
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border-2 border-slate-950/60"
                    style={{ backgroundColor: u.accentColor }}
                  >
                    <Icon className="w-6 h-6 text-slate-950" strokeWidth={2.6} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-white text-base truncate">{u.name}</span>
                      <span className="text-xs font-extrabold text-cyan-300 tabular-nums">
                        LV {level}/{u.maxLevel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5">{u.shortDesc}</p>
                    <div className="flex gap-1 mt-2">
                      {Array.from({ length: u.maxLevel }).map((_, i) => (
                        <span
                          key={i}
                          className="h-2 flex-1 rounded-full"
                          style={{
                            backgroundColor: i < level ? u.accentColor : 'rgba(15,23,42,0.8)',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isMax || !canAfford}
                    onClick={() => onBuyUpgrade(u.id)}
                    aria-label={`Upgrade ${u.name}`}
                    className={`arcade-btn px-3.5 py-2.5 rounded-xl font-black text-sm tabular-nums shrink-0 border-2 flex items-center gap-1.5 min-w-[88px] justify-center cursor-pointer ${
                      isMax
                        ? 'bg-emerald-900/60 border-emerald-400/40 text-emerald-300 cursor-default'
                        : canAfford
                        ? 'bg-amber-400 border-amber-100 text-slate-950'
                        : 'bg-slate-700/80 border-white/10 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {isMax ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>MAX</span>
                      </>
                    ) : (
                      <>
                        <Coins className="w-3.5 h-3.5" />
                        <span>{cost}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })
          ) : (
            SKIN_DEFS.map((skin) => {
              const owned = save.ownedSkins.includes(skin.id);
              const equipped = save.equippedSkin === skin.id;
              const canAfford = save.coins >= skin.cost;
              return (
                <div
                  key={skin.id}
                  className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 ${
                    equipped
                      ? 'bg-slate-800 border-amber-400'
                      : 'bg-slate-800/85 border-white/10'
                  }`}
                >
                  <div
                    className="w-12 h-12 rounded-xl shrink-0 border-2 border-slate-950/70 shadow-inner"
                    style={{ background: skin.swatchGradient }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-black text-white text-base truncate">{skin.name}</div>
                    <p className="text-xs text-slate-300 mt-0.5">{skin.desc}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!owned && !canAfford}
                    onClick={() => onSelectOrBuySkin(skin.id)}
                    aria-label={equipped ? `${skin.name} equipped` : owned ? `Equip ${skin.name}` : `Buy ${skin.name}`}
                    className={`arcade-btn px-3.5 py-2.5 rounded-xl font-black text-sm tabular-nums shrink-0 border-2 flex items-center gap-1.5 min-w-[96px] justify-center cursor-pointer ${
                      equipped
                        ? 'bg-emerald-400 border-emerald-100 text-slate-950'
                        : owned
                        ? 'bg-cyan-500 border-cyan-200 text-slate-950'
                        : canAfford
                        ? 'bg-amber-400 border-amber-100 text-slate-950'
                        : 'bg-slate-700/80 border-white/10 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>ON</span>
                      </>
                    ) : owned ? (
                      <span>EQUIP</span>
                    ) : (
                      <>
                        <Coins className="w-3.5 h-3.5" />
                        <span>{skin.cost}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer with subtle reset confirmation */}
        <div className="px-5 py-3 border-t border-white/10 bg-slate-900/95 flex items-center justify-between gap-2">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-xs font-bold text-slate-400 hover:text-rose-400 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Progress</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-rose-300">Clear all saved progress?</span>
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-black cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1 rounded-lg bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
          <span className="text-[11px] font-bold text-slate-400 tabular-nums">
            {save.doubleNextWin ? '2X NEXT WIN ACTIVE' : `Best Round ${save.bestRound}`}
          </span>
        </div>
      </div>
    </div>
  );
}
