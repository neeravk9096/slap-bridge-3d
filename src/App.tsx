import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Flame,
  Gift,
  Music,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { ConfettiBurst } from './components/ConfettiBurst';
import { DailyGiftModal } from './components/DailyGiftModal';
import { LuckySpinModal } from './components/LuckySpinModal';
import { ShopModal } from './components/ShopModal';
import { TitleEmblem } from './components/TitleEmblem';
import { AudioEngine } from './game/audio';
import { SlapBridgeEngine, type CalloutEvent, type HudSnapshot } from './game/engine';
import {
  applySpinSliceReward,
  calculateRoundRewards,
  claimDailyReward,
  consumeSpinAttempt,
  createDefaultSave,
  getDailyStatus,
  hasAvailableSpin,
  loadSave,
  persistSave,
  pickGameOverQuip,
  purchaseOrEquipSkin,
  purchaseUpgrade,
  SWEET_SPOT_MAX,
  SWEET_SPOT_MIN,
  type RoundRewardBreakdown,
  type SaveData,
  type SkinId,
  type SpinSlice,
  type UpgradeId,
} from './game/rules';

type ActiveModal = 'none' | 'shop' | 'daily' | 'spin';

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  round: 1,
  streak: 0,
  themeLabel: 'Sky Clouds',
  botTitle: 'Bouncy Bob',
  botArchetype: 'rookie',
  botIsBoss: false,
  charge: 0,
  isCharging: false,
  shockwaveEnergy: 0,
  playerNearEdge: 0,
  botNearEdge: 0,
  criticalHits: 0,
  cleanDodges: 0,
  roundElapsed: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SlapBridgeEngine | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);

  const chargeFillRef = useRef<HTMLDivElement | null>(null);
  const chargeLabelRef = useRef<HTMLSpanElement | null>(null);
  const energyFillRef = useRef<HTMLDivElement | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const hudModeRef = useRef<HudSnapshot['mode']>('title');
  hudModeRef.current = hud.mode;

  const [modal, setModal] = useState<ActiveModal>('none');
  const modalRef = useRef<ActiveModal>('none');
  modalRef.current = modal;

  const [callout, setCallout] = useState<CalloutEvent | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [roundReward, setRoundReward] = useState<RoundRewardBreakdown | null>(null);
  const [lastRoundCoins, setLastRoundCoins] = useState(0);
  const [gameOverInfo, setGameOverInfo] = useState<{ round: number; quip: string }>({
    round: 1,
    quip: 'SLAPPED INTO ORBIT!',
  });

  const keysHeldRef = useRef<Set<string>>(new Set());
  const btnMoveDirRef = useRef<number>(0);
  const pointerChargeIdRef = useRef<number | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const swipeDirTimeoutRef = useRef<number | null>(null);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      persistSave(next);
      engineRef.current?.syncSave(next);
      return next;
    });
  }, []);

  const syncMoveInput = useCallback(() => {
    const keys = keysHeldRef.current;
    let dir = btnMoveDirRef.current;
    if (dir === 0) {
      const left = keys.has('KeyA') || keys.has('ArrowLeft');
      const right = keys.has('KeyD') || keys.has('ArrowRight');
      dir = (right ? 1 : 0) - (left ? 1 : 0);
    }
    engineRef.current?.setMoveInput(dir);
  }, []);

  const clearAllInputs = useCallback(() => {
    keysHeldRef.current.clear();
    btnMoveDirRef.current = 0;
    pointerChargeIdRef.current = null;
    swipeStartXRef.current = null;
    engineRef.current?.setMoveInput(0);
    engineRef.current?.setCharging(false);
  }, []);

  // Mount Three.js engine once
  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;

    const audio = new AudioEngine(saveRef.current.musicEnabled, saveRef.current.sfxEnabled);
    audioRef.current = audio;

    const engine = new SlapBridgeEngine(mountEl, saveRef.current, audio, {
      onHudUpdate: (snap) => {
        setHud(snap);
        const bodyState =
          snap.mode === 'roundWin' || snap.mode === 'gameover'
            ? 'gameover'
            : snap.mode;
        document.body.dataset.state = bodyState;
      },
      onChargeDomUpdate: (charge, isCharging, energy) => {
        if (chargeFillRef.current) {
          const pct = Math.round(charge * 100);
          chargeFillRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, charge))})`;
          chargeFillRef.current.style.backgroundColor =
            charge >= SWEET_SPOT_MAX
              ? '#ef4444'
              : charge >= SWEET_SPOT_MIN
              ? '#facc15'
              : charge >= 0.42
              ? '#f59e0b'
              : '#4ade80';
          if (chargeLabelRef.current) {
            chargeLabelRef.current.textContent = isCharging
              ? charge >= SWEET_SPOT_MAX
                ? 'MAX POWER!'
                : charge >= SWEET_SPOT_MIN
                ? 'PERFECT ZONE!'
                : `${pct}%`
              : 'HOLD TO SLAP';
          }
        }
        if (energyFillRef.current) {
          energyFillRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, energy / 100))})`;
        }
      },
      onCallout: (ev) => {
        setCallout(ev);
      },
      onRoundWin: ({ round, isBoss, criticalHits, cleanDodges }) => {
        const curSave = saveRef.current;
        const reward = calculateRoundRewards({
          round,
          isBoss,
          criticalHits,
          cleanDodges,
          coinMultLevel: curSave.upgrades.coinMult,
          doubleNextWin: curSave.doubleNextWin,
        });
        setRoundReward(reward);
        setLastRoundCoins((prev) => prev + reward.total);
        if (isBoss) setConfettiKey((k) => k + 1);
        updateSave((prev) => ({
          ...prev,
          coins: prev.coins + reward.total,
          bestRound: Math.max(prev.bestRound, round),
          bestStreak: Math.max(prev.bestStreak, round),
          doubleNextWin: false,
        }));
        audio.playCoin();
      },
      onGameOver: ({ round }) => {
        setGameOverInfo({
          round,
          quip: pickGameOverQuip(round),
        });
        updateSave((prev) => ({
          ...prev,
          bestRound: Math.max(prev.bestRound, round),
        }));
      },
    });
    engineRef.current = engine;

    // Support ?autostart=1 for instant gameplay boot
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      document.body.dataset.state = 'playing';
      setLastRoundCoins(0);
      engine.startNewRun();
    } else {
      document.body.dataset.state = 'title';
      audio.setTrack('menu');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
      if (swipeDirTimeoutRef.current) window.clearTimeout(swipeDirTimeoutRef.current);
    };
  }, [updateSave]);

  // Clear callout shortly after shown
  useEffect(() => {
    if (!callout) return;
    const t = window.setTimeout(() => setCallout((cur) => (cur?.id === callout.id ? null : cur)), 850);
    return () => window.clearTimeout(t);
  }, [callout]);

  const handleStart = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    clearAllInputs();
    audioRef.current?.unlock();
    audioRef.current?.playClick();
    setModal('none');
    setRoundReward(null);
    setLastRoundCoins(0);
    document.body.dataset.state = 'playing';
    engineRef.current?.startNewRun();
  }, [clearAllInputs]);

  const handleNextRound = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    clearAllInputs();
    audioRef.current?.playClick();
    setModal('none');
    setRoundReward(null);
    document.body.dataset.state = 'playing';
    engineRef.current?.startNextRound();
  }, [clearAllInputs]);

  const handleRetry = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    clearAllInputs();
    audioRef.current?.playClick();
    setModal('none');
    setRoundReward(null);
    setLastRoundCoins(0);
    document.body.dataset.state = 'playing';
    engineRef.current?.retryCurrentRun();
  }, [clearAllInputs]);

  const handleTogglePause = useCallback(() => {
    audioRef.current?.playClick();
    if (hudModeRef.current === 'playing') {
      clearAllInputs();
      engineRef.current?.setPaused(true);
    } else if (hudModeRef.current === 'paused') {
      engineRef.current?.setPaused(false);
    }
  }, [clearAllInputs]);

  const handleToggleMusic = useCallback(() => {
    audioRef.current?.unlock();
    updateSave((prev) => {
      const next = !prev.musicEnabled;
      audioRef.current?.setMusicEnabled(next);
      return { ...prev, musicEnabled: next };
    });
  }, [updateSave]);

  const handleToggleSfx = useCallback(() => {
    audioRef.current?.unlock();
    updateSave((prev) => {
      const next = !prev.sfxEnabled;
      audioRef.current?.setSfxEnabled(next);
      return { ...prev, sfxEnabled: next };
    });
  }, [updateSave]);

  // Global keyboard controls + focus loss cleanup
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape' || e.code === 'KeyP')) {
        e.preventDefault();
        return;
      }

      if (e.code === 'KeyM') {
        handleToggleMusic();
        return;
      }

      if (modalRef.current !== 'none') {
        if (e.code === 'Escape') {
          setModal('none');
        }
        return;
      }

      if (hudModeRef.current === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStart();
        }
        return;
      }

      if (hudModeRef.current === 'roundWin') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleNextRound();
        }
        return;
      }

      if (hudModeRef.current === 'gameover') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleRetry();
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        handleTogglePause();
        return;
      }

      if (hudModeRef.current !== 'playing') return;

      if (e.code === 'KeyA' || e.code === 'ArrowLeft' || e.code === 'KeyD' || e.code === 'ArrowRight') {
        e.preventDefault();
        keysHeldRef.current.add(e.code);
        syncMoveInput();
      } else if (e.code === 'Space') {
        e.preventDefault();
        engineRef.current?.setCharging(true);
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
        e.preventDefault();
        engineRef.current?.triggerShockwave();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyA' || e.code === 'ArrowLeft' || e.code === 'KeyD' || e.code === 'ArrowRight') {
        keysHeldRef.current.delete(e.code);
        syncMoveInput();
      } else if (e.code === 'Space') {
        engineRef.current?.setCharging(false);
      }
    };

    const onBlur = () => clearAllInputs();
    const onVis = () => {
      if (document.hidden) clearAllInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [clearAllInputs, handleNextRound, handleRetry, handleStart, handleToggleMusic, handleTogglePause, syncMoveInput]);

  // Canvas pointer hold-to-slap & mobile swipe-to-dodge
  const onStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (hud.mode !== 'playing' || modal !== 'none') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    audioRef.current?.unlock();
    pointerChargeIdRef.current = e.pointerId;
    swipeStartXRef.current = e.clientX;
    engineRef.current?.setCharging(true);
  };

  const onStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerChargeIdRef.current !== e.pointerId || swipeStartXRef.current === null) return;
    const dx = e.clientX - swipeStartXRef.current;
    if (Math.abs(dx) > 36) {
      btnMoveDirRef.current = dx > 0 ? 1 : -1;
      syncMoveInput();
      swipeStartXRef.current = e.clientX;
      if (swipeDirTimeoutRef.current) window.clearTimeout(swipeDirTimeoutRef.current);
      swipeDirTimeoutRef.current = window.setTimeout(() => {
        btnMoveDirRef.current = 0;
        syncMoveInput();
      }, 240);
    }
  };

  const onStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerChargeIdRef.current !== e.pointerId) return;
    pointerChargeIdRef.current = null;
    swipeStartXRef.current = null;
    engineRef.current?.setCharging(false);
  };

  const handleOpenModal = (next: ActiveModal) => {
    audioRef.current?.unlock();
    audioRef.current?.playClick();
    clearAllInputs();
    if (hud.mode === 'playing') {
      engineRef.current?.setPaused(true);
    }
    setModal(next);
  };

  const handleCloseModal = () => {
    audioRef.current?.playClick();
    setModal('none');
  };

  const handleBuyUpgrade = (id: UpgradeId) => {
    const next = purchaseUpgrade(saveRef.current, id);
    if (next !== saveRef.current) {
      updateSave(() => next);
      audioRef.current?.playUpgrade();
    }
  };

  const handleSelectOrBuySkin = (id: SkinId) => {
    const before = saveRef.current;
    const next = purchaseOrEquipSkin(before, id);
    if (next !== before) {
      updateSave(() => next);
      engineRef.current?.setEquippedSkin(id);
      audioRef.current?.playUpgrade();
    }
  };

  const handleResetProgress = () => {
    const fresh = createDefaultSave();
    updateSave(() => fresh);
    engineRef.current?.setEquippedSkin('classic');
    audioRef.current?.setMusicEnabled(true);
    audioRef.current?.setSfxEnabled(true);
    audioRef.current?.playClick();
  };

  const handleClaimDaily = () => {
    const res = claimDailyReward(saveRef.current);
    if (!res) return;
    updateSave(() => res.save);
    audioRef.current?.playUpgrade();
    setConfettiKey((k) => k + 1);
  };

  const handleSpinStart = () => {
    const consumed = consumeSpinAttempt(saveRef.current);
    if (!consumed) return false;
    updateSave(() => consumed.save);
    return true;
  };

  const handleSpinPrize = (slice: SpinSlice) => {
    updateSave((prev) => applySpinSliceReward(prev, slice));
    audioRef.current?.playVictory();
    if (slice.value >= 150 || slice.kind === 'doubleNextWin') {
      setConfettiKey((k) => k + 1);
    }
  };

  const dailyReady = getDailyStatus(save).canClaim;
  const spinReady = hasAvailableSpin(save);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={mountRef}
        data-testid="game-canvas"
        className="absolute inset-0 w-full h-full cursor-pointer"
        onPointerDown={onStagePointerDown}
        onPointerMove={onStagePointerMove}
        onPointerUp={onStagePointerUp}
        onPointerCancel={onStagePointerUp}
      />

      {/* Confetti celebratory overlay */}
      <ConfettiBurst triggerKey={confettiKey} />

      {/* TITLE SCREEN OVERLAY (calm upper negative space + open center fighters) */}
      {hud.mode === 'title' && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-between py-6 px-4 pointer-events-none">
          {/* Top bar badges + Audio toggles */}
          <div className="w-full max-w-4xl flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-900/90 border-2 border-amber-400/70 text-amber-300 font-black tabular-nums text-sm shadow-lg">
                <Coins className="w-4 h-4" />
                <span>{Math.round(save.coins)}</span>
              </div>
              <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-900/90 border-2 border-cyan-400/60 text-cyan-200 font-black tabular-nums text-sm shadow-lg">
                <Trophy className="w-4 h-4 text-amber-300" />
                <span>BEST {save.bestRound}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                type="button"
                onClick={handleToggleMusic}
                aria-label={save.musicEnabled ? 'Mute Music' : 'Enable Music'}
                className={`arcade-btn w-10 h-10 rounded-xl border-2 flex items-center justify-center cursor-pointer ${
                  save.musicEnabled
                    ? 'bg-slate-900/90 border-cyan-300/60 text-cyan-300'
                    : 'bg-slate-900/80 border-white/15 text-slate-500'
                }`}
              >
                <Music className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleToggleSfx}
                aria-label={save.sfxEnabled ? 'Mute SFX' : 'Enable SFX'}
                className={`arcade-btn w-10 h-10 rounded-xl border-2 flex items-center justify-center cursor-pointer ${
                  save.sfxEnabled
                    ? 'bg-slate-900/90 border-amber-300/60 text-amber-300'
                    : 'bg-slate-900/80 border-white/15 text-slate-500'
                }`}
              >
                {save.sfxEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Title Emblem anchored in upper third over sky negative space */}
          <div className="mt-1 mb-auto pt-2 w-full flex justify-center">
            <TitleEmblem />
          </div>

          {/* Bottom-docked primary CTA & compact reward buttons */}
          <div className="flex flex-col items-center gap-3 w-full max-w-md pointer-events-auto">
            <button
              type="button"
              data-start="true"
              onClick={handleStart}
              className="arcade-btn w-full max-w-[260px] py-4 rounded-2xl bg-amber-400 border-[3px] border-slate-950 text-slate-950 font-black text-2xl tracking-wider flex items-center justify-center gap-2.5 cursor-pointer shadow-[0_6px_0_#0f172a]"
            >
              <Play className="w-7 h-7 fill-slate-950" />
              <span>PLAY</span>
            </button>

            <div className="grid grid-cols-3 gap-2.5 w-full">
              <button
                type="button"
                onClick={() => handleOpenModal('shop')}
                className="arcade-btn py-2.5 px-2 rounded-xl bg-slate-900/92 border-2 border-white/20 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_4px_0_rgba(15,23,42,0.9)]"
              >
                <ShoppingBag className="w-4 h-4 text-amber-300" />
                <span>SHOP</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenModal('daily')}
                className="arcade-btn relative py-2.5 px-2 rounded-xl bg-slate-900/92 border-2 border-white/20 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_4px_0_rgba(15,23,42,0.9)]"
              >
                <Gift className="w-4 h-4 text-rose-400" />
                <span>DAILY GIFT</span>
                {dailyReady && (
                  <span
                    className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-slate-950"
                    aria-label="Unclaimed daily gift"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleOpenModal('spin')}
                className="arcade-btn relative py-2.5 px-2 rounded-xl bg-slate-900/92 border-2 border-white/20 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_4px_0_rgba(15,23,42,0.9)]"
              >
                <Sparkles className="w-4 h-4 text-cyan-300" />
                <span>LUCKY SPIN</span>
                {spinReady && (
                  <span
                    className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-slate-950"
                    aria-label="Free spin available"
                  />
                )}
              </button>
            </div>

            <p className="text-xs font-extrabold tracking-wide text-slate-900/85 bg-white/70 px-3 py-1 rounded-full">
              A/D Dodge · Hold Space/Click Slap · E Shockwave
            </p>
          </div>
        </div>
      )}

      {/* IN-GAME HUD */}
      {hud.mode !== 'title' && (
        <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
          {/* Top Row (responsive 2-tier on mobile so nothing clips, single sleek row on desktop) */}
          <div className="w-full flex flex-col gap-1.5 sm:gap-0 sm:flex-row sm:items-start sm:justify-between">
            <div className="w-full flex items-start justify-between gap-2 sm:w-auto sm:contents">
              {/* Top-left: Coins & Streak */}
              <div className="flex items-center gap-1.5 sm:flex-col sm:items-start sm:order-1">
                <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-slate-900/90 border-2 border-amber-400/60 text-amber-300 font-black tabular-nums text-xs sm:text-sm shadow-md">
                  <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span data-testid="hud-coins">{Math.round(save.coins)}</span>
                </div>
                <div className="flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-xl bg-slate-900/88 border border-white/15 text-orange-300 font-extrabold tabular-nums text-[11px] sm:text-xs whitespace-nowrap">
                  <Flame className="w-3.5 h-3.5" />
                  <span>STREAK {hud.streak}</span>
                </div>
                {save.doubleNextWin && (
                  <div className="px-2 py-0.5 rounded-lg bg-rose-600 text-amber-200 font-black text-[10px] tracking-wider border border-amber-200/70 whitespace-nowrap">
                    2X WIN
                  </div>
                )}
              </div>

              {/* Top-right: Utility Icon Buttons */}
              <div className="flex items-center gap-1.5 pointer-events-auto sm:order-3">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleToggleMusic();
                  }}
                  aria-label={save.musicEnabled ? 'Mute Music' : 'Enable Music'}
                  className={`arcade-btn w-8 h-8 sm:w-9 sm:h-9 rounded-xl border-2 flex items-center justify-center cursor-pointer ${
                    save.musicEnabled
                      ? 'bg-slate-900/90 border-cyan-300/50 text-cyan-300'
                      : 'bg-slate-900/80 border-white/15 text-slate-500'
                  }`}
                >
                  <Music className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleToggleSfx();
                  }}
                  aria-label={save.sfxEnabled ? 'Mute SFX' : 'Enable SFX'}
                  className={`arcade-btn w-8 h-8 sm:w-9 sm:h-9 rounded-xl border-2 flex items-center justify-center cursor-pointer ${
                    save.sfxEnabled
                      ? 'bg-slate-900/90 border-amber-300/50 text-amber-300'
                      : 'bg-slate-900/80 border-white/15 text-slate-500'
                  }`}
                >
                  {save.sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleOpenModal('shop');
                  }}
                  aria-label="Open Shop"
                  className="arcade-btn w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-900/90 border-2 border-white/20 text-amber-300 flex items-center justify-center cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleTogglePause();
                  }}
                  aria-label="Pause Game"
                  className="arcade-btn w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-900/90 border-2 border-white/20 text-white flex items-center justify-center cursor-pointer"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Center: Round, Bot Name, Slap Power Meter */}
            <div className="flex flex-col items-center gap-1 w-full max-w-[320px] sm:max-w-[360px] mx-auto sm:flex-1 sm:order-2">
              <div className="flex items-center gap-2 whitespace-nowrap">
                <span className="text-base sm:text-xl font-black tracking-wide text-amber-300 game-stroke-sm tabular-nums whitespace-nowrap">
                  ROUND {hud.round}
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-slate-900/90 border border-white/20 text-white font-extrabold text-[11px] sm:text-xs flex items-center gap-1">
                  {hud.botIsBoss && <Crown className="w-3.5 h-3.5 text-amber-300" />}
                  <span className="truncate max-w-[140px]">{hud.botTitle}</span>
                </span>
              </div>

              {/* Horizontal Slap Power Charge Bar with Glowing Sweet Spot Zone */}
              <div className="relative w-full h-6 rounded-full bg-slate-950/90 border-2 border-white/25 overflow-hidden shadow-lg">
                {/* Sweet spot indicator (72% - 90%) */}
                <div
                  className="absolute top-0 bottom-0 border-x-2 border-amber-200/90 bg-amber-300/25 z-10 pointer-events-none"
                  style={{
                    left: `${SWEET_SPOT_MIN * 100}%`,
                    width: `${(SWEET_SPOT_MAX - SWEET_SPOT_MIN) * 100}%`,
                  }}
                />
                {/* Live power fill bar mutated via ref */}
                <div
                  ref={chargeFillRef}
                  className="absolute inset-y-0 left-0 w-full origin-left"
                  style={{ transform: 'scaleX(0)', backgroundColor: '#4ade80' }}
                />
                <span
                  ref={chargeLabelRef}
                  className="relative z-20 flex items-center justify-center w-full h-full text-[11px] font-black tracking-wider text-white game-stroke-sm"
                >
                  HOLD TO SLAP
                </span>
              </div>

              {/* Shockwave energy strip */}
              <div className="relative w-4/5 h-2 rounded-full bg-slate-950/85 border border-cyan-300/35 overflow-hidden">
                <div
                  ref={energyFillRef}
                  className="absolute inset-y-0 left-0 w-full origin-left bg-cyan-400"
                  style={{ transform: `scaleX(${hud.shockwaveEnergy / 100})` }}
                />
              </div>
            </div>
          </div>

          {/* Floating comic impact callout */}
          {callout && (
            <div
              key={callout.id}
              className="floating-callout fixed left-1/2 top-[28%] z-30 pointer-events-none text-center"
            >
              <div
                className="text-3xl sm:text-4xl font-black tracking-wide game-stroke whitespace-nowrap"
                style={{ color: callout.color }}
              >
                {callout.text}
              </div>
              {callout.subtext && (
                <div className="text-xs font-black tracking-widest text-white game-stroke-sm mt-0.5">
                  {callout.subtext}
                </div>
              )}
            </div>
          )}

          {/* Bottom Duel Controls (Mobile-friendly + Desktop click) */}
          {hud.mode === 'playing' && (
            <div className="w-full flex items-end justify-between gap-3 pb-1">
              {/* Left Thumb Dodge Buttons */}
              <div className="flex items-center gap-2 pointer-events-auto">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Dodge Left"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    btnMoveDirRef.current = -1;
                    syncMoveInput();
                  }}
                  onPointerUp={() => {
                    btnMoveDirRef.current = 0;
                    syncMoveInput();
                  }}
                  onPointerLeave={() => {
                    if (btnMoveDirRef.current === -1) {
                      btnMoveDirRef.current = 0;
                      syncMoveInput();
                    }
                  }}
                  onPointerCancel={() => {
                    btnMoveDirRef.current = 0;
                    syncMoveInput();
                  }}
                  className="arcade-btn w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-900/90 border-2 border-white/25 text-white flex items-center justify-center shadow-[0_4px_0_rgba(15,23,42,0.9)] cursor-pointer active:bg-cyan-500 active:text-slate-950"
                >
                  <ChevronLeft className="w-8 h-8" strokeWidth={3} />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Dodge Right"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    btnMoveDirRef.current = 1;
                    syncMoveInput();
                  }}
                  onPointerUp={() => {
                    btnMoveDirRef.current = 0;
                    syncMoveInput();
                  }}
                  onPointerLeave={() => {
                    if (btnMoveDirRef.current === 1) {
                      btnMoveDirRef.current = 0;
                      syncMoveInput();
                    }
                  }}
                  onPointerCancel={() => {
                    btnMoveDirRef.current = 0;
                    syncMoveInput();
                  }}
                  className="arcade-btn w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-900/90 border-2 border-white/25 text-white flex items-center justify-center shadow-[0_4px_0_rgba(15,23,42,0.9)] cursor-pointer active:bg-cyan-500 active:text-slate-950"
                >
                  <ChevronRight className="w-8 h-8" strokeWidth={3} />
                </button>
              </div>

              {/* Center theme hint badge */}
              <div className="hidden sm:flex items-center px-3 py-1 rounded-full bg-slate-900/80 border border-white/15 text-[11px] font-extrabold text-slate-200 tracking-wide">
                {hud.themeLabel.toUpperCase()}
              </div>

              {/* Right Thumb Action Buttons: Shockwave + Hold To Slap */}
              <div className="flex items-end gap-2 pointer-events-auto">
                <button
                  type="button"
                  tabIndex={-1}
                  disabled={hud.shockwaveEnergy < 100}
                  aria-label="Shockwave Punch"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.currentTarget.blur();
                    engineRef.current?.triggerShockwave();
                  }}
                  className={`arcade-btn px-3 h-14 sm:h-16 rounded-2xl border-2 font-black text-xs flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                    hud.shockwaveEnergy >= 100
                      ? 'bg-cyan-400 border-cyan-100 text-slate-950 shadow-[0_4px_0_#0e7490]'
                      : 'bg-slate-900/75 border-white/15 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Zap className="w-5 h-5" />
                  <span className="tabular-nums">{hud.shockwaveEnergy >= 100 ? 'BLAST!' : `${hud.shockwaveEnergy}%`}</span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Hold to Slap"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    audioRef.current?.unlock();
                    engineRef.current?.setCharging(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    engineRef.current?.setCharging(false);
                  }}
                  onPointerLeave={() => engineRef.current?.setCharging(false)}
                  onPointerCancel={() => engineRef.current?.setCharging(false)}
                  className="arcade-btn px-5 sm:px-7 h-16 sm:h-20 rounded-2xl bg-amber-400 border-[3px] border-slate-950 text-slate-950 font-black text-sm sm:text-base tracking-wide shadow-[0_5px_0_#0f172a] cursor-pointer"
                >
                  HOLD TO
                  <br />
                  SLAP
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.mode === 'paused' && modal === 'none' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/70"
          role="dialog"
          aria-modal="true"
          aria-label="Paused"
        >
          <div className="arcade-card modal-pop w-full max-w-xs rounded-3xl p-6 text-center space-y-4">
            <h2 className="text-3xl font-black text-white game-stroke-sm">PAUSED</h2>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleTogglePause}
                className="arcade-btn w-full py-3 rounded-2xl bg-amber-400 border-2 border-amber-100 text-slate-950 font-black text-base cursor-pointer"
              >
                RESUME
              </button>
              <button
                type="button"
                onClick={handleRetry}
                className="arcade-btn w-full py-3 rounded-2xl bg-cyan-500 border-2 border-cyan-200 text-slate-950 font-black text-base cursor-pointer"
              >
                RESTART
              </button>
              <button
                type="button"
                onClick={() => {
                  audioRef.current?.playClick();
                  engineRef.current?.returnToTitle();
                }}
                className="arcade-btn w-full py-2.5 rounded-2xl bg-slate-800 border-2 border-white/15 text-slate-200 font-black text-sm cursor-pointer"
              >
                TITLE SCREEN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ROUND WIN OVERLAY */}
      {hud.mode === 'roundWin' && modal === 'none' && roundReward && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/65"
          role="dialog"
          aria-modal="true"
          aria-label="Round Win"
        >
          <div className="arcade-card modal-pop w-full max-w-sm rounded-3xl p-6 text-center space-y-4">
            <div>
              <div className="text-xs font-black tracking-widest text-cyan-300 uppercase">
                Round {hud.round} Clear
              </div>
              <h2 className="text-4xl font-black text-amber-300 game-stroke mt-0.5">KNOCKOUT!</h2>
            </div>

            <div className="rounded-2xl bg-slate-800/90 border border-white/10 p-3.5 space-y-1.5 text-sm">
              <div className="flex justify-between font-bold text-slate-200 tabular-nums">
                <span>Knockout + Wave Bonus</span>
                <span className="text-amber-300">+{roundReward.baseKo + roundReward.waveBonus}</span>
              </div>
              {roundReward.criticalBonus > 0 && (
                <div className="flex justify-between font-bold text-yellow-200 tabular-nums">
                  <span>Critical Slaps</span>
                  <span>+{roundReward.criticalBonus}</span>
                </div>
              )}
              {roundReward.dodgeBonus > 0 && (
                <div className="flex justify-between font-bold text-emerald-300 tabular-nums">
                  <span>Clean Dodges</span>
                  <span>+{roundReward.dodgeBonus}</span>
                </div>
              )}
              {roundReward.bossBonus > 0 && (
                <div className="flex justify-between font-bold text-fuchsia-300 tabular-nums">
                  <span>Giant Boss Bonus</span>
                  <span>+{roundReward.bossBonus}</span>
                </div>
              )}
              {roundReward.multiplier > 1.001 && (
                <div className="flex justify-between font-bold text-cyan-300 tabular-nums">
                  <span>{roundReward.doubleBuffApplied ? 'Multiplier + 2x Buff' : 'Coin Multiplier'}</span>
                  <span>x{roundReward.multiplier.toFixed(1)}</span>
                </div>
              )}
              <div className="pt-2 border-t border-white/10 flex justify-between items-center font-black text-lg text-amber-300 tabular-nums">
                <span>TOTAL EARNED</span>
                <span className="flex items-center gap-1">
                  <Coins className="w-5 h-5" />+{roundReward.total}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleOpenModal('shop')}
                className="arcade-btn py-3.5 rounded-2xl bg-slate-800 border-2 border-white/20 text-white font-black text-base flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 text-amber-300" />
                <span>SHOP</span>
              </button>
              <button
                type="button"
                data-start="true"
                onClick={handleNextRound}
                className="arcade-btn py-3.5 rounded-2xl bg-emerald-400 border-2 border-emerald-100 text-slate-950 font-black text-base cursor-pointer shadow-[0_4px_0_#047857]"
              >
                NEXT ROUND
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER OVERLAY */}
      {hud.mode === 'gameover' && modal === 'none' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/75"
          role="dialog"
          aria-modal="true"
          aria-label="Game Over"
        >
          <div className="arcade-card modal-pop w-full max-w-sm rounded-3xl p-6 text-center space-y-4">
            <div>
              <h2 className="text-3xl font-black text-rose-400 game-stroke">{gameOverInfo.quip}</h2>
              <p className="text-xs font-extrabold tracking-widest text-slate-300 mt-1 uppercase">
                Knocked off the bridge!
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-slate-800/90 border border-white/10 p-3">
                <div className="text-[10px] font-black text-slate-400 uppercase">Round</div>
                <div className="text-2xl font-black text-white tabular-nums">{gameOverInfo.round}</div>
              </div>
              <div className="rounded-2xl bg-slate-800/90 border border-white/10 p-3">
                <div className="text-[10px] font-black text-slate-400 uppercase">Best</div>
                <div className="text-2xl font-black text-cyan-300 tabular-nums">{save.bestRound}</div>
              </div>
              <div className="rounded-2xl bg-slate-800/90 border border-white/10 p-3">
                <div className="text-[10px] font-black text-slate-400 uppercase">Coins</div>
                <div className="text-2xl font-black text-amber-300 tabular-nums">+{lastRoundCoins}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleOpenModal('shop')}
                className="arcade-btn py-3.5 rounded-2xl bg-slate-800 border-2 border-white/20 text-white font-black text-base flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 text-amber-300" />
                <span>SHOP</span>
              </button>
              <button
                type="button"
                data-start="true"
                onClick={handleRetry}
                className="arcade-btn py-3.5 rounded-2xl bg-amber-400 border-2 border-amber-100 text-slate-950 font-black text-base flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_4px_0_#b45309]"
              >
                <RotateCcw className="w-4 h-4" strokeWidth={3} />
                <span>RETRY</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      {modal === 'shop' && (
        <ShopModal
          save={save}
          onClose={handleCloseModal}
          onBuyUpgrade={handleBuyUpgrade}
          onSelectOrBuySkin={handleSelectOrBuySkin}
          onResetProgress={handleResetProgress}
        />
      )}
      {modal === 'daily' && (
        <DailyGiftModal save={save} onClaim={handleClaimDaily} onClose={handleCloseModal} />
      )}
      {modal === 'spin' && (
        <LuckySpinModal
          save={save}
          onSpinStart={handleSpinStart}
          onTick={() => audioRef.current?.playWheelTick()}
          onPrizeWon={handleSpinPrize}
          onClose={handleCloseModal}
        />
      )}
    </div>
  );
}
