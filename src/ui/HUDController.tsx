import React from 'react';
import { STEREO_STATIONS } from '../game/data/upgrades';
import type { GameSnapshot, StationId, StereoStationId } from '../game/types';
import { SvgIcon } from './IconSprite';

interface HUDControllerProps {
  snap: GameSnapshot;
  recipesOpen: boolean;
  onUseStation: (station: StationId) => void;
  onSmartNextStep: () => void;
  onSelectIngredient: (kind: 'bean' | 'water' | 'milk' | 'reagent', value: string) => void;
  onDumpCup: () => void;
  onServeRunner: () => void;
  onToggleRecipes: () => void;
  onOpenPantry: () => void;
  onOpenTurfMap: () => void;
  onOpenFixerShop: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onPause: () => void;
  onCycleStereo: (next: StereoStationId) => void;
  onToggleJesseAutoPrep: () => void;
  onToggleCabPeek: () => void;
}

export function HUDController({
  snap,
  recipesOpen,
  onUseStation,
  onSmartNextStep,
  onSelectIngredient,
  onDumpCup,
  onServeRunner,
  onToggleRecipes,
  onOpenPantry,
  onOpenTurfMap,
  onOpenFixerShop,
  onOpenSettings,
  onToggleMute,
  onToggleFullscreen,
  onPause,
  onCycleStereo,
  onToggleJesseAutoPrep,
  onToggleCabPeek,
}: HUDControllerProps) {
  const stopProp = (e: React.PointerEvent) => e.stopPropagation();

  const currentStationIdx = STEREO_STATIONS.findIndex((s) => s.id === snap.activeStereoStation);
  const currentStation = STEREO_STATIONS[currentStationIdx] ?? STEREO_STATIONS[0];
  const nextStation = STEREO_STATIONS[(currentStationIdx + 1) % STEREO_STATIONS.length];

  const tempNorm = Math.max(0, Math.min(100, ((snap.boilerTempC - 70) / 34) * 100));
  const sweetStartPct = ((snap.boilerSweetMin - 70) / 34) * 100;
  const sweetWidthPct = ((snap.boilerSweetMax - snap.boilerSweetMin) / 34) * 100;
  const inSweetSpot = snap.boilerTempC >= snap.boilerSweetMin && snap.boilerTempC <= snap.boilerSweetMax;

  const mins = Math.floor(snap.shiftTimeLeft / 60);
  const secs = String(snap.shiftTimeLeft % 60).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4">
      {/* TOP PERIMETER BAR — Keeps center 65%+ completely unobstructed */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Cluster: Territory Turf Progress + Cash & Shift Quota */}
        <div
          className="hud-surface rounded-xl px-4 py-3 pointer-events-auto min-w-[300px]"
          onPointerDown={stopProp}
        >
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#9CA3AF] font-display font-semibold">
                Stage {snap.stageId} · {snap.freeplayMode ? 'Freeplay' : `Shift ${snap.shiftNumber}`}
              </div>
              <div className="text-sm font-display font-bold text-white leading-tight">
                {snap.stageName}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] uppercase tracking-wider text-[#9CA3AF] font-display font-semibold">
                Cash
              </div>
              <div
                className="text-xl font-display font-extrabold text-[#10B981] tabular-nums leading-none"
                data-testid="hud-cash"
              >
                ${snap.cash}
              </div>
            </div>
          </div>

          {/* Turf Dominance Meter */}
          <div className="mt-2.5">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#D1D5DB] font-medium">
                Turf vs {snap.rivalName}
              </span>
              <span className="font-display font-bold text-[#00E5FF] tabular-nums" data-testid="hud-turf">
                {snap.turfPercent.toFixed(1)}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#00E5FF] transition-transform duration-200 origin-left"
                style={{ transform: `scaleX(${Math.max(0.01, Math.min(1, snap.turfPercent / 100))})` }}
              />
            </div>
          </div>

          {/* Clean unboxed metadata strip */}
          <div className="mt-2 flex items-center gap-2.5 text-xs text-[#D1D5DB] tabular-nums">
            <span>
              Cups{' '}
              <strong className="text-white" data-testid="hud-cups">
                {snap.freeplayMode ? snap.shiftCupsServed : `${snap.shiftCupsServed}/${snap.shiftCupQuota}`}
              </strong>
            </span>
            <span className="text-white/25">·</span>
            <span>
              Streak <strong className="text-[#F59E0B]">{snap.streak}x</strong>
            </span>
            {!snap.freeplayMode && (
              <>
                <span className="text-white/25">·</span>
                <span>
                  Shift <strong className="text-white">{mins}:{secs}</strong>
                </span>
              </>
            )}
          </div>

          {/* Stage 1 Live Rival Shop War Telemetry (clean unboxed text row) */}
          {snap.stageId === 1 && (
            <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#9CA3AF] tabular-nums" data-testid="hud-rival-status">
              <span>
                Krazy Line <strong className={snap.krazyPromoActive ? 'text-[#EF4444]' : 'text-[#F59E0B]'}>{snap.krazyQueueLength}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span>
                Poached <strong className="text-[#00E5FF]">{snap.customersPoached}</strong>
              </span>
              {snap.krazyPromoActive && (
                <>
                  <span className="text-white/20">·</span>
                  <span className="font-display font-bold uppercase text-[#EF4444]">$1 Promo</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Top-Center Alert Banners (only shown during live events) */}
        <div className="flex flex-col items-center gap-2 max-w-md">
          {snap.tucoBanner && (
            <div className="hud-panel-solid border-[#EF4444] px-4 py-2 rounded-lg text-center">
              <div className="text-xs font-display font-extrabold tracking-wider text-[#EF4444] uppercase flex items-center gap-2">
                <SvgIcon id="ico-bolt" className="w-4 h-4 text-[#EF4444]" />
                <span>{snap.tucoBanner}</span>
              </div>
            </div>
          )}
          {snap.hypeFrenzyRemaining > 0 && (
            <div className="hud-panel-solid border-[#00E5FF] px-4 py-1.5 rounded-lg text-xs font-display font-bold text-[#00E5FF] tabular-nums">
              TIGHT! 2x TIP HYPE FRENZY · {snap.hypeFrenzyRemaining}s
            </div>
          )}
          {snap.boilerDebuffRemaining > 0 && (
            <div className="hud-panel-solid border-[#F59E0B] px-4 py-1.5 rounded-lg text-xs font-display font-bold text-[#F59E0B] tabular-nums">
              CRACKED BUNSEN VALVE (-30% SPEED) · {snap.boilerDebuffRemaining}s
            </div>
          )}
          {snap.hoveredLabel && (
            <div className="bg-[#0A0D0E]/90 border border-white/15 px-3 py-1 rounded text-[11px] font-medium text-[#E5E7EB]">
              {snap.hoveredLabel}
            </div>
          )}
        </div>

        {/* Top-Right Utility Dock & Stereo Switcher */}
        <div
          className="flex flex-col items-end gap-2 pointer-events-auto"
          onPointerDown={stopProp}
        >
          <div className="hud-surface rounded-xl p-1.5 flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleRecipes}
              aria-label="Recipes (R)"
              className={`px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                recipesOpen ? 'bg-[#0B5D34] text-white' : 'text-[#E5E7EB] hover:bg-white/10'
              }`}
            >
              <SvgIcon id="ico-book" className="w-4 h-4 text-[#F59E0B]" />
              <span>Recipes [R]</span>
            </button>

            <button
              type="button"
              onClick={onOpenPantry}
              aria-label="RV Pantry Drawer (I)"
              className="relative px-2.5 py-2 rounded-lg text-xs font-medium text-[#E5E7EB] hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SvgIcon id="ico-pantry" className="w-4 h-4 text-[#00E5FF]" />
              <span>Pantry [I]</span>
              {snap.lowStockIds.length > 0 && (
                <span className="ml-0.5 text-[10px] font-display font-bold text-[#EF4444]">
                  !
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenTurfMap}
              aria-label="Turf Map (M)"
              className="px-2.5 py-2 rounded-lg text-xs font-medium text-[#E5E7EB] hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SvgIcon id="ico-map" className="w-4 h-4 text-[#10B981]" />
              <span>Turf [M]</span>
            </button>

            <button
              type="button"
              onClick={onOpenFixerShop}
              aria-label="Lab Gear & Companions Shop (F)"
              className="px-2.5 py-2 rounded-lg text-xs font-medium text-[#E5E7EB] hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SvgIcon id="ico-store" className="w-4 h-4 text-[#F59E0B]" />
              <span>Gear [F]</span>
            </button>

            <div className="w-px h-5 bg-white/12 mx-0.5" />

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={snap.settings.muted ? 'Unmute Audio' : 'Mute Audio'}
              className="p-2 rounded-lg text-[#D1D5DB] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SvgIcon id={snap.settings.muted ? 'ico-mute' : 'ico-volume'} className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              aria-label="Settings"
              className="p-2 rounded-lg text-[#D1D5DB] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SvgIcon id="ico-settings" className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFullscreen();
              }}
              aria-label="Toggle Fullscreen"
              className="p-2 rounded-lg text-[#D1D5DB] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SvgIcon id="ico-fullscreen" className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause Game (Esc)"
              className="p-2 rounded-lg text-[#D1D5DB] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SvgIcon id="ico-pause" className="w-4 h-4" />
            </button>
          </div>

          {/* Dashboard Stereo Station Switcher + Cab Lookout [C] */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleCabPeek}
              data-testid="toggle-cab-peek"
              className={`hud-surface px-2.5 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                snap.cabPeekActive
                  ? 'border-[#00E5FF] text-[#00E5FF]'
                  : 'text-[#D1D5DB] hover:border-white/30 hover:text-white'
              }`}
              title="Toggle Driver's Cab Windshield Lookout (C)"
            >
              <span>{snap.cabPeekActive ? 'Lab Bench [C]' : 'Cab View [C]'}</span>
            </button>
            <button
              type="button"
              onClick={() => onCycleStereo(nextStation.id)}
              className="hud-surface px-3 py-1.5 rounded-lg text-[11px] text-[#D1D5DB] hover:border-[#00E5FF]/50 flex items-center gap-2 transition-colors cursor-pointer"
              title="Switch Dashboard Stereo Station"
            >
              <SvgIcon id="ico-music" className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span className="font-medium text-white">{currentStation.name}</span>
              <span className="text-[#9CA3AF] tabular-nums">{currentStation.bpm} BPM</span>
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM LAB BENCH CONTROL DOCK — Compact, Centered, Zero Viewport Occlusion */}
      <div className="flex flex-col items-center gap-2">
        {/* Live Street Runner Bulk Order Callout Bar */}
        {snap.runner.active && (
          <div
            className="hud-surface border-[#00E5FF]/60 rounded-lg px-4 py-2 pointer-events-auto flex items-center gap-4"
            onPointerDown={stopProp}
          >
            <div className="text-xs">
              <span className="font-display font-bold text-[#00E5FF]">{snap.runner.name}</span>
              <span className="text-[#D1D5DB] ml-2">
                Bulk Thermos {snap.runner.thermosesFilled}/{snap.runner.thermosesNeeded} · +{snap.runner.turfReward.toFixed(1)}% Turf · {snap.runner.timeRemaining}s
              </span>
            </div>
            <button
              type="button"
              onClick={onServeRunner}
              disabled={!snap.cup.brewed || snap.cup.burntSludge}
              className="px-3 py-1 rounded bg-[#00E5FF] text-[#0A0D0E] disabled:opacity-40 font-display font-bold text-xs cursor-pointer"
            >
              Fill Thermos
            </button>
          </div>
        )}

        {/* Main Workbench Dock */}
        <div
          className="hud-surface rounded-xl px-4 py-2.5 pointer-events-auto w-full max-w-[960px] flex flex-col gap-2"
          onPointerDown={stopProp}
        >
          {/* Row 1: Active Cup Readout + Live Bunsen Thermometer + Dump Cup */}
          <div className="flex items-center justify-between gap-4">
            {/* Cup Step Status */}
            <div className="flex items-center gap-2 text-xs text-[#D1D5DB] flex-wrap">
              <span className="font-display font-bold uppercase tracking-wider text-[11px] text-[#9CA3AF]">
                Active Cup
              </span>
              <span className={snap.cup.bean ? 'text-white font-semibold' : 'text-[#6B7280]'}>
                {snap.cup.bean ? snap.cup.bean.replace('_', ' ') : 'No Grounds'}
              </span>
              <span className="text-white/25">/</span>
              <span
                className={
                  snap.cup.burntSludge
                    ? 'text-[#EF4444] font-bold'
                    : snap.cup.brewed
                      ? 'text-[#10B981] font-semibold'
                      : 'text-[#6B7280]'
                }
              >
                {snap.cup.burntSludge
                  ? 'BURNT SLUDGE'
                  : snap.cup.brewed
                    ? `${snap.cup.brewTempC.toFixed(1)}C Brew`
                    : snap.boilerActive
                      ? 'Boiling...'
                      : 'Unbrewed'}
              </span>
              {snap.cup.milk !== 'none' && (
                <>
                  <span className="text-white/25">/</span>
                  <span className="text-[#FDE68A]">{snap.cup.milk.replace('_', ' ')}</span>
                </>
              )}
              {snap.cup.reagent !== 'none' && (
                <>
                  <span className="text-white/25">/</span>
                  <span
                    className={
                      snap.cup.reagent === 'blue_syrup' ? 'text-[#00E5FF] font-semibold' : 'text-[#EF4444] font-semibold'
                    }
                  >
                    {snap.cup.reagent === 'blue_syrup' ? 'Blue Syrup' : 'Chili-P'} ({snap.cup.reagentDrops}x)
                  </span>
                </>
              )}
              {snap.cup.edible && (
                <>
                  <span className="text-white/25">/</span>
                  <span className="text-[#F59E0B]">+ Side Edible</span>
                </>
              )}
            </div>

            {/* Live Bunsen Thermometer Gauge */}
            <div className="flex items-center gap-2.5 min-w-[230px]">
              <span
                className="text-[11px] font-display font-bold tabular-nums w-12 text-right"
                style={{
                  color:
                    snap.boilerZone === 'danger' || snap.boilerTempC > 100
                      ? '#EF4444'
                      : inSweetSpot
                        ? '#10B981'
                        : '#F59E0B',
                }}
              >
                {snap.boilerTempC.toFixed(1)}C
              </span>
              <div className="relative flex-1 h-2.5 rounded-full bg-white/10 overflow-hidden">
                {/* Sweet spot target window (92-96C or 91-97C with Lilo 3D) */}
                <div
                  className="absolute top-0 bottom-0 bg-[#10B981]/45 border-x border-[#34D399]"
                  style={{ left: `${sweetStartPct}%`, width: `${sweetWidthPct}%` }}
                />
                {/* Current temperature fill */}
                <div
                  className="absolute top-0 bottom-0 left-0 transition-transform duration-75 origin-left"
                  style={{
                    width: '100%',
                    backgroundColor:
                      snap.boilerZone === 'danger' || snap.boilerTempC > 100
                        ? '#EF4444'
                        : inSweetSpot
                          ? '#00E5FF'
                          : '#F59E0B',
                    transform: `scaleX(${tempNorm / 100})`,
                  }}
                />
              </div>
              <span
                className={`text-[10px] whitespace-nowrap ${
                  snap.boilerZone === 'danger'
                    ? 'font-display font-bold text-[#EF4444]'
                    : snap.boilerZone === 'sweet'
                      ? 'font-display font-bold text-[#10B981]'
                      : 'text-[#9CA3AF]'
                }`}
              >
                {snap.boilerZone === 'danger'
                  ? 'PULL NOW!'
                  : snap.boilerZone === 'sweet'
                    ? 'SWEET SPOT'
                    : `${snap.boilerSweetMin}-${snap.boilerSweetMax}C`}
              </span>
            </div>

            {/* Partner Status + Auto-Prep Toggle + Dump Cup */}
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] text-[#D1D5DB] whitespace-nowrap" data-testid="hud-jesse-status">
                Jesse · <strong className="text-[#F59E0B] font-semibold">{snap.jesseStatus}</strong>
              </span>
              <button
                type="button"
                onClick={onToggleJesseAutoPrep}
                data-testid="toggle-jesse-autoprep"
                className={`px-2 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  snap.jesseAutoPrep
                    ? 'border-[#10B981]/50 bg-[#0B5D34]/45 text-[#E5F6EB] hover:bg-[#0B5D34]/65'
                    : 'border-white/15 bg-white/5 text-[#9CA3AF] hover:text-white'
                }`}
              >
                {snap.jesseAutoPrep ? 'Auto-Prep: On' : 'Auto-Prep: Manual'}
              </button>
              <button
                type="button"
                onClick={onDumpCup}
                disabled={!snap.cup.bean && !snap.boilerActive}
                aria-label="Dump Cup"
                className={`px-2.5 py-1.5 rounded-lg border text-xs disabled:opacity-35 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  snap.nextStepStation === 'dump'
                    ? 'border-[#EF4444] bg-[#EF4444]/20 text-[#FCA5A5] font-semibold'
                    : 'border-white/12 hover:border-[#EF4444]/60 text-[#D1D5DB] hover:text-[#EF4444]'
                }`}
              >
                <SvgIcon id="ico-trash" className="w-3.5 h-3.5" />
                <span>Dump Cup</span>
              </button>
            </div>
          </div>

          {/* Row 2: Station Action Buttons (1-5) + Smart [E] Next-Step Button + Quick Loadout */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => onUseStation('grinder')}
                className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  snap.nextStepStation === 'grinder'
                    ? 'bg-[#0B5D34]/75 border-[#34D399] text-white'
                    : 'bg-white/6 hover:bg-white/12 border-white/12 text-white'
                }`}
              >
                <SvgIcon id="ico-coffee-bean" className="w-4 h-4 text-[#F59E0B]" />
                <span>[1] Grind</span>
              </button>

              <button
                type="button"
                onClick={() => onUseStation('bunsen')}
                className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  snap.boilerActive
                    ? snap.boilerZone === 'danger'
                      ? 'bg-[#EF4444] text-white border-[#FCA5A5]'
                      : 'bg-[#00E5FF] text-[#0A0D0E] border-[#00E5FF]'
                    : snap.nextStepStation === 'bunsen'
                      ? 'bg-[#0B5D34]/75 border-[#34D399] text-white'
                      : 'bg-white/6 hover:bg-white/12 border-white/12 text-white'
                }`}
              >
                <SvgIcon
                  id="ico-flame"
                  className={`w-4 h-4 ${
                    snap.boilerActive && snap.boilerZone !== 'danger' ? 'text-[#0A0D0E]' : 'text-[#00E5FF]'
                  }`}
                />
                <span>{snap.boilerActive ? '[Space] Stop Boil' : '[2] Boil'}</span>
              </button>

              <button
                type="button"
                onClick={() => onUseStation('milk')}
                className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  snap.nextStepStation === 'milk'
                    ? 'bg-[#0B5D34]/75 border-[#34D399] text-white'
                    : 'bg-white/6 hover:bg-white/12 border-white/12 text-white'
                }`}
              >
                <SvgIcon id="ico-milk" className="w-4 h-4 text-[#FDE68A]" />
                <span>[3] Milk</span>
              </button>

              <button
                type="button"
                onClick={() => onUseStation('pipette')}
                className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  snap.nextStepStation === 'pipette'
                    ? 'bg-[#0B5D34]/75 border-[#34D399] text-white'
                    : 'bg-white/6 hover:bg-white/12 border-white/12 text-white'
                }`}
              >
                <SvgIcon
                  id={snap.selectedReagent === 'blue_syrup' ? 'ico-blue-crystal' : 'ico-chili-p'}
                  className={`w-4 h-4 ${snap.selectedReagent === 'blue_syrup' ? 'text-[#00E5FF]' : 'text-[#EF4444]'}`}
                />
                <span>[4] Pipette</span>
              </button>

              <button
                type="button"
                onClick={() => onUseStation('edibles')}
                className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  snap.nextStepStation === 'edibles'
                    ? 'bg-[#0B5D34]/75 border-[#34D399] text-white'
                    : 'bg-white/6 hover:bg-white/12 border-white/12 text-white'
                }`}
              >
                <SvgIcon id="ico-cookie" className="w-4 h-4 text-[#F59E0B]" />
                <span>Side</span>
              </button>

              <button
                type="button"
                onClick={() => onUseStation('window')}
                className={`px-4 py-2 rounded-lg border text-xs font-display font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  snap.nextStepStation === 'window' || snap.cup.brewed
                    ? 'bg-[#0B5D34] hover:bg-[#107845] border-[#34D399]/80 text-white'
                    : 'bg-white/6 border-white/12 text-[#9CA3AF]'
                }`}
              >
                <SvgIcon id="ico-cup" className="w-4 h-4 text-[#00E5FF]" />
                <span>[5] Serve</span>
              </button>
            </div>

            {/* Smart [E] Next-Step Trigger + Active Bean / Reagent Quick Loadout */}
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={onSmartNextStep}
                data-testid="smart-next-step"
                className={`px-2.5 py-1.5 rounded-md border font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  snap.boilerZone === 'danger' || snap.nextStepStation === 'dump'
                    ? 'bg-[#EF4444]/25 border-[#EF4444] text-[#FCA5A5]'
                    : 'bg-[#00E5FF]/15 hover:bg-[#00E5FF]/25 border-[#00E5FF]/60 text-[#00E5FF]'
                }`}
              >
                [E] {snap.nextStepLabel}
              </button>

              <select
                aria-label="Select Coffee Bean"
                value={snap.selectedBean}
                onChange={(e) => onSelectIngredient('bean', e.target.value)}
                className="bg-[#12171A] border border-white/15 rounded-md px-2 py-1.5 text-[#E5E7EB] cursor-pointer"
              >
                <option value="bulk_roast">Bulk Roast ({snap.inventory.bulk_roast})</option>
                {snap.unlockedItems.includes('cartel_reserve') && (
                  <option value="cartel_reserve">Cartel Reserve ({snap.inventory.cartel_reserve})</option>
                )}
                {snap.unlockedItems.includes('madrigal_origin') && (
                  <option value="madrigal_origin">Madrigal Pure ({snap.inventory.madrigal_origin})</option>
                )}
              </select>

              <select
                aria-label="Select Lab Reagent"
                value={snap.selectedReagent}
                onChange={(e) => onSelectIngredient('reagent', e.target.value)}
                className="bg-[#12171A] border border-white/15 rounded-md px-2 py-1.5 text-[#E5E7EB] cursor-pointer"
              >
                <option value="chili_p">Chili-P ({snap.inventory.chili_p})</option>
                {snap.unlockedItems.includes('blue_syrup') && (
                  <option value="blue_syrup">Blue Crysta-Syrup ({snap.inventory.blue_syrup})</option>
                )}
                <option value="none">No Reagent</option>
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between text-[10px] text-[#9CA3AF] pt-0.5 border-t border-white/8">
            <span>WASD Move · Right-Drag Look · E Smart Next Step · Space Boil · Q Reagent · 1-5 Stations · C Cab</span>
            <span>Turn Around for Rear Lab · Click Fan, Stereo, or Cab</span>
          </div>
        </div>
      </div>
    </div>
  );
}
