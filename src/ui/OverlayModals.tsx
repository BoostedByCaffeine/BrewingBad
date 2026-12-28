import React, { useState } from 'react';
import { GRAPHICS_PRESETS } from '../game/core/GraphicsConfig';
import type { GameSnapshot, GraphicsPreset, SaveDataV1 } from '../game/types';
import { SvgIcon } from './IconSprite';

type AdvancedVisualKey =
  | 'bloomEnabled'
  | 'vignetteEnabled'
  | 'aoEnabled'
  | 'ssrEnabled'
  | 'volumetricsEnabled'
  | 'colorGradingEnabled'
  | 'filmGrainEnabled'
  | 'dofEnabled'
  | 'dynamicResEnabled';

const ADVANCED_VISUAL_TOGGLES: { key: AdvancedVisualKey; label: string }[] = [
  { key: 'aoEnabled', label: 'GTAO / SSGI' },
  { key: 'ssrEnabled', label: 'Reflections (SSR)' },
  { key: 'volumetricsEnabled', label: 'Volumetric Shafts' },
  { key: 'bloomEnabled', label: 'Selective Bloom' },
  { key: 'colorGradingEnabled', label: 'Filmic Color Grade' },
  { key: 'vignetteEnabled', label: 'Subtle Vignette' },
  { key: 'filmGrainEnabled', label: 'Film Grain' },
  { key: 'dofEnabled', label: 'Modal DoF' },
  { key: 'dynamicResEnabled', label: 'Dynamic Res' },
];

export function PauseModal({
  open,
  onResume,
  onOpenSettings,
  onReturnTitle,
}: {
  open: boolean;
  onResume: () => void;
  onOpenSettings: () => void;
  onReturnTitle: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/62"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="hud-panel-solid rounded-2xl p-7 max-w-sm w-full text-center" role="dialog" aria-label="Game Paused">
        <div className="text-xs uppercase tracking-[0.2em] text-[#F59E0B] font-display font-bold">
          Shift Paused
        </div>
        <h2 className="font-display font-black text-2xl text-white mt-1">RV Lab Standing By</h2>
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-lg bg-[#0B5D34] hover:bg-[#107845] text-white font-display font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            Resume Shift
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 rounded-lg border border-white/15 hover:bg-white/10 text-[#E5E7EB] font-display font-semibold text-xs uppercase tracking-wider cursor-pointer"
          >
            Settings & Graphics
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 rounded-lg border border-white/12 hover:bg-white/8 text-[#9CA3AF] hover:text-white font-display font-semibold text-xs uppercase tracking-wider cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
}

export function SettingsModal({
  open,
  snap,
  onClose,
  onUpdateSettings,
}: {
  open: boolean;
  snap: GameSnapshot;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<SaveDataV1['settings']>) => void;
}) {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/62"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="hud-panel-solid rounded-2xl p-6 max-w-md w-full"
        onPointerDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Settings"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-bold text-sm uppercase tracking-wider text-white flex items-center gap-2">
            <SvgIcon id="ico-settings" className="w-4 h-4 text-[#F59E0B]" />
            <span>Desktop Settings</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="p-1.5 rounded hover:bg-white/10 text-[#9CA3AF] hover:text-white cursor-pointer"
          >
            <SvgIcon id="ico-close" className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* WebGPU Graphics Preset */}
          <div>
            <div className="font-display font-bold text-[11px] uppercase text-[#9CA3AF] mb-1.5">
              Graphics Preset ({snap.rendererBackend})
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(['LOW', 'MEDIUM', 'HIGH', 'ULTRA'] as GraphicsPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  data-testid={`preset-${preset.toLowerCase()}`}
                  onClick={() => onUpdateSettings({ graphicsPreset: preset })}
                  className={`py-2 rounded-lg border font-display font-bold uppercase cursor-pointer transition-colors ${
                    snap.settings.graphicsPreset === preset
                      ? 'bg-[#0B5D34] border-[#34D399]/60 text-white'
                      : 'bg-white/5 border-white/12 text-[#D1D5DB] hover:bg-white/10'
                  }`}
                >
                  {GRAPHICS_PRESETS[preset].label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[#9CA3AF] mt-1.5">
              {GRAPHICS_PRESETS[snap.settings.graphicsPreset].description}
            </p>

            {/* Collapsible Advanced Visuals Drawer */}
            <div className="mt-2.5 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setAdvancedOpen((prev) => !prev)}
                className="w-full flex items-center justify-between text-[11px] font-display font-bold uppercase tracking-wider text-[#00E5FF] hover:text-white cursor-pointer"
              >
                <span>Advanced Visuals</span>
                <span>{advancedOpen ? 'Hide ▲' : 'Show ▼'}</span>
              </button>
              {advancedOpen && (
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {ADVANCED_VISUAL_TOGGLES.map(({ key, label }) => {
                    const enabled = snap.settings[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onUpdateSettings({ [key]: !enabled })}
                        className={`py-1.5 px-2 rounded border text-[11px] font-medium flex items-center justify-between cursor-pointer transition-colors ${
                          enabled
                            ? 'bg-[#0B5D34]/45 border-[#34D399]/50 text-white'
                            : 'bg-white/5 border-white/12 text-[#9CA3AF]'
                        }`}
                      >
                        <span className="truncate">{label}</span>
                        <span className="font-display font-bold text-[10px] ml-1">{enabled ? 'ON' : 'OFF'}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Walter FPS Outfit Toggle */}
          <div>
            <div className="font-display font-bold text-[11px] uppercase text-[#9CA3AF] mb-1.5">
              Walter Roast Sleeves
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ walterOutfit: 'hazmat' })}
                className={`py-2 rounded-lg border font-semibold cursor-pointer ${
                  snap.settings.walterOutfit === 'hazmat'
                    ? 'bg-[#F59E0B]/25 border-[#F59E0B] text-white'
                    : 'bg-white/5 border-white/12 text-[#D1D5DB]'
                }`}
              >
                Yellow Tyvek Hazmat
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ walterOutfit: 'olive' })}
                className={`py-2 rounded-lg border font-semibold cursor-pointer ${
                  snap.settings.walterOutfit === 'olive'
                    ? 'bg-[#0B5D34]/45 border-[#34D399] text-white'
                    : 'bg-white/5 border-white/12 text-[#D1D5DB]'
                }`}
              >
                Olive Twill Shirt
              </button>
            </div>
          </div>

          {/* Audio Gain Buses */}
          <div className="space-y-2.5 pt-2 border-t border-white/10">
            <label className="flex items-center justify-between gap-3">
              <span className="text-[#D1D5DB] w-20">Master</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={snap.settings.masterVolume}
                onChange={(e) => onUpdateSettings({ masterVolume: parseFloat(e.target.value), muted: false })}
                className="flex-1 accent-[#00E5FF]"
              />
              <span className="tabular-nums w-9 text-right text-white">
                {Math.round(snap.settings.masterVolume * 100)}%
              </span>
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="text-[#D1D5DB] w-20">Stereo BGM</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={snap.settings.bgmVolume}
                onChange={(e) => onUpdateSettings({ bgmVolume: parseFloat(e.target.value) })}
                className="flex-1 accent-[#F59E0B]"
              />
              <span className="tabular-nums w-9 text-right text-white">
                {Math.round(snap.settings.bgmVolume * 100)}%
              </span>
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="text-[#D1D5DB] w-20">Lab SFX</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={snap.settings.sfxVolume}
                onChange={(e) => onUpdateSettings({ sfxVolume: parseFloat(e.target.value) })}
                className="flex-1 accent-[#10B981]"
              />
              <span className="tabular-nums w-9 text-right text-white">
                {Math.round(snap.settings.sfxVolume * 100)}%
              </span>
            </label>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[#D1D5DB]">Alert Haptics / Vibration</span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ hapticsEnabled: !snap.settings.hapticsEnabled })}
                className={`px-3 py-1 rounded border text-[11px] font-display font-bold uppercase cursor-pointer ${
                  snap.settings.hapticsEnabled
                    ? 'bg-[#0B5D34]/60 border-[#34D399]/60 text-white'
                    : 'bg-white/5 border-white/15 text-[#9CA3AF]'
                }`}
              >
                {snap.settings.hapticsEnabled ? 'Enabled' : 'Off'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PeriodicCreditLine({ symbol, num, rest, sub }: { symbol: string; num: string; rest: string; sub: string }) {
  return (
    <div className="flex flex-col items-center">
      <div className="flex items-center gap-1">
        <span className="periodic-tile inline-flex flex-col items-center justify-center w-11 h-11 rounded text-white font-display font-black text-xl relative">
          <span className="absolute top-0.5 left-1 text-[8px] text-[#B7E4C7] font-bold">{num}</span>
          {symbol}
        </span>
        <span className="font-serif-title text-2xl font-bold text-white tracking-wide">{rest}</span>
      </div>
      <div className="text-xs uppercase tracking-[0.18em] text-[#D1D5DB] mt-1">{sub}</div>
    </div>
  );
}

export function CreditsOverlay({
  open,
  onContinueFreeplay,
  onReturnTitle,
}: {
  open: boolean;
  onContinueFreeplay: () => void;
  onReturnTitle: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between p-10 bg-black/55"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="text-xs uppercase tracking-[0.22em] text-[#00E5FF] font-display font-bold">
        Part 2 Ending Credits · Cartel Retaliation
      </div>

      <div className="my-auto flex flex-col items-center gap-8 animate-credits-roll text-center">
        <PeriodicCreditLine symbol="Br" num="35" rest="ewing Bad" sub="Part 2: Cartel Retaliation" />
        <PeriodicCreditLine symbol="Bo" num="05" rest="osted By Caffeine Studios" sub="Created & Engineered" />
        <PeriodicCreditLine symbol="K" num="19" rest="lasik 3D" sub="Featuring Jolz, Duminiki & Lilo 3D" />
        <PeriodicCreditLine symbol="Li" num="03" rest="lo's Garden" sub="Featuring Pixelilo & The Desert Sprout" />
        <p className="text-sm text-[#F5D08A] font-serif-title italic max-w-md">
          &ldquo;Part 3: The Corporate Empire — Courthouse Plaza &amp; Los Caf&eacute; Hermanos await.&rdquo;
        </p>
      </div>

      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={onContinueFreeplay}
          className="px-6 py-3 rounded-lg bg-[#0B5D34] hover:bg-[#107845] text-white font-display font-bold text-xs uppercase tracking-wider cursor-pointer"
        >
          Continue Brewing (Freeplay)
        </button>
        <button
          type="button"
          onClick={onReturnTitle}
          className="hud-surface px-5 py-3 rounded-lg text-xs font-display font-bold uppercase tracking-wider text-[#E5E7EB] hover:bg-white/10 cursor-pointer"
        >
          Title Screen
        </button>
      </div>
    </div>
  );
}
