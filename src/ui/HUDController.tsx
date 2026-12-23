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
  onToggleFloorboardStash: () => void;
  onAnswerBurnerPhone: () => void;
  onApplyLowPreset: () => void;
  onDismissLowFps: () => void;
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
  const showStashButton =
    hasBlueUnlocked || snap.hankSpotCheckRemaining > 0 || snap.stageId >= 3 || snap.blueSyrupStashed;
  const urgentStash = snap.hankSpotCheckRemaining > 0 && !snap.blueSyrupStashed;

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
    ? 'BURNT'
    : snap.cup.brewed
      ? `${snap.cup.brewTempC.toFixed(0)}C`
      : snap.boilerActive
        ? 'Boiling'
        : snap.cup.bean
          ? snap.cup.bean.replace('_', ' ')
          : 'Empty Cup';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3.5">
      {/* TOP PERIMETER BAR — Slim, keeps center 65%+ completely unobstructed */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Compact Card: Territory Turf + Cash & Shift Quota */}
        <div
          className="hud-surface rounded-xl px-3.5 py-2.5 pointer-events-auto min-w-[252px] max-w-[280px]"
          onPointerDown={stopProp}
        >
          <div className="flex items-baseline justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF] font-display font-semibold truncate">
                S{snap.stageId} · {snap.freeplayMode ? 'Freeplay' : `Shift ${snap.shiftNumber}`}
              </div>
              <div className="text-[13px] font-display font-bold text-white leading-tight truncate">
                {snap.stageName}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div
                className="text-lg font-display font-extrabold text-[#10B981] tabular-nums leading-none"
                data-testid="hud-cash"
              >
                ${snap.cash}
              </div>
            </div>
          </div>

          {/* Turf Dominance Meter */}
          <div className="mt-2">
            <div className="flex items-center justify-between text-[10px] mb-1">
              <span className="text-[#D1D5DB] truncate pr-2">vs {snap.rivalName}</span>
              <span className="font-display font-bold text-[#00E5FF] tabular-nums shrink-0" data-testid="hud-turf">
                {snap.turfPercent.toFixed(1)}%
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#00E5FF] transition-transform duration-200 origin-left"
                style={{ transform: `scaleX(${Math.max(0.01, Math.min(1, snap.turfPercent / 100))})` }}
              />
            </div>
          </div>

          {/* Clean metadata row */}
          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#D1D5DB] tabular-nums">
            <span>
              Cups{' '}
              <strong className="text-white" data-testid="hud-cups">
                {snap.freeplayMode ? snap.shiftCupsServed : `${snap.shiftCupsServed}/${snap.shiftCupQuota}`}
              </strong>
            </span>
            <span className="text-white/25">·</span>
            <span>
              <strong className="text-[#F59E0B]">{snap.streak}x</strong>
            </span>
            {!snap.freeplayMode && (
              <>
                <span className="text-white/25">·</span>
                <strong className="text-white">{mins}:{secs}</strong>
              </>
            )}
          </div>

          {snap.stageId === 1 && (
            <div className="mt-1 flex items-center gap-2 text-[10px] text-[#9CA3AF] tabular-nums" data-testid="hud-rival-status">
              <span>
                Krazy <strong className={snap.krazyPromoActive ? 'text-[#EF4444]' : 'text-[#F59E0B]'}>{snap.krazyQueueLength}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span>
                Poached <strong className="text-[#00E5FF]">{snap.customersPoached}</strong>
              </span>
              {snap.krazyPromoActive && (
                <span className="font-display font-bold uppercase text-[#EF4444]">$1 Promo</span>
              )}
            </div>
          )}

          {snap.gothicLatteBuffCups > 0 && (
            <div className="mt-1 text-[10px] font-display font-bold text-[#C084FC] tabular-nums">
              Gothic Latte Art · {snap.gothicLatteBuffCups} cups (+35% tips)
            </div>
          )}
        </div>

        {/* Single Prioritized Top-Center Threat Strip (Never stacks multiple bars) */}
        <div className="flex flex-col items-center gap-1.5 max-w-md min-h-[1px]">
          {snap.activeThreatBanner && (
            <div
              className="hud-panel-solid px-3.5 py-2 rounded-lg flex items-center gap-2.5"
              style={{ borderColor: `${snap.activeThreatBanner.accent}CC` }}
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
                <span className="text-[11px] text-[#E5E7EB] truncate">
                  {snap.activeThreatBanner.detail}
                </span>
                {typeof snap.activeThreatBanner.remainingSec === 'number' && (
                  <span
                    className="text-[11px] font-display font-extrabold tabular-nums whitespace-nowrap"
                    style={{ color: snap.activeThreatBanner.accent }}
                  >
                    {snap.activeThreatBanner.remainingSec}s
                  </span>
                )}
              </div>
            </div>
          )}

          {!snap.activeThreatBanner && snap.hoveredLabel && (
            <div className="bg-[#0A0D0E]/90 border border-white/15 px-3 py-1 rounded text-[11px] font-medium text-[#E5E7EB]">
              {snap.hoveredLabel}
            </div>
          )}
        </div>

        {/* Top-Right Utility Dock + DEA Heat Thermometer + Compact Stereo/Cab */}
        <div
          className="flex flex-col items-end gap-1.5 pointer-events-auto"
          onPointerDown={stopProp}
        >
          <div className="hud-surface rounded-xl p-1 flex items-center gap-0.5">
            <button
              type="button"
              onClick={onToggleRecipes}
              aria-label="Recipes (R)"
              className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                recipesOpen ? 'bg-[#0B5D34] text-white' : 'text-[#E5E7EB] hover:bg-white/10'
              }`}
            >
              <SvgIcon id="ico-book" className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Recipes [R]</span>
            </button>

            <button
              type="button"
              onClick={onOpenPantry}
              aria-label="RV Pantry Drawer (I)"
              className="relative px-2 py-1.5 rounded-lg text-[11px] font-medium text-[#E5E7EB] hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SvgIcon id="ico-pantry" className="w-3.5 h-3.5 text-[#00E5FF]" />
              <span>Pantry [I]</span>
              {snap.lowStockIds.length > 0 && (
                <span className="text-[10px] font-display font-bold text-[#EF4444]">!</span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenTurfMap}
              aria-label="Turf Map (M)"
              className="px-2 py-1.5 rounded-lg text-[11px] font-medium text-[#E5E7EB] hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SvgIcon id="ico-map" className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Turf [M]</span>
            </button>

            <button
              type="button"
              onClick={onOpenFixerShop}
              aria-label="Lab Gear & Companions Shop (F)"
              className="px-2 py-1.5 rounded-lg text-[11px] font-medium text-[#E5E7EB] hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SvgIcon id="ico-store" className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Gear [F]</span>
            </button>

            <div className="w-px h-4 bg-white/12 mx-0.5" />

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={snap.settings.muted ? 'Unmute Audio' : 'Mute Audio'}
              className="p-1.5 rounded-lg text-[#D1D5DB] hover:bg-white/10 transition-colors cursor-pointer"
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
              className="p-1.5 rounded-lg text-[#D1D5DB] hover:bg-white/10 transition-colors cursor-pointer"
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
              className="p-1.5 rounded-lg text-[#D1D5DB] hover:bg-white/10 transition-colors cursor-pointer"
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
              className="p-1.5 rounded-lg text-[#D1D5DB] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SvgIcon id="ico-pause" className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Secondary Row: DEA Heat Thermometer (Stage 3+ or Heat > 0) + Cab + Stereo */}
          <div className="flex items-center gap-1.5">
            {showDeaHeat && (
              <div
                className="hud-surface px-2.5 py-1 rounded-lg flex items-center gap-2 text-[11px] tabular-nums"
                style={{ borderColor: `${deaColor}77` }}
                data-testid="hud-dea-heat"
              >
                <SvgIcon id="ico-shield-warning" className="w-3.5 h-3.5 shrink-0" style={{ color: deaColor }} />
                <span className="font-display font-extrabold" style={{ color: deaColor }}>
                  {Math.round(snap.deaHeat)}%
                </span>
                <span className="font-display font-bold uppercase text-[10px] tracking-wider text-[#E5E7EB]">
                  {snap.deaTierLabel}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={onToggleCabPeek}
              data-testid="toggle-cab-peek"
              className={`hud-surface px-2 py-1 rounded-lg text-[10px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                snap.cabPeekActive
                  ? 'border-[#00E5FF] text-[#00E5FF]'
                  : 'text-[#D1D5DB] hover:border-white/30 hover:text-white'
              }`}
              title="Toggle Driver's Cab Windshield Lookout (C)"
            >
              <span>{snap.cabPeekActive ? 'Bench [C]' : 'Cab [C]'}</span>
            </button>

            <button
              type="button"
              onClick={() => onCycleStereo(nextStation.id)}
              className="hud-surface px-2.5 py-1 rounded-lg text-[10px] text-[#D1D5DB] hover:border-[#00E5FF]/50 flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Switch Dashboard Stereo Station"
            >
              <SvgIcon id="ico-music" className="w-3 h-3 text-[#F59E0B]" />
              <span className="font-medium text-white">{currentStation.name}</span>
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM AREA: Adaptive FPS Toast + Contextual Boiler Popup + Slim Single-Row Bench Dock + Bottom-Right Tactical Triggers */}
      <div className="relative flex flex-col items-center gap-1.5">
        {/* Adaptive FPS Watchdog Toast (bottom-left, non-blocking) */}
        {snap.lowFpsWarning && (
          <div
            className="fixed bottom-[86px] left-3.5 hud-panel-solid border-[#F59E0B]/70 rounded-xl px-3.5 py-2.5 pointer-events-auto flex items-center gap-3 max-w-sm"
            onPointerDown={stopProp}
            data-testid="low-fps-toast"
          >
            <SvgIcon id="ico-bolt" className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <div className="text-[11px] text-[#E5E7EB] leading-snug">
              Frame rate dipped ({snap.fps} FPS). Switch to <strong className="text-white">Low</strong> for smoother brewing?
            </div>
            <button
              type="button"
              onClick={onApplyLowPreset}
              className="px-2.5 py-1 rounded bg-[#0B5D34] hover:bg-[#107845] text-white font-display font-bold text-[10px] uppercase whitespace-nowrap cursor-pointer"
            >
              Switch to Low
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

        {/* Context-Only Bottom-Right Tactical Triggers (Floorboard Stash, Burner Phone, Street Runner) */}
        {(showStashButton || snap.burnerPhoneRinging || snap.runner.active) && (
          <div
            className="fixed bottom-[84px] right-3.5 flex flex-col items-end gap-1.5 pointer-events-auto"
            onPointerDown={stopProp}
          >
            {snap.burnerPhoneRinging && (
              <button
                type="button"
                onClick={onAnswerBurnerPhone}
                data-testid="tactical-burner-phone"
                className="hud-panel-solid border-[#EF4444] bg-[#EF4444]/20 hover:bg-[#EF4444]/35 px-3 py-2 rounded-lg text-xs font-display font-extrabold text-white flex items-center gap-2 cursor-pointer tabular-nums"
              >
                <SvgIcon id="ico-phone-incoming" className="w-4 h-4 text-[#EF4444]" />
                <span>Answer Phone [B] ({snap.burnerPhoneCountdown}s)</span>
              </button>
            )}

            {showStashButton && (
              <button
                type="button"
                onClick={onToggleFloorboardStash}
                data-testid="tactical-floorboard-stash"
                className={`hud-panel-solid px-3 py-2 rounded-lg text-xs font-display font-bold flex items-center gap-2 cursor-pointer transition-colors ${
                  urgentStash
                    ? 'border-[#EF4444] bg-[#EF4444]/25 hover:bg-[#EF4444]/40 text-white'
                    : snap.blueSyrupStashed
                      ? 'border-[#10B981]/70 text-[#34D399] hover:bg-white/10'
                      : 'border-white/15 text-[#E5E7EB] hover:border-[#00E5FF]/60'
                }`}
              >
                <SvgIcon
                  id="ico-floorboard-hatch"
                  className={`w-4 h-4 ${
                    urgentStash ? 'text-[#EF4444]' : snap.blueSyrupStashed ? 'text-[#10B981]' : 'text-[#00E5FF]'
                  }`}
                />
                <span>
                  {snap.blueSyrupStashed ? 'Unstash Blue [X]' : urgentStash ? 'HIDE BLUE NOW [X]' : 'Stash Floorboard [X]'}
                </span>
              </button>
            )}

            {snap.runner.active && (
              <button
                type="button"
                onClick={onServeRunner}
                disabled={!snap.cup.brewed || snap.cup.burntSludge}
                data-testid="tactical-fill-thermos"
                className="hud-panel-solid border-[#00E5FF]/70 hover:bg-[#00E5FF]/15 disabled:opacity-45 px-3 py-2 rounded-lg text-xs font-display font-bold text-[#00E5FF] flex items-center gap-2 cursor-pointer tabular-nums"
              >
                <SvgIcon id="ico-cup" className="w-4 h-4 text-[#00E5FF]" />
                <span>
                  Fill Thermos ({snap.runner.thermosesFilled}/{snap.runner.thermosesNeeded} · {snap.runner.timeRemaining}s)
                </span>
              </button>
            )}
          </div>
        )}

        {/* Contextual Bunsen Thermometer Popup — ONLY appears while boiling or burnt */}
        {showBoilerPopup && (
          <div
            className="hud-panel-solid rounded-lg px-3.5 py-1.5 pointer-events-auto flex items-center gap-3 w-[340px] max-w-[92vw]"
            style={{
              borderColor:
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
              className="text-xs font-display font-extrabold tabular-nums w-11 text-right"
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
            <div className="relative flex-1 h-2.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="absolute top-0 bottom-0 bg-[#10B981]/50 border-x border-[#34D399]"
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
              className={`text-[10px] font-display font-extrabold uppercase whitespace-nowrap ${
                snap.boilerZone === 'danger' || snap.cup.burntSludge
                  ? 'text-[#EF4444]'
                  : inSweetSpot
                    ? 'text-[#10B981]'
                    : 'text-[#D1D5DB]'
              }`}
            >
              {snap.cup.burntSludge
                ? 'BURNT — DUMP'
                : snap.boilerZone === 'danger'
                  ? 'PULL NOW!'
                  : inSweetSpot
                    ? 'SWEET SPOT'
                    : `${snap.boilerSweetMin}-${snap.boilerSweetMax}C`}
            </span>
          </div>
        )}

        {/* Slim Single-Row Contextual Bottom Bench Dock (~48px height, zero footer text wall) */}
        <div
          className="hud-surface rounded-xl px-2.5 py-1.5 pointer-events-auto max-w-[1240px] w-fit flex items-center gap-1.5 flex-nowrap justify-center"
          onPointerDown={stopProp}
          data-testid="hud-bottom-dock"
        >
          {/* Compact Cup Status + Dump */}
          <div className="flex items-center gap-1.5 pr-1.5 border-r border-white/12 shrink-0">
            <span
              className={`text-[10px] font-display font-bold uppercase tracking-wide whitespace-nowrap ${
                snap.cup.burntSludge
                  ? 'text-[#EF4444]'
                  : snap.cup.brewed
                    ? 'text-[#10B981]'
                    : 'text-[#E5E7EB]'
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
            {snap.cup.edible && <SvgIcon id="ico-cookie" className="w-3.5 h-3.5 text-[#F59E0B]" />}
            <button
              type="button"
              onClick={onDumpCup}
              disabled={!snap.cup.bean && !snap.boilerActive}
              aria-label="Dump Cup"
              title="Dump Current Cup"
              className={`p-1.5 rounded-md border disabled:opacity-30 transition-colors cursor-pointer ${
                snap.nextStepStation === 'dump'
                  ? 'border-[#EF4444] bg-[#EF4444]/25 text-[#FCA5A5]'
                  : 'border-white/12 hover:border-[#EF4444]/60 text-[#9CA3AF] hover:text-[#EF4444]'
              }`}
            >
              <SvgIcon id="ico-trash" className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Primary Smart [E] Action */}
          <button
            type="button"
            onClick={onSmartNextStep}
            data-testid="smart-next-step"
            className={`px-2 py-1.5 rounded-lg border text-[11px] font-display font-bold transition-colors cursor-pointer whitespace-nowrap max-w-[180px] truncate shrink-0 ${
              snap.boilerZone === 'danger' || snap.nextStepStation === 'dump'
                ? 'bg-[#EF4444]/25 border-[#EF4444] text-[#FCA5A5]'
                : 'bg-[#00E5FF]/15 hover:bg-[#00E5FF]/25 border-[#00E5FF]/65 text-[#00E5FF]'
            }`}
          >
            [E] {snap.nextStepLabel}
          </button>

          {/* Compact 1-5 + Side Station Controls */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onUseStation('grinder')}
              className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                snap.nextStepStation === 'grinder'
                  ? 'bg-[#0B5D34]/75 border-[#34D399] text-white'
                  : 'bg-white/6 hover:bg-white/12 border-white/12 text-white'
              }`}
            >
              <SvgIcon id="ico-coffee-bean" className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>1 Grind</span>
            </button>

            <button
              type="button"
              onClick={() => onUseStation('bunsen')}
              className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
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
                className={`w-3.5 h-3.5 ${
                  snap.boilerActive && snap.boilerZone !== 'danger' ? 'text-[#0A0D0E]' : 'text-[#00E5FF]'
                }`}
              />
              <span>{snap.boilerActive ? 'Stop [Spc]' : '2 Boil'}</span>
            </button>

            <button
              type="button"
              onClick={() => onUseStation('milk')}
              className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                snap.nextStepStation === 'milk'
                  ? 'bg-[#0B5D34]/75 border-[#34D399] text-white'
                  : 'bg-white/6 hover:bg-white/12 border-white/12 text-white'
              }`}
            >
              <SvgIcon id="ico-milk" className="w-3.5 h-3.5 text-[#FDE68A]" />
              <span>3 Milk</span>
            </button>

            <button
              type="button"
              onClick={() => onUseStation('pipette')}
              className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                snap.nextStepStation === 'pipette'
                  ? 'bg-[#0B5D34]/75 border-[#34D399] text-white'
                  : 'bg-white/6 hover:bg-white/12 border-white/12 text-white'
              }`}
            >
              <SvgIcon id={reagentIcon} className={`w-3.5 h-3.5 ${reagentColor}`} />
              <span>4 Drop</span>
            </button>

            <button
              type="button"
              onClick={() => onUseStation('edibles')}
              className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                snap.nextStepStation === 'edibles'
                  ? 'bg-[#0B5D34]/75 border-[#34D399] text-white'
                  : 'bg-white/6 hover:bg-white/12 border-white/12 text-white'
              }`}
            >
              <SvgIcon id="ico-cookie" className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Side</span>
            </button>

            <button
              type="button"
              onClick={() => onUseStation('window')}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-display font-bold uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                snap.nextStepStation === 'window' || snap.cup.brewed
                  ? 'bg-[#0B5D34] hover:bg-[#107845] border-[#34D399]/80 text-white'
                  : 'bg-white/6 border-white/12 text-[#9CA3AF]'
              }`}
            >
              <SvgIcon id="ico-cup" className="w-3.5 h-3.5 text-[#00E5FF]" />
              <span>5 Serve</span>
            </button>
          </div>

          {/* Compact Bean + Reagent Loadout + Jesse Auto-Prep Toggle */}
          <div className="flex items-center gap-1 pl-1.5 border-l border-white/12 text-[11px] shrink-0">
            <select
              aria-label="Select Coffee Bean"
              value={snap.selectedBean}
              onChange={(e) => onSelectIngredient('bean', e.target.value)}
              className="bg-[#12171A] border border-white/15 rounded-md px-1.5 py-1 text-[#E5E7EB] cursor-pointer max-w-[106px]"
            >
              <option value="bulk_roast">Bulk ({snap.inventory.bulk_roast})</option>
              {snap.unlockedItems.includes('cartel_reserve') && (
                <option value="cartel_reserve">Cartel ({snap.inventory.cartel_reserve})</option>
              )}
              {snap.unlockedItems.includes('madrigal_origin') && (
                <option value="madrigal_origin">Madrigal ({snap.inventory.madrigal_origin})</option>
              )}
            </select>

            <select
              aria-label="Select Lab Reagent"
              value={snap.selectedReagent}
              onChange={(e) => onSelectIngredient('reagent', e.target.value)}
              className="bg-[#12171A] border border-white/15 rounded-md px-1.5 py-1 text-[#E5E7EB] cursor-pointer max-w-[116px]"
            >
              <option value="chili_p">Chili-P ({snap.inventory.chili_p})</option>
              {hasBlueUnlocked && (
                <option value="blue_syrup">
                  {snap.blueSyrupStashed ? 'Blue (STASH)' : `Blue (${snap.inventory.blue_syrup})`}
                </option>
              )}
              {snap.unlockedItems.includes('ricin_amon') && (
                <option value="ricin_amon">Ricin ({snap.inventory.ricin_amon})</option>
              )}
              <option value="none">No Reagent</option>
            </select>

            <button
              type="button"
              onClick={onToggleJesseAutoPrep}
              data-testid="toggle-jesse-autoprep"
              title={`Jesse: ${snap.jesseStatus}${snap.jesseSlowedByJane ? ' (Slowed -50%)' : ''}`}
              className={`px-2 py-1 rounded-md border text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                snap.jesseAutoPrep
                  ? 'border-[#10B981]/50 bg-[#0B5D34]/45 text-[#E5F6EB] hover:bg-[#0B5D34]/65'
                  : 'border-white/15 bg-white/5 text-[#9CA3AF] hover:text-white'
              }`}
            >
              Jesse {snap.jesseAutoPrep ? 'Auto' : 'Man'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
