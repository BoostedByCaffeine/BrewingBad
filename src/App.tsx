import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/GameEngine';
import { isSecretUnlockCodeMatch } from './game/core/devSecretUnlock';
import { SaveManager } from './game/core/SaveManager';
import type {
  FloatingTagEvent,
  GameSnapshot,
  PantryInventory,
  ProjectedBubble,
  SaveDataV1,
  StationId,
  StereoStationId,
} from './game/types';
import { IconSpriteSheet } from './ui/IconSprite';
import { TitleScreen } from './ui/TitleScreen';
import { HUDController } from './ui/HUDController';
import { WorldToScreenOverlay, type WorldOverlayController } from './ui/WorldToScreenOverlay';
import { DialogueOverlay } from './ui/DialogueOverlay';
import { RecipeWindshield } from './ui/RecipeWindshield';
import { PantryDrawer } from './ui/PantryDrawer';
import { TurfMapModal } from './ui/TurfMapModal';
import { FixerShopModal } from './ui/FixerShopModal';
import { DailyManifestModal } from './ui/DailyManifestModal';
import { DevCheatDrawer } from './ui/DevCheatDrawer';
import { CreditsOverlay, PauseModal, SettingsModal } from './ui/OverlayModals';

type ActiveModal = 'none' | 'pantry' | 'turf' | 'shop' | 'settings' | 'dev';

export default function App() {
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const worldOverlayRef = useRef<WorldOverlayController | null>(null);

  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const [bubbles, setBubbles] = useState<ProjectedBubble[]>([]);
  const [floatingTags, setFloatingTags] = useState<FloatingTagEvent[]>([]);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [recipesOpen, setRecipesOpen] = useState(false);
  const [consoleCollapsed, setConsoleCollapsed] = useState(false);
  const [hasSave, setHasSave] = useState(() => SaveManager.hasExistingSave());
  const [initError, setInitError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const activeModalRef = useRef<ActiveModal>('none');
  activeModalRef.current = activeModal;
  const snapRef = useRef<GameSnapshot | null>(null);
  snapRef.current = snap;
  const cheatBufferRef = useRef('');
  const secretUnlockBufRef = useRef('');
  const secretUnlockTsRef = useRef(0);

  const openModal = useCallback((modal: ActiveModal) => {
    setActiveModal(modal);
    engineRef.current?.setModalPauseLock(modal !== 'none');
  }, []);

  const closeModal = useCallback(() => {
    setActiveModal('none');
    engineRef.current?.setModalPauseLock(false);
  }, []);

  // Mount imperative WebGPU GameEngine strictly ONCE inside isolated ref container
  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const engine = new GameEngine(container, {
      onSnapshot: (nextSnap) => {
        setSnap(nextSnap);
        setHasSave(SaveManager.hasExistingSave());
      },
      onProjections: (nextBubbles) => {
        setBubbles(nextBubbles);
      },
      onProjectionTransforms: (nextBubbles) => {
        worldOverlayRef.current?.updateTransforms(nextBubbles);
      },
      onFloatingTag: (tag) => {
        setFloatingTags((prev) => [...prev.slice(-4), tag]);
        window.setTimeout(() => {
          setFloatingTags((prev) => prev.filter((t) => t.id !== tag.id));
        }, 1600);
      },
      onBlueJarTrigger: () => {
        setActiveModal('dev');
        engine.setModalPauseLock(true);
      },
    });
    engineRef.current = engine;

    setInitError(null);
    engine.init().catch((err) => {
      const msg = err instanceof Error ? err.message : String(err);
      setInitError(msg);
      console.error('Brewing Bad renderer initialization error:', err);
    });

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [retryTick]);

  // Desktop Hotkey Hub & Single Modal Stack Esc Handler + HEISENBREW secret cheat buffer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      const engine = engineRef.current;
      const curSnap = snapRef.current;
      if (!engine || !curSnap) return;

      // Secret "HEISENBREW" cheat buffer to open Blue Jar Dev Drawer
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (/[a-zA-Z]/.test(e.key)) {
          cheatBufferRef.current = (cheatBufferRef.current + e.key.toUpperCase()).slice(-10);
          if (cheatBufferRef.current === 'HEISENBREW') {
            cheatBufferRef.current = '';
            openModal('dev');
            return;
          }
        }
        // Concealed salted SHA-256 dev full-unlock check (works on Title, Playing, or Paused; 4s idle reset)
        if (/[a-zA-Z0-9]/.test(e.key)) {
          const now = performance.now();
          if (now - secretUnlockTsRef.current > 4000) {
            secretUnlockBufRef.current = '';
          }
          secretUnlockTsRef.current = now;
          secretUnlockBufRef.current = (secretUnlockBufRef.current + e.key.toUpperCase()).slice(-10);
          if (isSecretUnlockCodeMatch(secretUnlockBufRef.current)) {
            secretUnlockBufRef.current = '';
            engine.devAction('unlock_all_dev');
            return;
          }
        }
      }

      // Title screen start handshake: Enter or Space starts immediately
      if (curSnap.phase === 'title' && activeModalRef.current === 'none') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          engine.startGame(SaveManager.hasExistingSave());
        }
        return;
      }

      // Esc closes active modal stack first, otherwise toggles Pause
      if (e.key === 'Escape') {
        e.preventDefault();
        if (activeModalRef.current !== 'none') {
          closeModal();
        } else if (curSnap.phase === 'playing') {
          engine.setPhase('paused');
        } else if (curSnap.phase === 'paused') {
          engine.setPhase('playing');
        }
        return;
      }

      // Mode A Dialogue advance via Space / Enter
      if (curSnap.dialogueModeA) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          engine.advanceModeADialogue();
        }
        return;
      }

      if (curSnap.phase !== 'playing') return;

      const lower = e.key.toLowerCase();
      if (lower === 'r') {
        setRecipesOpen((prev) => !prev);
      } else if (lower === 'i') {
        openModal(activeModalRef.current === 'pantry' ? 'none' : 'pantry');
      } else if (lower === 'm') {
        openModal(activeModalRef.current === 'turf' ? 'none' : 'turf');
      } else if (lower === 'f') {
        openModal(activeModalRef.current === 'shop' ? 'none' : 'shop');
      } else if (activeModalRef.current === 'none') {
        if (lower === 'c') engine.toggleCabPeek();
        else if (lower === 'h') {
          setConsoleCollapsed((prev) => !prev);
        } else if (lower === 'x') {
          e.preventDefault();
          engine.toggleFloorboardStash();
        } else if (lower === 'b') {
          e.preventDefault();
          engine.answerBurnerPhone();
        } else if (lower === 'e') {
          e.preventDefault();
          engine.executeSmartNextStep();
        } else if (lower === 'q') {
          e.preventDefault();
          engine.cycleReagent();
        } else if (e.key === '1') engine.useStation('grinder', false);
        else if (e.key === '2') engine.useStation('bunsen', false);
        else if (e.key === '3') engine.useStation('milk', false);
        else if (e.key === '4') engine.useStation('pipette', false);
        else if (e.key === '5') engine.useStation('window', false);
        else if (e.key === ' ') {
          e.preventDefault();
          if (curSnap.boilerActive) {
            engine.stopBoilerExtraction();
          } else {
            engine.useStation('bunsen', false);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeModal, openModal]);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0A0D0E]">
      {/* Bundled Zero-Emoji Phosphor Duotone + 6 Custom SVG Sprite Sheet */}
      <IconSpriteSheet />

      {/* Isolated 3D WebGPU Canvas Mount Container (never re-rendered by React HUD updates) */}
      <div ref={canvasContainerRef} className="fixed inset-0 w-full h-full" />

      {/* Native-DPI DOM UI Layers */}
      {snap && snap.phase === 'title' && (
        <TitleScreen
          hasSave={hasSave}
          part1Completed={snap.part1Completed}
          rendererBackend={snap.rendererBackend}
          onStartNew={() => {
            engineRef.current?.devAction('reset_clean');
            engineRef.current?.startGame(false);
          }}
          onContinue={() => engineRef.current?.startGame(true)}
          onOpenSettings={() => openModal('settings')}
          onOpenCredits={() => engineRef.current?.setPhase('credits')}
        />
      )}

      {snap && snap.phase === 'playing' && (
        <>
          <WorldToScreenOverlay ref={worldOverlayRef} bubbles={bubbles} floatingTags={floatingTags} />

          <HUDController
            snap={snap}
            recipesOpen={recipesOpen}
            consoleCollapsed={consoleCollapsed}
            onToggleConsoleCollapsed={() => setConsoleCollapsed((prev) => !prev)}
            onUseStation={(st: StationId) => engineRef.current?.useStation(st)}
            onSmartNextStep={() => engineRef.current?.executeSmartNextStep()}
            onSelectIngredient={(kind, val) => engineRef.current?.selectIngredient(kind, val)}
            onDumpCup={() => engineRef.current?.dumpCup()}
            onServeRunner={() => engineRef.current?.serveStreetRunnerThermos()}
            onToggleRecipes={() => setRecipesOpen((prev) => !prev)}
            onOpenPantry={() => openModal('pantry')}
            onOpenTurfMap={() => openModal('turf')}
            onOpenFixerShop={() => openModal('shop')}
            onOpenSettings={() => openModal('settings')}
            onToggleMute={() => engineRef.current?.updateSettings({ muted: !snap.settings.muted })}
            onToggleFullscreen={handleToggleFullscreen}
            onPause={() => engineRef.current?.setPhase('paused')}
            onCycleStereo={(next: StereoStationId) => engineRef.current?.setStereoStation(next)}
            onToggleJesseAutoPrep={() => engineRef.current?.toggleJesseAutoPrep()}
            onToggleCabPeek={() => engineRef.current?.toggleCabPeek()}
            onToggleFloorboardStash={() => engineRef.current?.toggleFloorboardStash()}
            onAnswerBurnerPhone={() => engineRef.current?.answerBurnerPhone()}
            onApplyLowPreset={() => engineRef.current?.applyLowPresetFromWatchdog()}
            onDismissLowFps={() => engineRef.current?.dismissLowFpsWarning()}
          />

          <RecipeWindshield open={recipesOpen} onClose={() => setRecipesOpen(false)} />

          <DialogueOverlay
            modeA={snap.dialogueModeA}
            modeB={snap.dialogueModeB}
            onAdvanceModeA={() => engineRef.current?.advanceModeADialogue()}
            onSkipTutorial={() => engineRef.current?.skipTutorial()}
          />
        </>
      )}

      {snap && (
        <>
          <PantryDrawer
            open={activeModal === 'pantry'}
            snap={snap}
            onClose={closeModal}
            onRestock={(id: keyof PantryInventory) => engineRef.current?.restockIngredient(id)}
            onToggleFloorboardStash={() => engineRef.current?.toggleFloorboardStash()}
          />

          <TurfMapModal
            open={activeModal === 'turf'}
            snap={snap}
            onClose={closeModal}
            onDriveToStage={(stageId) => engineRef.current?.travelToStage(stageId)}
          />

          <FixerShopModal
            open={activeModal === 'shop'}
            snap={snap}
            onClose={closeModal}
            onBuyUpgrade={(id) => engineRef.current?.purchaseUpgrade(id)}
          />

          <DevCheatDrawer
            open={activeModal === 'dev'}
            snap={snap}
            onClose={closeModal}
            onDevAction={(action, payload) => engineRef.current?.devAction(action, payload)}
            onToggleSetting={(key, val) => engineRef.current?.updateSettings({ [key]: val })}
          />

          <PauseModal
            open={snap.phase === 'paused' && activeModal === 'none'}
            onResume={() => engineRef.current?.setPhase('playing')}
            onOpenSettings={() => openModal('settings')}
            onReturnTitle={() => engineRef.current?.setPhase('title')}
          />

          <SettingsModal
            open={activeModal === 'settings'}
            snap={snap}
            onClose={closeModal}
            onUpdateSettings={(patch: Partial<SaveDataV1['settings']>) => engineRef.current?.updateSettings(patch)}
          />

          <DailyManifestModal
            snap={snap}
            onNextShift={(stageId) => engineRef.current?.startNextShift(stageId)}
            onRollCredits={() => engineRef.current?.setPhase('credits')}
            onEnterFreeplay={() => engineRef.current?.enterFreeplay()}
          />

          <CreditsOverlay
            open={snap.phase === 'credits'}
            onContinueFreeplay={() => engineRef.current?.enterFreeplay()}
            onReturnTitle={() => engineRef.current?.setPhase('title')}
          />
        </>
      )}

      {initError && !snap && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#0A0D0E]">
          <div className="hud-panel-solid rounded-2xl max-w-md w-full p-6 border border-[#EF4444]/40">
            <div className="text-xs font-display font-bold uppercase tracking-widest text-[#EF4444]">
              Graphics Initialization Failed
            </div>
            <h1 className="font-display font-extrabold text-xl text-white mt-1.5">
              Unable to start 3D Lab Renderer
            </h1>
            <p className="text-sm text-[#D1D5DB] mt-2 leading-relaxed">{initError}</p>
            <button
              type="button"
              onClick={() => setRetryTick((n) => n + 1)}
              className="mt-5 w-full py-2.5 px-4 rounded-lg bg-[#0B5D34] hover:bg-[#0f7442] text-white font-display font-bold text-sm uppercase tracking-wider cursor-pointer transition-colors"
            >
              Retry Graphics Init
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
