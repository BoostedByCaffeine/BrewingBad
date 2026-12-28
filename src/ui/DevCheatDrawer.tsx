import React from 'react';
import type { GameSnapshot } from '../game/types';
import { SvgIcon } from './IconSprite';

type VisualToggleKey =
  | 'bloomEnabled'
  | 'vignetteEnabled'
  | 'aoEnabled'
  | 'ssrEnabled'
  | 'volumetricsEnabled'
  | 'colorGradingEnabled'
  | 'filmGrainEnabled'
  | 'dofEnabled'
  | 'dynamicResEnabled';

interface DevCheatDrawerProps {
  open: boolean;
  snap: GameSnapshot;
  onClose: () => void;
  onDevAction: (action: string, payload?: string) => void;
  onToggleSetting: (key: VisualToggleKey, val: boolean) => void;
}

export function DevCheatDrawer({
  open,
  snap,
  onClose,
  onDevAction,
  onToggleSetting,
}: DevCheatDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start bg-black/45"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="w-[340px] max-w-[92vw] h-full hud-panel-solid border-r border-[#00E5FF]/50 flex flex-col"
        onPointerDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Blue Jar Developer Lab Drawer"
      >
        <div className="p-4 border-b border-white/12 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-display font-extrabold uppercase tracking-wider text-[#00E5FF] flex items-center gap-2">
              <SvgIcon id="ico-blue-crystal" className="w-4 h-4 text-[#00E5FF]" />
              <span>The Blue Jar · Dev Lab</span>
            </div>
            <div className="text-[11px] text-[#9CA3AF] mt-0.5 tabular-nums">
              {snap.rendererBackend} · {snap.fps} FPS · {snap.drawCalls} Draws · {Math.round(snap.resolutionScale * 100)}% Res
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Blue Jar Drawer"
            className="p-1.5 rounded hover:bg-white/10 text-[#9CA3AF] hover:text-white cursor-pointer"
          >
            <SvgIcon id="ico-close" className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Economy & Stage Jumps */}
          <div className="space-y-1.5">
            <div className="font-display font-bold text-[11px] uppercase text-[#9CA3AF]">Economy & Stages</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => onDevAction('add_cash')} className="py-2 px-2.5 rounded bg-white/8 hover:bg-white/14 text-white font-medium cursor-pointer">+$500 Cash</button>
              <button type="button" onClick={() => onDevAction('refill_stock')} className="py-2 px-2.5 rounded bg-white/8 hover:bg-white/14 text-white font-medium cursor-pointer">Max Stock & Gear</button>
              <button type="button" onClick={() => onDevAction('set_turf_95')} className="py-2 px-2.5 rounded bg-white/8 hover:bg-white/14 text-white font-medium cursor-pointer">Set Turf 95%</button>
              <button type="button" onClick={() => onDevAction('unlock_companions')} className="py-2 px-2.5 rounded bg-white/8 hover:bg-white/14 text-white font-medium cursor-pointer">All 5 Companions</button>
              <button type="button" onClick={() => onDevAction('jump_stage_1')} className="py-2 px-2.5 rounded bg-[#0B5D34]/60 hover:bg-[#0B5D34] text-white font-medium cursor-pointer">Stage 1: Desert</button>
              <button type="button" onClick={() => onDevAction('jump_stage_2')} className="py-2 px-2.5 rounded bg-[#0B5D34]/60 hover:bg-[#0B5D34] text-white font-medium cursor-pointer">Stage 2: Junkyard</button>
              <button type="button" onClick={() => onDevAction('jump_stage_3')} className="py-2 px-2.5 rounded bg-[#7C2D12]/70 hover:bg-[#9A3412] text-white font-medium cursor-pointer">Stage 3: S. Valley</button>
              <button type="button" onClick={() => onDevAction('jump_stage_4')} className="py-2 px-2.5 rounded bg-[#1E3A5F]/80 hover:bg-[#1D4ED8]/70 text-white font-medium cursor-pointer">Stage 4: Superstore</button>
              <button type="button" onClick={() => onDevAction('unlock_stage_3_4')} className="py-1.5 px-2.5 rounded bg-white/8 hover:bg-white/14 text-[#00E5FF] font-medium cursor-pointer">Unlock Stages 3-4</button>
              <button type="button" onClick={() => onDevAction('unlock_all_dev')} className="py-1.5 px-2.5 rounded bg-[#0B5D34]/80 border border-[#34D399]/50 hover:bg-[#0B5D34] text-white font-bold cursor-pointer">Unlock All (100%)</button>
            </div>
          </div>

          {/* Part 2: DEA Heat, Floorboard Stash, Tio, Jane & Twins */}
          <div className="space-y-1.5">
            <div className="font-display font-bold text-[11px] uppercase text-[#F59E0B]">Part 2: Cartel & DEA</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => onDevAction('set_heat', '55')} className="py-1.5 px-2 rounded bg-[#F59E0B]/20 border border-[#F59E0B]/45 hover:bg-[#F59E0B]/35 text-white font-medium cursor-pointer">DEA Heat 55%</button>
              <button type="button" onClick={() => onDevAction('set_heat', '95')} className="py-1.5 px-2 rounded bg-[#EF4444]/25 border border-[#EF4444]/50 hover:bg-[#EF4444]/40 text-white font-semibold cursor-pointer">DEA Heat 95%</button>
              <button type="button" onClick={() => onDevAction('spawn_hank')} className="py-2 px-2 rounded bg-[#EF4444]/25 border border-[#EF4444]/45 hover:bg-[#EF4444]/40 text-white font-semibold cursor-pointer">Spawn ASAC Hank</button>
              <button type="button" onClick={() => onDevAction('toggle_stash')} className="py-2 px-2 rounded bg-[#00E5FF]/20 border border-[#00E5FF]/45 hover:bg-[#00E5FF]/35 text-white font-medium cursor-pointer">Toggle Stash [X]</button>
              <button type="button" onClick={() => onDevAction('trigger_bell_rush')} className="py-2 px-2 rounded bg-[#F59E0B]/25 border border-[#F59E0B]/45 hover:bg-[#F59E0B]/40 text-white font-semibold cursor-pointer">Tio Bell Rush</button>
              <button type="button" onClick={() => onDevAction('spawn_jane')} className="py-2 px-2 rounded bg-[#C084FC]/20 border border-[#C084FC]/45 hover:bg-[#C084FC]/35 text-white font-semibold cursor-pointer">Spawn Jane</button>
              <button type="button" onClick={() => onDevAction('trigger_twins')} className="py-2 px-2 rounded bg-white/12 border border-white/40 hover:bg-white/20 text-white font-bold cursor-pointer col-span-2">Trigger Twins Ambush (Burner Phone)</button>
            </div>
          </div>

          {/* Bosses, Street Runners & Studio Easter Eggs */}
          <div className="space-y-1.5">
            <div className="font-display font-bold text-[11px] uppercase text-[#9CA3AF]">Part 1 Encounters</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => onDevAction('spawn_tuco')} className="py-2 px-2.5 rounded bg-[#EF4444]/25 border border-[#EF4444]/40 hover:bg-[#EF4444]/40 text-white font-semibold cursor-pointer">Tuco Taste Test</button>
              <button type="button" onClick={() => onDevAction('spawn_jolz')} className="py-2 px-2.5 rounded bg-[#00E5FF]/20 border border-[#00E5FF]/40 hover:bg-[#00E5FF]/35 text-white font-semibold cursor-pointer">Jolz & Duminiki</button>
              <button type="button" onClick={() => onDevAction('spawn_runner', 'batcher')} className="py-2 px-2.5 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer">Batcher (Moped)</button>
              <button type="button" onClick={() => onDevAction('spawn_runner', 'skinny_latte')} className="py-2 px-2.5 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer">Skinny Latte (BMX)</button>
              <button type="button" onClick={() => onDevAction('trigger_krazy_promo')} className="py-2 px-2.5 rounded bg-[#F59E0B]/20 border border-[#F59E0B]/40 hover:bg-[#F59E0B]/35 text-white cursor-pointer">Krazy $1 Promo</button>
              <button type="button" onClick={() => onDevAction('poach_customer')} className="py-2 px-2.5 rounded bg-[#00E5FF]/15 border border-[#00E5FF]/35 hover:bg-[#00E5FF]/30 text-white cursor-pointer">Poach Shopper</button>
              <button type="button" onClick={() => onDevAction('spawn_sprout')} className="py-2 px-2.5 rounded bg-white/8 hover:bg-white/14 text-[#00E5FF] cursor-pointer col-span-2">Spawn Desert Sprout (Pixelilo)</button>
            </div>
          </div>

          {/* 4 Secret NPC Variants */}
          <div className="space-y-1.5">
            <div className="font-display font-bold text-[11px] uppercase text-[#9CA3AF]">Secret NPC Variants</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => onDevAction('spawn_secret', 'secret_base')} className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer">Base V5</button>
              <button type="button" onClick={() => onDevAction('spawn_secret', 'secret_polocap')} className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer">Polo Cap</button>
              <button type="button" onClick={() => onDevAction('spawn_secret', 'secret_skater')} className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer">Skater Helmet</button>
              <button type="button" onClick={() => onDevAction('spawn_secret', 'secret_hiker')} className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer">Hiker Vans AM</button>
            </div>
          </div>

          {/* Dialogue, Pipeline & Victory Preview */}
          <div className="space-y-1.5">
            <div className="font-display font-bold text-[11px] uppercase text-[#9CA3AF]">UI, Post-FX & Finale</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => onDevAction('test_mode_a')} className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer">Test Mode A</button>
              <button type="button" onClick={() => onDevAction('test_mode_b')} className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer">Test Mode B</button>
              <button
                type="button"
                onClick={() => onToggleSetting('bloomEnabled', !snap.settings.bloomEnabled)}
                className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer"
              >
                Bloom: {snap.settings.bloomEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => onToggleSetting('vignetteEnabled', !snap.settings.vignetteEnabled)}
                className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer"
              >
                Vignette: {snap.settings.vignetteEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => onToggleSetting('aoEnabled', !snap.settings.aoEnabled)}
                className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer"
              >
                GTAO/SSGI: {snap.settings.aoEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => onToggleSetting('ssrEnabled', !snap.settings.ssrEnabled)}
                className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer"
              >
                SSR: {snap.settings.ssrEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => onToggleSetting('volumetricsEnabled', !snap.settings.volumetricsEnabled)}
                className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer"
              >
                Shafts: {snap.settings.volumetricsEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => onToggleSetting('colorGradingEnabled', !snap.settings.colorGradingEnabled)}
                className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer"
              >
                Grade: {snap.settings.colorGradingEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => onToggleSetting('filmGrainEnabled', !snap.settings.filmGrainEnabled)}
                className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer"
              >
                Grain: {snap.settings.filmGrainEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => onToggleSetting('dofEnabled', !snap.settings.dofEnabled)}
                className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer"
              >
                Modal DoF: {snap.settings.dofEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => onToggleSetting('dynamicResEnabled', !snap.settings.dynamicResEnabled)}
                className="py-1.5 px-2 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer col-span-2"
              >
                Dynamic Res Scaling: {snap.settings.dynamicResEnabled ? 'ON' : 'OFF'} ({Math.round(snap.resolutionScale * 100)}%)
              </button>
              <button type="button" onClick={() => onDevAction('trigger_victory')} className="py-2 px-2.5 rounded bg-[#F59E0B]/25 border border-[#F59E0B]/50 text-[#FDE68A] font-semibold cursor-pointer">Part 1 Victory</button>
              <button type="button" onClick={() => onDevAction('preview_part2_victory')} className="py-2 px-2.5 rounded bg-[#00E5FF]/20 border border-[#00E5FF]/50 text-[#00E5FF] font-semibold cursor-pointer">Part 2 Victory</button>
              <button type="button" onClick={() => onDevAction('preview_credits')} className="py-2 px-2.5 rounded bg-white/8 hover:bg-white/14 text-white cursor-pointer col-span-2">Preview Credits</button>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => {
                onDevAction('reset_clean');
                onClose();
              }}
              className="w-full py-2 rounded-lg border border-[#EF4444]/60 text-[#EF4444] hover:bg-[#EF4444]/15 font-display font-bold uppercase text-[11px] cursor-pointer"
            >
              Reset to Clean Save
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
