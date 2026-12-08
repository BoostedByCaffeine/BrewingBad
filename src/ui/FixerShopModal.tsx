import React from 'react';
import { UPGRADES } from '../game/data/upgrades';
import type { GameSnapshot } from '../game/types';
import { SvgIcon } from './IconSprite';

interface FixerShopModalProps {
  open: boolean;
  snap: GameSnapshot;
  onClose: () => void;
  onBuyUpgrade: (upgradeId: string) => void;
}

export function FixerShopModal({ open, snap, onClose, onBuyUpgrade }: FixerShopModalProps) {
  if (!open) return null;

  const gearUpgrades = UPGRADES.filter((u) => u.category === 'gear');
  const companionUpgrades = UPGRADES.filter((u) => u.category === 'companion');

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-black/60"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="hud-panel-solid rounded-2xl w-full max-w-[880px] max-h-[86vh] overflow-hidden flex flex-col"
        onPointerDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Lab Gear and Companions Shop"
      >
        <div className="px-6 py-4 border-b border-white/12 flex items-center justify-between">
          <div>
            <h2 className="font-display font-extrabold text-base uppercase tracking-wider text-white flex items-center gap-2">
              <SvgIcon id="ico-store" className="w-5 h-5 text-[#F59E0B]" />
              <span>Lab Equipment & Desert Companions</span>
            </h2>
            <div className="text-xs text-[#10B981] font-display font-bold tabular-nums mt-0.5">
              Cash on Hand: ${snap.cash}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Gear Shop"
            className="p-2 rounded-lg hover:bg-white/10 text-[#9CA3AF] hover:text-white cursor-pointer"
          >
            <SvgIcon id="ico-close" className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Lab Gear & Formula Supply */}
          <section>
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[#00E5FF] mb-3">
              Lab Hardware & Supply Unlocks
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {gearUpgrades.map((upg) => {
                const owned = snap.unlockedItems.includes(upg.id);
                return (
                  <div key={upg.id} className="p-4 rounded-xl border border-white/12 bg-white/[0.03] flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-display font-bold text-sm text-white">
                          <SvgIcon id={upg.iconId} className="w-4 h-4 text-[#00E5FF]" />
                          <span>{upg.name}</span>
                        </div>
                        <span className="text-xs font-display font-bold text-[#F59E0B] tabular-nums">
                          {owned ? 'OWNED' : `$${upg.cost}`}
                        </span>
                      </div>
                      <div className="text-[11px] font-medium text-[#10B981] mt-1">{upg.effectLabel}</div>
                      <p className="text-xs text-[#9CA3AF] mt-1 leading-snug">{upg.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={owned || snap.cash < upg.cost}
                      onClick={() => onBuyUpgrade(upg.id)}
                      className="w-full py-2 rounded-lg bg-[#0B5D34] hover:bg-[#107845] disabled:opacity-40 text-white font-display font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
                    >
                      {owned ? 'Installed in RV' : `Purchase ($${upg.cost})`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Desert Companions */}
          <section>
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[#F59E0B] mb-3">
              Desert Companions
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {companionUpgrades.map((upg) => {
                const owned = upg.companionId ? snap.companions.includes(upg.companionId) : false;
                return (
                  <div key={upg.id} className="p-4 rounded-xl border border-white/12 bg-white/[0.03] flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-display font-bold text-xs text-white">{upg.name}</div>
                        <span className="text-xs font-display font-bold text-[#F59E0B] tabular-nums">
                          {owned ? 'ACTIVE' : `$${upg.cost}`}
                        </span>
                      </div>
                      <div className="text-[11px] font-medium text-[#00E5FF] mt-1">{upg.effectLabel}</div>
                      <p className="text-[11px] text-[#9CA3AF] mt-1 leading-snug">{upg.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={owned || snap.cash < upg.cost}
                      onClick={() => onBuyUpgrade(upg.id)}
                      className="w-full py-2 rounded-lg bg-[#0B5D34] hover:bg-[#107845] disabled:opacity-40 text-white font-display font-bold text-xs uppercase cursor-pointer"
                    >
                      {owned ? 'In RV Cab' : `Adopt ($${upg.cost})`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Future Fixer Network Teaser (Part 3 v1.4) */}
          <section className="border-t border-white/10 pt-4">
            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span className="font-display font-bold uppercase tracking-wider">Fixer Network (Saul, Skyler A1A, Mike, Huell)</span>
              <span>Unlocks in Part 3 — v1.4</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
