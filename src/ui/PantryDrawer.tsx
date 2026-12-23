import React, { useState } from 'react';
import { INGREDIENTS } from '../game/data/ingredients';
import type { GameSnapshot, PantryInventory } from '../game/types';
import { SvgIcon } from './IconSprite';

interface PantryDrawerProps {
  open: boolean;
  snap: GameSnapshot;
  onClose: () => void;
  onRestock: (id: keyof PantryInventory) => void;
  onToggleFloorboardStash: () => void;
}

type PantryTab = 'beans_dairy' | 'reagents' | 'edibles' | 'companions';

export function PantryDrawer({ open, snap, onClose, onRestock, onToggleFloorboardStash }: PantryDrawerProps) {
  const [tab, setTab] = useState<PantryTab>('beans_dairy');
  if (!open) return null;

  const companionDescriptions: Record<string, { name: string; buff: string; iconId: string }> = {
    cartel_tortoise: {
      name: 'Cartel Tortoise',
      buff: '-15% customer withdrawal decay',
      iconId: 'ico-paw',
    },
    junkyard_cat: {
      name: 'Junkyard Stray Cat',
      buff: '-15% DEA Heat & +5s Hank warning',
      iconId: 'ico-paw',
    },
    coyote_pup: {
      name: 'Desert Coyote Pup',
      buff: '+20% tips on 5+ cup streaks',
      iconId: 'ico-paw',
    },
    pixelilo: {
      name: "Pixelilo (Lilo's Garden)",
      buff: 'Cozy Aura: -10% decay & +10% tips on clean cups',
      iconId: 'ico-pixelilo-badge',
    },
    lilo_3d: {
      name: 'Lilo 3D (Klasik 3D)',
      buff: 'Master Barista: Widens Bunsen sweet spot to 91C-97C',
      iconId: 'ico-sparkle',
    },
  };

  const filtered = INGREDIENTS.filter((item) => item.category === tab);

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/40"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="w-[360px] max-w-[92vw] h-full hud-panel-solid border-l border-white/15 flex flex-col"
        onPointerDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="RV Pantry Drawer"
      >
        <div className="p-4 border-b border-white/12 flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-sm uppercase tracking-wider text-white flex items-center gap-2">
              <SvgIcon id="ico-pantry" className="w-4 h-4 text-[#00E5FF]" />
              <span>RV Pantry & Stock</span>
            </h2>
            <div className="text-xs text-[#10B981] font-display font-bold tabular-nums mt-0.5">
              Cash Available: ${snap.cash}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pantry Drawer"
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#9CA3AF] hover:text-white cursor-pointer"
          >
            <SvgIcon id="ico-close" className="w-4 h-4" />
          </button>
        </div>

        {/* 4 Tabs */}
        <div className="grid grid-cols-4 gap-1 p-2 border-b border-white/10 text-[11px]">
          {(
            [
              ['beans_dairy', 'Beans'],
              ['reagents', 'Reagents'],
              ['edibles', 'Edibles'],
              ['companions', 'Crew'],
            ] as [PantryTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`py-1.5 rounded-md font-display font-bold transition-colors cursor-pointer ${
                tab === id ? 'bg-[#0B5D34] text-white' : 'text-[#9CA3AF] hover:text-white hover:bg-white/5'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Content List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {tab === 'companions' ? (
            <>
              <div className="text-xs text-[#9CA3AF] mb-2">
                Active RV Companions & BoostedByCaffeine Easter Eggs ({snap.companions.length}/5)
              </div>
              {Object.entries(companionDescriptions).map(([cid, info]) => {
                const owned = snap.companions.includes(cid as never);
                return (
                  <div
                    key={cid}
                    className={`p-3 rounded-lg border ${
                      owned ? 'border-[#00E5FF]/40 bg-white/5' : 'border-white/10 opacity-55'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-display font-bold text-xs text-white">
                        <SvgIcon id={info.iconId} className="w-4 h-4 text-[#00E5FF]" />
                        <span>{info.name}</span>
                      </div>
                      <span className={`text-[10px] font-display font-bold uppercase ${owned ? 'text-[#10B981]' : 'text-[#9CA3AF]'}`}>
                        {owned ? 'Active' : 'Locked'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#D1D5DB] mt-1">{info.buff}</div>
                  </div>
                );
              })}
            </>
          ) : (
            filtered.map((item) => {
              const futurePart = item.unlockPart > 2;
              const unlocked = !futurePart && snap.unlockedItems.includes(item.id);
              const invKey = item.id as keyof PantryInventory;
              const stock = unlocked ? snap.inventory[invKey] ?? 0 : 0;
              const isLow = unlocked && stock <= 3;
              const isBlueSyrup = item.id === 'blue_syrup';

              return (
                <div
                  key={item.id}
                  className={`p-3 rounded-lg border ${
                    futurePart
                      ? 'border-white/8 opacity-50'
                      : isLow
                        ? 'border-[#EF4444]/60 bg-[#EF4444]/5'
                        : 'border-white/12 bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <SvgIcon id={item.iconId} className="w-4 h-4 shrink-0" style={{ color: item.accentColor }} />
                      <div>
                        <div className="text-xs font-display font-bold text-white flex items-center gap-1.5">
                          <span>{item.name}</span>
                          {item.contraband && !futurePart && (
                            <span
                              className={`text-[9px] font-display font-extrabold uppercase tracking-wider ${
                                isBlueSyrup
                                  ? snap.blueSyrupStashed
                                    ? 'text-[#10B981]'
                                    : 'text-[#EF4444]'
                                  : 'text-[#F59E0B]'
                              }`}
                            >
                              {isBlueSyrup
                                ? snap.blueSyrupStashed
                                  ? 'STASHED'
                                  : 'EXPOSED'
                                : 'CONTRABAND'}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#9CA3AF]">
                          {futurePart
                            ? `Coming in Part ${item.unlockPart}`
                            : item.contraband
                              ? `Contraband · +${item.heatDelta} DEA Heat/cup`
                              : `Purity Base +${item.purityBase}% · Cap ${item.purityCap}%`}
                        </div>
                      </div>
                    </div>
                    {unlocked && (
                      <div className="text-right tabular-nums">
                        <div className={`text-xs font-display font-bold ${isLow ? 'text-[#EF4444]' : 'text-white'}`}>
                          {stock}/{item.maxStock}
                        </div>
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] text-[#D1D5DB] mt-1.5 leading-snug">{item.description}</p>

                  {!futurePart && (
                    <div className="mt-2.5 flex items-center justify-end gap-2">
                      {unlocked && isBlueSyrup && (
                        <button
                          type="button"
                          onClick={onToggleFloorboardStash}
                          className={`px-2.5 py-1.5 rounded-md border text-[11px] font-display font-bold cursor-pointer flex items-center gap-1 ${
                            snap.blueSyrupStashed
                              ? 'border-[#10B981]/60 text-[#34D399] hover:bg-white/10'
                              : 'border-[#EF4444]/60 text-[#FCA5A5] hover:bg-[#EF4444]/15'
                          }`}
                        >
                          <SvgIcon id="ico-floorboard-hatch" className="w-3.5 h-3.5" />
                          <span>{snap.blueSyrupStashed ? 'Unstash [X]' : 'Stash [X]'}</span>
                        </button>
                      )}
                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => onRestock(invKey)}
                          disabled={snap.cash < item.restockCost || stock >= item.maxStock}
                          className="px-3 py-1.5 rounded-md bg-[#0B5D34] hover:bg-[#107845] disabled:opacity-40 text-white text-[11px] font-display font-bold cursor-pointer tabular-nums"
                        >
                          Restock +{item.restockAmount} (${item.restockCost})
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#F59E0B] font-medium">
                          Unlock in Gear Shop [F] (${item.unlockCost})
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
