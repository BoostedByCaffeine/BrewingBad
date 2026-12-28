import React from 'react';
import { STEREO_STATIONS } from '../game/data/upgrades';
import type { BeanId, GameSnapshot, ReagentId, StationId, StereoStationId } from '../game/types';
import { SvgIcon } from './IconSprite';

interface HUDControllerProps {
  snap: GameSnapshot;
  recipesOpen: boolean;
  consoleCollapsed: boolean;
  onToggleConsoleCollapsed: () => void;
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
  onToggleFloorboardStash: () => void;
  onAnswerBurnerPhone: () => void;
  onApplyLowPreset: () => void;
  onDismissLowFps: () => void;
}

const STAGE_ELEMENTS: Record<number, { atomic: string; symbol: string }> = {
  1: { atomic: '35', symbol: 'Br' },
  2: { atomic: '56', symbol: 'Ba' },
  3: { atomic: '29', symbol: 'Cu' },
  4: { atomic: '79', symbol: 'Au' },
};

export function HUDController({
  snap,
  recipesOpen,
  consoleCollapsed,
  onToggleConsoleCollapsed,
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
  onToggleFloorboardStash,
  onAnswerBurnerPhone,
  onApplyLowPreset,
  onDismissLowFps,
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

  const showBoilerPopup = snap.boilerActive || snap.cup.burntSludge;
  const showDeaHeat = snap.stageId >= 3 || snap.deaHeat > 0;
  const deaColor =
    snap.deaHeat >= 75
      ? '#EF4444'
      : snap.deaHeat >= 50
        ? '#F97316'
        : snap.deaHeat >= 25
          ? '#F59E0B'
          : '#10B981';

  const hasBlueUnlocked = snap.unlockedItems.includes('blue_syrup');
  const hasRicinUnlocked = snap.unlockedItems.includes('ricin_amon');
  const showStashButton =
    hasBlueUnlocked || snap.hankSpotCheckRemaining > 0 || snap.stageId >= 3 || snap.blueSyrupStashed;
  const urgentStash = snap.hankSpotCheckRemaining > 0 && !snap.blueSyrupStashed;

  const stageElem = STAGE_ELEMENTS[snap.stageId] ?? STAGE_ELEMENTS[1];

  const reagentIcon =
    snap.selectedReagent === 'blue_syrup'
      ? 'ico-blue-crystal'
      : snap.selectedReagent === 'ricin_amon'
        ? 'ico-sparkle'
        : 'ico-chili-p';
  const reagentColor =
    snap.selectedReagent === 'blue_syrup'
      ? 'text-[#00E5FF]'
      : snap.selectedReagent === 'ricin_amon'
        ? 'text-[#F59E0B]'
        : 'text-[#EF4444]';

  const cupSummary = snap.cup.burntSludge
    ? 'SLUDGE'
    : snap.cup.brewed
      ? `${snap.cup.brewTempC.toFixed(1)}C`
      : snap.boilerActive
        ? 'HEATING'
        : snap.cup.bean
          ? 'DOSED'
          : 'EMPTY';

  // Build tactile Bean Deck items (no native <select>)
  const beanDeck: { id: BeanId; label: string; qty: number }[] = [
    { id: 'bulk_roast', label: 'Bulk', qty: snap.inventory.bulk_roast },
  ];
  if (snap.unlockedItems.includes('cartel_reserve')) {
    beanDeck.push({ id: 'cartel_reserve', label: 'Cartel', qty: snap.inventory.cartel_reserve });
  }
  if (snap.unlockedItems.includes('madrigal_origin')) {
    beanDeck.push({ id: 'madrigal_origin', label: 'Madrigal', qty: snap.inventory.madrigal_origin });
  }

  // Build tactile Apothecary Reagent Vial Deck (no native <select>)
  const reagentDeck: { id: ReagentId; label: string; qty?: number; accent: string; stashed?: boolean }[] = [
    { id: 'chili_p', label: 'Chili-P', qty: snap.inventory.chili_p, accent: '#EF4444' },
  ];
  if (hasBlueUnlocked) {
    reagentDeck.push({
      id: 'blue_syrup',
      label: snap.blueSyrupStashed ? 'Blue [X]' : 'Blue',
      qty: snap.inventory.blue_syrup,
      accent: '#00E5FF',
      stashed: snap.blueSyrupStashed,
    });
  }
  if (hasRicinUnlocked) {
    reagentDeck.push({ id: 'ricin_amon', label: 'Ricin', qty: snap.inventory.ricin_amon, accent: '#F59E0B' });
  }
  reagentDeck.push({ id: 'none', label: 'Pure', accent: '#9CA3AF' });

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3">
      {/* === TOP PERIMETER INSTRUMENT RAIL === */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Periodic Element Territory Instrument */}
        <div
          className="lab-instrument rounded-sm pointer-events-auto flex items-stretch min-w-[274px] max-w-[310px] overflow-hidden"
          onPointerDown={stopProp}
        >
          {/* Periodic Stage Element Badge */}
          <div className="periodic-tile w-[52px] shrink-0 flex flex-col items-center justify-center px-1 py-1.5 relative border-r border-white/25">
            <span className="font-mono-tech text-[9px] font-bold text-white/80 leading-none self-start">
              {stageElem.atomic}
            </span>
            <span className="font-display font-black text-[20px] leading-none text-white tracking-tight mt-0.5">
              {stageElem.symbol}
            </span>
            <span className="font-mono-tech text-[8px] uppercase tracking-widest text-white/75 mt-0.5">
              STG {snap.stageId}
            </span>
          </div>

          {/* Territory Telemetry Body */}
          <div className="flex-1 px-3 py-2 min-w-0">
            <div className="flex items-baseline justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono-tech text-[9px] uppercase tracking-widest text-[#D9A04A] truncate">
                  {snap.freeplayMode ? 'FREEPLAY OPS' : `SHIFT ${String(snap.shiftNumber).padStart(2, '0')}`}
                </div>
                <div className="text-[12px] font-display font-bold text-white leading-tight truncate">
                  {snap.stageName}
                </div>
              </div>
              <div
                className="font-mono-tech text-[17px] font-extrabold text-[#10B981] leading-none shrink-0"
                data-testid="hud-cash"
              >
                ${snap.cash}
              </div>
            </div>

            {/* Brass-ruled Turf Dominance Bar */}
            <div className="mt-1.5">
              <div className="flex items-center justify-between text-[10px] mb-0.5">
                <span className="text-[#9CA3AF] truncate pr-2">vs {snap.rivalName}</span>
                <span className="font-mono-tech font-bold text-[#00E5FF] shrink-0" data-testid="hud-turf">
                  {snap.turfPercent.toFixed(1)}%
                </span>
              </div>
              <div className="h-[5px] bg-white/10 overflow-hidden relative">
                <div
                  className="h-full bg-[#00E5FF] transition-transform duration-200 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.01, Math.min(1, snap.turfPercent / 100))})` }}
                />
              </div>
            </div>

            {/* Compact Monospace Telemetry Strip */}
            <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#D1D5DB] font-mono-tech">
              <span>
                CUPS{' '}
                <strong className="text-white" data-testid="hud-cups">
                  {snap.freeplayMode ? snap.shiftCupsServed : `${snap.shiftCupsServed}/${snap.shiftCupQuota}`}
                </strong>
              </span>
              <span className="text-[#D9A04A] font-bold">{snap.streak}x</span>
              {!snap.freeplayMode && (
                <strong className={snap.shiftTimeLeft <= 25 ? 'text-[#EF4444]' : 'text-white'}>
                  {mins}:{secs}
                </strong>
              )}
            </div>

            {snap.stageId === 1 && (
              <div
                className="mt-1 pt-1 border-t border-white/10 flex items-center justify-between text-[9px] text-[#9CA3AF] font-mono-tech"
                data-testid="hud-rival-status"
              >
                <span>
                  KRAZY{' '}
                  <strong className={snap.krazyPromoActive ? 'text-[#EF4444]' : 'text-[#F59E0B]'}>
                    {snap.krazyQueueLength}
                  </strong>
                </span>
                <span>
                  POACHED <strong className="text-[#00E5FF]">{snap.customersPoached}</strong>
                </span>
                {snap.krazyPromoActive && <span className="font-bold text-[#EF4444]">$1 PROMO</span>}
              </div>
            )}

            {snap.gothicLatteBuffCups > 0 && (
              <div className="mt-1 text-[9px] font-mono-tech font-bold text-[#C084FC]">
                GOTHIC LATTE · {snap.gothicLatteBuffCups} CUPS (+35%)
              </div>
            )}
          </div>
        </div>

        {/* Top-Center: Single Priority Threat Strip OR Subtle 3D Hover Target Readout */}
        <div className="flex flex-col items-center gap-1 max-w-md min-h-[1px]">
          {snap.activeThreatBanner && (
            <div
              className="lab-instrument rounded-sm px-3.5 py-1.5 flex items-center gap-2.5"
              style={{
                borderTopColor: snap.activeThreatBanner.accent,
                borderLeftColor: snap.activeThreatBanner.accent,
                borderLeftWidth: '3px',
              }}
              data-testid="hud-threat-strip"
            >
              <SvgIcon
                id={snap.activeThreatBanner.iconId}
                className="w-4 h-4 shrink-0"
                style={{ color: snap.activeThreatBanner.accent }}
              />
              <div className="flex items-baseline gap-2 min-w-0">
                <span
                  className="text-[11px] font-display font-extrabold uppercase tracking-wider whitespace-nowrap"
                  style={{ color: snap.activeThreatBanner.accent }}
                >
                  {snap.activeThreatBanner.title}
                </span>
                <span className="text-[11px] text-[#E5E7EB] truncate">{snap.activeThreatBanner.detail}</span>
                {typeof snap.activeThreatBanner.remainingSec === 'number' && (
                  <span
                    className="font-mono-tech text-[11px] font-extrabold whitespace-nowrap"
                    style={{ color: snap.activeThreatBanner.accent }}
                  >
                    {snap.activeThreatBanner.remainingSec}s
                  </span>
                )}
              </div>
            </div>
          )}

          {!snap.activeThreatBanner && snap.hoveredLabel && (
            <div className="bg-[#0B1012]/92 border border-[#D9A04A]/45 px-3 py-1 rounded-sm text-[11px] font-mono-tech text-[#F3F4F6] tracking-wide">
              {snap.hoveredLabel}
            </div>
          )}
        </div>

        {/* Top-Right: Brass-Trimmed Utility Rail + Secondary Lab Switches */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto" onPointerDown={stopProp}>
          <div className="lab-instrument rounded-sm p-1 flex items-center gap-0.5">
            <button
              type="button"
              onClick={onToggleRecipes}
              aria-label="Recipes (R)"
              className={`px-2 py-1 rounded-sm text-[11px] font-display font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                recipesOpen
                  ? 'bg-[#0B5D34] text-white border border-[#34D399]/60'
                  : 'text-[#E5E7EB] hover:bg-white/10 border border-transparent'
              }`}
            >
              <SvgIcon id="ico-book" className="w-3.5 h-3.5 text-[#D9A04A]" />
              <span>Recipes</span>
              <span className="font-mono-tech text-[9px] text-white/55">R</span>
            </button>

            <button
              type="button"
              onClick={onOpenPantry}
              aria-label="RV Pantry Drawer (I)"
              className="px-2 py-1 rounded-sm text-[11px] font-display font-semibold text-[#E5E7EB] hover:bg-white/10 border border-transparent flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SvgIcon id="ico-pantry" className="w-3.5 h-3.5 text-[#00E5FF]" />
              <span>Pantry</span>
              <span className="font-mono-tech text-[9px] text-white/55">I</span>
              {snap.lowStockIds.length > 0 && (
                <span className="font-mono-tech text-[10px] font-bold text-[#EF4444]">!</span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenTurfMap}
              aria-label="Turf Map (M)"
              className="px-2 py-1 rounded-sm text-[11px] font-display font-semibold text-[#E5E7EB] hover:bg-white/10 border border-transparent flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SvgIcon id="ico-map" className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Turf</span>
              <span className="font-mono-tech text-[9px] text-white/55">M</span>
            </button>

            <button
              type="button"
              onClick={onOpenFixerShop}
              aria-label="Lab Gear & Companions Shop (F)"
              className="px-2 py-1 rounded-sm text-[11px] font-display font-semibold text-[#E5E7EB] hover:bg-white/10 border border-transparent flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SvgIcon id="ico-store" className="w-3.5 h-3.5 text-[#D9A04A]" />
              <span>Gear</span>
              <span className="font-mono-tech text-[9px] text-white/55">F</span>
            </button>

            <div className="w-px h-4 bg-white/15 mx-0.5" />

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={snap.settings.muted ? 'Unmute Audio' : 'Mute Audio'}
              className="p-1.5 rounded-sm text-[#D1D5DB] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SvgIcon id={snap.settings.muted ? 'ico-mute' : 'ico-volume'} className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              aria-label="Settings"
              className="p-1.5 rounded-sm text-[#D1D5DB] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SvgIcon id="ico-settings" className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFullscreen();
              }}
              aria-label="Toggle Fullscreen"
              className="p-1.5 rounded-sm text-[#D1D5DB] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SvgIcon id="ico-fullscreen" className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause Game (Esc)"
              className="p-1.5 rounded-sm text-[#D1D5DB] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SvgIcon id="ico-pause" className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Secondary Micro-Strip: DEA Heat Gauge + Cab Peek + Stereo Tuner + Zen Console Toggle */}
          <div className="flex items-center gap-1">
            {showDeaHeat && (
              <div
                className="lab-instrument px-2.5 py-1 rounded-sm flex items-center gap-1.5 text-[10px] font-mono-tech"
                style={{ borderTopColor: deaColor }}
                data-testid="hud-dea-heat"
              >
                <SvgIcon id="ico-shield-warning" className="w-3.5 h-3.5 shrink-0" style={{ color: deaColor }} />
                <span className="font-extrabold" style={{ color: deaColor }}>
                  {Math.round(snap.deaHeat)}%
                </span>
                <span className="uppercase tracking-wider text-[#E5E7EB]">{snap.deaTierLabel}</span>
              </div>
            )}

            <button
              type="button"
              onClick={onToggleCabPeek}
              data-testid="toggle-cab-peek"
              className={`lab-instrument px-2 py-1 rounded-sm text-[10px] font-mono-tech uppercase tracking-wide transition-colors cursor-pointer ${
                snap.cabPeekActive
                  ? 'text-[#00E5FF] border-[#00E5FF]/70'
                  : 'text-[#D1D5DB] hover:text-white'
              }`}
              title="Toggle Driver's Cab Windshield Lookout (C)"
            >
              {snap.cabPeekActive ? 'BENCH [C]' : 'CAB [C]'}
            </button>

            <button
              type="button"
              onClick={() => onCycleStereo(nextStation.id)}
              className="lab-instrument px-2 py-1 rounded-sm text-[10px] text-[#D1D5DB] hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Switch Dashboard Stereo Station"
            >
              <SvgIcon id="ico-music" className="w-3 h-3 text-[#D9A04A]" />
              <span className="font-mono-tech text-white">{currentStation.name}</span>
            </button>

            <button
              type="button"
              onClick={onToggleConsoleCollapsed}
              data-testid="toggle-zen-hud"
              className={`lab-instrument px-2 py-1 rounded-sm text-[10px] font-mono-tech uppercase tracking-wide transition-colors cursor-pointer ${
                consoleCollapsed ? 'text-[#00E5FF] border-[#00E5FF]/60' : 'text-[#9CA3AF] hover:text-white'
              }`}
              title="Collapse or expand lower Lab Console (H)"
            >
              {consoleCollapsed ? 'CONSOLE [H]' : 'ZEN [H]'}
            </button>
          </div>
        </div>
      </div>

      {/* === BOTTOM AREA: FPS Watchdog + Contextual Tactical Stack + Boiler Gauge + Industrial Lab Console === */}
      <div className="relative flex flex-col items-center gap-1.5">
        {/* Adaptive FPS Watchdog Toast */}
        {snap.lowFpsWarning && (
          <div
            className="fixed bottom-[106px] left-3 lab-instrument border-t-[#F59E0B] rounded-sm px-3 py-2 pointer-events-auto flex items-center gap-2.5 max-w-sm"
            onPointerDown={stopProp}
            data-testid="low-fps-toast"
          >
            <SvgIcon id="ico-bolt" className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <div className="text-[11px] text-[#E5E7EB] leading-snug">
              Frame rate dipped (<span className="font-mono-tech text-white">{snap.fps} FPS</span>). Switch to{' '}
              <strong className="text-white">Low</strong>?
            </div>
            <button
              type="button"
              onClick={onApplyLowPreset}
              className="px-2.5 py-1 rounded-sm bg-[#0B5D34] hover:bg-[#107845] text-white font-display font-bold text-[10px] uppercase whitespace-nowrap cursor-pointer"
            >
              Low Preset
            </button>
            <button
              type="button"
              onClick={onDismissLowFps}
              aria-label="Dismiss FPS notice"
              className="p-1 text-[#9CA3AF] hover:text-white cursor-pointer"
            >
              <SvgIcon id="ico-close" className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Context-Only Bottom-Right Tactical Triggers (Burner Phone, Floorboard Stash, Express Curb Runner) */}
        {(showStashButton || snap.burnerPhoneRinging || snap.runner.active) && (
          <div
            className={`fixed right-3 flex flex-col items-end gap-1.5 pointer-events-auto transition-all ${
              consoleCollapsed ? 'bottom-[48px]' : 'bottom-[104px]'
            }`}
            onPointerDown={stopProp}
          >
            {snap.burnerPhoneRinging && (
              <button
                type="button"
                onClick={onAnswerBurnerPhone}
                data-testid="tactical-burner-phone"
                className="lab-instrument border-[#EF4444] bg-[#EF4444]/20 hover:bg-[#EF4444]/35 px-3 py-1.5 rounded-sm text-[11px] font-display font-extrabold text-white flex items-center gap-2 cursor-pointer font-mono-tech"
              >
                <SvgIcon id="ico-phone-incoming" className="w-4 h-4 text-[#EF4444]" />
                <span>ANSWER PHONE [B] · {snap.burnerPhoneCountdown}s</span>
              </button>
            )}

            {showStashButton && (
              <button
                type="button"
                onClick={onToggleFloorboardStash}
                data-testid="tactical-floorboard-stash"
                className={`lab-instrument px-3 py-1.5 rounded-sm text-[11px] font-mono-tech font-bold uppercase flex items-center gap-2 cursor-pointer transition-colors ${
                  urgentStash
                    ? 'border-[#EF4444] bg-[#EF4444]/25 hover:bg-[#EF4444]/40 text-white'
                    : snap.blueSyrupStashed
                      ? 'border-[#10B981]/75 text-[#34D399]'
                      : 'text-[#E5E7EB] hover:border-[#00E5FF]/60'
                }`}
              >
                <SvgIcon
                  id="ico-floorboard-hatch"
                  className={`w-4 h-4 ${
                    urgentStash ? 'text-[#EF4444]' : snap.blueSyrupStashed ? 'text-[#10B981]' : 'text-[#00E5FF]'
                  }`}
                />
                <span>
                  {snap.blueSyrupStashed
                    ? 'UNSTASH BLUE [X]'
                    : urgentStash
                      ? 'STASH BLUE NOW [X]'
                      : 'FLOORBOARD STASH [X]'}
                </span>
              </button>
            )}

            {snap.runner.active && (
              <button
                type="button"
                onClick={onServeRunner}
                disabled={!snap.cup.brewed || snap.cup.burntSludge}
                data-testid="tactical-fill-thermos"
                className="lab-instrument border-t-[#00E5FF] border-[#00E5FF]/60 hover:bg-[#00E5FF]/15 disabled:opacity-45 px-3 py-1.5 rounded-sm text-[11px] font-mono-tech font-bold text-[#00E5FF] flex items-center gap-2 cursor-pointer"
              >
                <SvgIcon id="ico-cup" className="w-4 h-4 text-[#00E5FF]" />
                <span>
                  EXPRESS CURB {snap.runner.thermosesFilled}/{snap.runner.thermosesNeeded} · {snap.runner.timeRemaining}s
                </span>
              </button>
            )}
          </div>
        )}

        {/* Contextual Bunsen Thermal Gauge — ONLY mounts when actively heating or burnt */}
        {showBoilerPopup && (
          <div
            className="lab-instrument rounded-sm px-3.5 py-1.5 pointer-events-auto flex items-center gap-3 w-[360px] max-w-[92vw]"
            style={{
              borderTopColor:
                snap.boilerZone === 'danger' || snap.cup.burntSludge
                  ? '#EF4444'
                  : inSweetSpot
                    ? '#10B981'
                    : '#F59E0B',
            }}
            onPointerDown={stopProp}
            data-testid="hud-boiler-popup"
          >
            <SvgIcon
              id="ico-flame"
              className="w-4 h-4 shrink-0"
              style={{
                color:
                  snap.boilerZone === 'danger' || snap.cup.burntSludge
                    ? '#EF4444'
                    : inSweetSpot
                      ? '#00E5FF'
                      : '#F59E0B',
              }}
            />
            <span
              className="font-mono-tech text-xs font-extrabold w-12 text-right"
              style={{
                color:
                  snap.boilerZone === 'danger' || snap.cup.burntSludge
                    ? '#EF4444'
                    : inSweetSpot
                      ? '#10B981'
                      : '#F59E0B',
              }}
            >
              {snap.boilerTempC.toFixed(1)}C
            </span>
            <div className="relative flex-1 h-2.5 bg-white/10 overflow-hidden border border-white/10">
              <div
                className="absolute top-0 bottom-0 bg-[#10B981]/45 border-x border-[#34D399]"
                style={{ left: `${sweetStartPct}%`, width: `${sweetWidthPct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 left-0 transition-transform duration-75 origin-left"
                style={{
                  width: '100%',
                  backgroundColor:
                    snap.boilerZone === 'danger' || snap.cup.burntSludge
                      ? '#EF4444'
                      : inSweetSpot
                        ? '#00E5FF'
                        : '#F59E0B',
                  transform: `scaleX(${tempNorm / 100})`,
                }}
              />
            </div>
            <span
              className={`font-mono-tech text-[10px] font-extrabold uppercase whitespace-nowrap ${
                snap.boilerZone === 'danger' || snap.cup.burntSludge
                  ? 'text-[#EF4444]'
                  : inSweetSpot
                    ? 'text-[#10B981]'
                    : 'text-[#D1D5DB]'
              }`}
            >
              {snap.cup.burntSludge
                ? 'SLUDGE · DUMP'
                : snap.boilerZone === 'danger'
                  ? 'PULL [SPC]!'
                  : inSweetSpot
                    ? 'SWEET SPOT'
                    : `${snap.boilerSweetMin}-${snap.boilerSweetMax}C`}
            </span>
          </div>
        )}

        {/* === LOWER INDUSTRIAL LAB CONSOLE (Collapsible via [H] Zen Mode) === */}
        {consoleCollapsed ? (
          <div
            className="lab-instrument rounded-sm px-2.5 py-1 pointer-events-auto flex items-center gap-2"
            onPointerDown={stopProp}
            data-testid="hud-bottom-dock"
          >
            <button
              type="button"
              onClick={onSmartNextStep}
              data-testid="smart-next-step"
              className="px-2 py-0.5 rounded-sm border border-[#00E5FF]/55 bg-[#00E5FF]/12 text-[10px] font-mono-tech font-bold text-[#00E5FF] cursor-pointer"
            >
              [E] {snap.nextStepLabel}
            </button>
            <button
              type="button"
              onClick={onToggleConsoleCollapsed}
              className="text-[10px] font-mono-tech uppercase text-[#D9A04A] hover:text-white cursor-pointer"
            >
              Expand Bench [H]
            </button>
          </div>
        ) : (
          <div
            className="lab-instrument rounded-sm px-2.5 py-1.5 pointer-events-auto max-w-[1260px] w-fit flex flex-col gap-1.5"
            onPointerDown={stopProp}
            data-testid="hud-bottom-dock"
          >
            {/* Row 1: Bespoke Tactile Bean Deck + Apothecary Reagent Vial Deck (ZERO native <select>) */}
            <div className="flex items-center justify-between gap-3 pb-1 border-b border-white/10">
              {/* Coffee Bean Tactile Switch Bank */}
              <div className="flex items-center gap-1" role="group" aria-label="Select Coffee Bean">
                <span className="font-mono-tech text-[9px] uppercase tracking-widest text-[#D9A04A] mr-1">
                  BEANS
                </span>
                {beanDeck.map((b) => {
                  const active = snap.selectedBean === b.id;
                  const empty = b.qty <= 0;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onSelectIngredient('bean', b.id)}
                      className={`px-2 py-0.5 rounded-sm text-[10px] font-mono-tech transition-colors cursor-pointer flex items-center gap-1.5 border ${
                        active
                          ? 'bg-[#D9A04A]/18 border-[#D9A04A] text-white font-bold'
                          : 'bg-white/4 border-white/10 text-[#9CA3AF] hover:text-white hover:border-white/25'
                      } ${empty ? 'opacity-50' : ''}`}
                    >
                      <span>{b.label}</span>
                      <span className={empty ? 'text-[#EF4444]' : active ? 'text-[#D9A04A]' : 'text-white/60'}>
                        {b.qty}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Apothecary Reagent Vial Deck */}
              <div className="flex items-center gap-1" role="group" aria-label="Select Lab Reagent">
                <span className="font-mono-tech text-[9px] uppercase tracking-widest text-[#00E5FF] mr-1">
                  VIALS [Q]
                </span>
                {reagentDeck.map((r) => {
                  const active = snap.selectedReagent === r.id;
                  const empty = typeof r.qty === 'number' && r.qty <= 0;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onSelectIngredient('reagent', r.id)}
                      className={`px-2 py-0.5 rounded-sm text-[10px] font-mono-tech transition-colors cursor-pointer flex items-center gap-1.5 border ${
                        active
                          ? 'bg-white/12 text-white font-bold'
                          : 'bg-white/4 border-white/10 text-[#9CA3AF] hover:text-white hover:border-white/25'
                      } ${empty || r.stashed ? 'opacity-65' : ''}`}
                      style={
                        active
                          ? { borderColor: r.accent, boxShadow: `inset 0 -2px 0 ${r.accent}` }
                          : undefined
                      }
                    >
                      <span>{r.label}</span>
                      {typeof r.qty === 'number' && (
                        <span style={{ color: empty ? '#EF4444' : active ? r.accent : '#9CA3AF' }}>
                          {r.qty}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Jesse Autonomous Partner Toggle */}
              <button
                type="button"
                onClick={onToggleJesseAutoPrep}
                data-testid="toggle-jesse-autoprep"
                title={`Jesse: ${snap.jesseStatus}${snap.jesseSlowedByJane ? ' (Slowed -50%)' : ''}`}
                className={`px-2 py-0.5 rounded-sm border text-[10px] font-mono-tech uppercase transition-colors cursor-pointer whitespace-nowrap ${
                  snap.jesseAutoPrep
                    ? 'border-[#10B981]/65 bg-[#0B5D34]/45 text-[#E5F6EB] hover:bg-[#0B5D34]/65'
                    : 'border-white/15 bg-white/5 text-[#9CA3AF] hover:text-white'
                }`}
              >
                JESSE: {snap.jesseAutoPrep ? 'AUTO' : 'MAN'}
              </button>
            </div>

            {/* Row 2: 1-5 Brew Sequence Keys + Cup Readout + Smart Next Action */}
            <div className="flex items-center gap-1.5 flex-nowrap justify-center">
              {/* Cup Readout + Recessed Dump */}
              <div className="flex items-center gap-1.5 pr-2 border-r border-white/12 shrink-0">
                <span
                  className={`font-mono-tech text-[10px] font-bold uppercase tracking-wider min-w-[54px] ${
                    snap.cup.burntSludge
                      ? 'text-[#EF4444]'
                      : snap.cup.brewed
                        ? 'text-[#10B981]'
                        : 'text-[#D1D5DB]'
                  }`}
                >
                  {cupSummary}
                </span>
                {snap.cup.reagent !== 'none' && (
                  <SvgIcon
                    id={
                      snap.cup.reagent === 'blue_syrup'
                        ? 'ico-blue-crystal'
                        : snap.cup.reagent === 'ricin_amon'
                          ? 'ico-sparkle'
                          : 'ico-chili-p'
                    }
                    className={`w-3.5 h-3.5 ${
                      snap.cup.reagent === 'blue_syrup'
                        ? 'text-[#00E5FF]'
                        : snap.cup.reagent === 'ricin_amon'
                          ? 'text-[#F59E0B]'
                          : 'text-[#EF4444]'
                    }`}
                  />
                )}
                {snap.cup.edible && <SvgIcon id="ico-cookie" className="w-3.5 h-3.5 text-[#D9A04A]" />}
                <button
                  type="button"
                  onClick={onDumpCup}
                  disabled={!snap.cup.bean && !snap.boilerActive}
                  aria-label="Dump Cup"
                  title="Dump Current Cup"
                  className={`p-1 rounded-sm border disabled:opacity-30 transition-colors cursor-pointer ${
                    snap.nextStepStation === 'dump'
                      ? 'border-[#EF4444] bg-[#EF4444]/25 text-[#FCA5A5]'
                      : 'border-white/12 hover:border-[#EF4444]/60 text-[#9CA3AF] hover:text-[#EF4444]'
                  }`}
                >
                  <SvgIcon id="ico-trash" className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Primary Smart [E] Trigger */}
              <button
                type="button"
                onClick={onSmartNextStep}
                data-testid="smart-next-step"
                className={`px-2.5 py-1.5 rounded-sm border text-[11px] font-mono-tech font-bold transition-colors cursor-pointer whitespace-nowrap max-w-[196px] truncate shrink-0 ${
                  snap.boilerZone === 'danger' || snap.nextStepStation === 'dump'
                    ? 'bg-[#EF4444]/25 border-[#EF4444] text-[#FCA5A5]'
                    : 'bg-[#00E5FF]/14 hover:bg-[#00E5FF]/24 border-[#00E5FF]/65 text-[#00E5FF]'
                }`}
              >
                [E] {snap.nextStepLabel}
              </button>

              {/* Machined Station Keycaps 1-5 + Side */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onUseStation('grinder')}
                  className={`px-2.5 py-1.5 rounded-sm text-[11px] font-display font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    snap.nextStepStation === 'grinder'
                      ? 'bg-[#0B5D34] border border-[#34D399] text-white'
                      : 'lab-keycap text-white'
                  }`}
                >
                  <span className="font-mono-tech text-[9px] text-[#D9A04A]">1</span>
                  <SvgIcon id="ico-coffee-bean" className="w-3.5 h-3.5 text-[#D9A04A]" />
                  <span>Grind</span>
                </button>

                <button
                  type="button"
                  onClick={() => onUseStation('bunsen')}
                  className={`px-2.5 py-1.5 rounded-sm text-[11px] font-display font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    snap.boilerActive
                      ? snap.boilerZone === 'danger'
                        ? 'bg-[#EF4444] text-white border border-[#FCA5A5]'
                        : 'bg-[#00E5FF] text-[#0A0D0E] border border-[#00E5FF]'
                      : snap.nextStepStation === 'bunsen'
                        ? 'bg-[#0B5D34] border border-[#34D399] text-white'
                        : 'lab-keycap text-white'
                  }`}
                >
                  <span
                    className={`font-mono-tech text-[9px] ${
                      snap.boilerActive && snap.boilerZone !== 'danger' ? 'text-[#0A0D0E]' : 'text-[#D9A04A]'
                    }`}
                  >
                    2
                  </span>
                  <SvgIcon
                    id="ico-flame"
                    className={`w-3.5 h-3.5 ${
                      snap.boilerActive && snap.boilerZone !== 'danger' ? 'text-[#0A0D0E]' : 'text-[#00E5FF]'
                    }`}
                  />
                  <span>{snap.boilerActive ? 'Pull [Spc]' : 'Boil'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onUseStation('milk')}
                  className={`px-2.5 py-1.5 rounded-sm text-[11px] font-display font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    snap.nextStepStation === 'milk'
                      ? 'bg-[#0B5D34] border border-[#34D399] text-white'
                      : 'lab-keycap text-white'
                  }`}
                >
                  <span className="font-mono-tech text-[9px] text-[#D9A04A]">3</span>
                  <SvgIcon id="ico-milk" className="w-3.5 h-3.5 text-[#FDE68A]" />
                  <span>Milk</span>
                </button>

                <button
                  type="button"
                  onClick={() => onUseStation('pipette')}
                  className={`px-2.5 py-1.5 rounded-sm text-[11px] font-display font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    snap.nextStepStation === 'pipette'
                      ? 'bg-[#0B5D34] border border-[#34D399] text-white'
                      : 'lab-keycap text-white'
                  }`}
                >
                  <span className="font-mono-tech text-[9px] text-[#D9A04A]">4</span>
                  <SvgIcon id={reagentIcon} className={`w-3.5 h-3.5 ${reagentColor}`} />
                  <span>Drop</span>
                </button>

                <button
                  type="button"
                  onClick={() => onUseStation('edibles')}
                  className={`px-2 py-1.5 rounded-sm text-[11px] font-display font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    snap.nextStepStation === 'edibles'
                      ? 'bg-[#0B5D34] border border-[#34D399] text-white'
                      : 'lab-keycap text-white'
                  }`}
                >
                  <SvgIcon id="ico-cookie" className="w-3.5 h-3.5 text-[#D9A04A]" />
                  <span>Side</span>
                </button>

                <button
                  type="button"
                  onClick={() => onUseStation('window')}
                  className={`px-3 py-1.5 rounded-sm border text-[11px] font-display font-extrabold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    snap.nextStepStation === 'window' || snap.cup.brewed
                      ? 'bg-[#0B5D34] hover:bg-[#107845] border-[#34D399] text-white'
                      : 'lab-keycap text-[#9CA3AF]'
                  }`}
                >
                  <span className="font-mono-tech text-[9px] text-[#00E5FF]">5</span>
                  <SvgIcon id="ico-cup" className="w-3.5 h-3.5 text-[#00E5FF]" />
                  <span>Serve</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
