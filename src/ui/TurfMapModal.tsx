import React, { useState } from 'react';
import { TERRITORIES, type TerritorySpec } from '../game/data/territories';
import type { GameSnapshot } from '../game/types';
import { SvgIcon } from './IconSprite';

interface TurfMapModalProps {
  open: boolean;
  snap: GameSnapshot;
  onClose: () => void;
  onDriveToStage: (stageId: number) => void;
}

function ProceduralStageDiorama({ territory }: { territory: TerritorySpec }) {
  const { diorama } = territory;
  return (
    <svg viewBox="0 0 320 180" className="w-full aspect-video rounded-lg border border-white/15 bg-[#0A0D0E]" role="img" aria-label={`${territory.name} preview`}>
      <defs>
        <linearGradient id={`sky-${territory.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={diorama.skyTop} />
          <stop offset="56%" stopColor={diorama.skyMid} />
          <stop offset="100%" stopColor={diorama.skyBottom} />
        </linearGradient>
      </defs>
      {/* Sky */}
      <rect width="320" height="180" fill={`url(#sky-${territory.id})`} />
      {/* Sun / Moon disc */}
      <circle cx="248" cy="48" r="18" fill={diorama.accentColor} fillOpacity="0.82" />
      {/* Distant Mesas / City Skyline */}
      <polygon points="0,115 36,84 88,84 114,108 162,78 212,78 238,104 282,88 320,104 320,126 0,126" fill={diorama.mesaColor} />
      {/* Ground plane */}
      <rect x="0" y="118" width="320" height="62" fill={diorama.groundColor} />
      {/* Silhouette landmark */}
      {diorama.silhouetteKind === 'desert_shack' && (
        <g>
          <rect x="206" y="88" width="58" height="36" fill="#593A25" />
          <rect x="200" y="83" width="70" height="7" fill="#736962" />
          <rect x="212" y="71" width="46" height="11" fill="#F2E5C6" stroke="#C83E1B" strokeWidth="2" />
        </g>
      )}
      {diorama.silhouetteKind === 'junkyard' && (
        <g>
          <rect x="196" y="96" width="42" height="14" fill="#6E3B2B" />
          <rect x="200" y="82" width="38" height="14" fill="#4B5C66" />
          <rect x="242" y="102" width="52" height="18" rx="3" fill="#D4AF37" />
          <circle cx="254" cy="121" r="6" fill="#18181B" />
          <circle cx="282" cy="121" r="6" fill="#18181B" />
        </g>
      )}
      {diorama.silhouetteKind === 'south_valley' && (
        <g>
          <rect x="184" y="76" width="112" height="46" fill="#7D4E3D" />
          <rect x="180" y="70" width="120" height="8" fill="#5A3327" />
          <rect x="196" y="56" width="88" height="14" rx="2" fill="#2A0F1A" stroke="#FF5252" strokeWidth="2" />
          <text x="240" y="66" fill="#FF7043" fontSize="8" fontWeight="800" fontFamily="Montserrat, sans-serif" textAnchor="middle">
            SALAMANCAFE
          </text>
        </g>
      )}
      {diorama.silhouetteKind === 'superstore' && (
        <g>
          <rect x="172" y="72" width="136" height="48" fill="#CFD8DC" />
          <rect x="172" y="72" width="136" height="10" fill="#1E3A8A" />
          <rect x="208" y="108" width="58" height="15" rx="3" fill="#111317" stroke="#9CA3AF" strokeWidth="1" />
          <circle cx="220" cy="124" r="5" fill="#090A0C" />
          <circle cx="254" cy="124" r="5" fill="#090A0C" />
        </g>
      )}
      {!territory.playableInPart1 && (
        <g>
          <rect width="320" height="180" fill="rgba(10, 13, 14, 0.56)" />
          <rect x="52" y="72" width="216" height="36" rx="6" fill="#0E1315" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
          <text x="160" y="94" fill="#F3F4F6" fontSize="11" fontWeight="800" fontFamily="Montserrat, sans-serif" textAnchor="middle" letterSpacing="1">
            {territory.comingSoonStamp}
          </text>
        </g>
      )}
      {/* Parked 1986 Bounder RV silhouette on left foreground */}
      <g transform="translate(26, 94)">
        <rect x="0" y="0" width="84" height="34" rx="4" fill="#E6DCC5" />
        <rect x="0" y="18" width="84" height="6" fill="#B67B42" />
        <rect x="0" y="24" width="84" height="4" fill="#5C361D" />
        <rect x="58" y="6" width="18" height="11" fill="#2A3B47" />
        <circle cx="20" cy="34" r="7" fill="#181A1D" />
        <circle cx="64" cy="34" r="7" fill="#181A1D" />
      </g>
    </svg>
  );
}

export function TurfMapModal({ open, snap, onClose, onDriveToStage }: TurfMapModalProps) {
  const [selectedId, setSelectedId] = useState<number>(snap.stageId);
  if (!open) return null;

  const selected = TERRITORIES.find((t) => t.id === selectedId) ?? TERRITORIES[0];
  const selectedTurf = snap.turfByStage[selected.id] ?? 0;
  const canDrive =
    selected.playableInPart1 &&
    (selected.id <= snap.highestUnlockedStage || snap.freeplayMode) &&
    selected.id !== snap.stageId;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-black/60"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="hud-panel-solid rounded-2xl w-full max-w-[1040px] max-h-[88vh] overflow-hidden flex flex-col"
        onPointerDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="New Mexico Turf Map"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/12 flex items-center justify-between">
          <div>
            <h2 className="font-display font-extrabold text-base uppercase tracking-wider text-white flex items-center gap-2">
              <SvgIcon id="ico-map" className="w-5 h-5 text-[#10B981]" />
              <span>Albuquerque Territory Map</span>
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Part 2 Active: Stages 1 - 4 Playable · Stages 5 - 8 Locked for Upcoming Expansions
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Turf Map"
            className="p-2 rounded-lg hover:bg-white/10 text-[#9CA3AF] hover:text-white cursor-pointer"
          >
            <SvgIcon id="ico-close" className="w-5 h-5" />
          </button>
        </div>

        {/* Split Pane: 60% Interactive New Mexico SVG Route Map + 40% Procedural 16:9 Stage Diorama */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-y-auto">
          {/* Left 60% Map */}
          <div className="lg:col-span-7 p-5 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0B0F11]">
            <svg viewBox="0 0 112 94" className="w-full h-auto min-h-[340px]" role="group" aria-label="Territory route nodes">
              {/* Topographic contour lines */}
              <path d="M 4 82 Q 35 66 56 76 T 96 52" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.6" />
              <path d="M 8 28 Q 42 40 70 22 T 96 28" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="0.6" />
              {/* Route polyline linking all 8 stages */}
              <polyline
                points={TERRITORIES.map((t) => `${t.mapX},${t.mapY}`).join(' ')}
                fill="none"
                stroke="rgba(0, 229, 255, 0.32)"
                strokeWidth="0.9"
                strokeDasharray="2 1.6"
              />

              {TERRITORIES.map((t) => {
                const isSelected = t.id === selected.id;
                const isCurrent = t.id === snap.stageId;
                const turf = snap.turfByStage[t.id] ?? 0;
                const unlocked = t.playableInPart1 && (t.id <= snap.highestUnlockedStage || snap.freeplayMode);

                return (
                  <g
                    key={t.id}
                    transform={`translate(${t.mapX}, ${t.mapY})`}
                    onClick={() => setSelectedId(t.id)}
                    className="cursor-pointer"
                  >
                    <circle
                      r={isSelected ? 5.2 : 3.9}
                      fill={
                        !t.playableInPart1
                          ? '#1E2429'
                          : turf >= 100
                            ? '#0B5D34'
                            : unlocked
                              ? '#163B4D'
                              : '#1C2024'
                      }
                      stroke={isSelected ? '#00E5FF' : isCurrent ? '#F59E0B' : 'rgba(255,255,255,0.35)'}
                      strokeWidth={isSelected ? 1.1 : 0.6}
                    />
                    <text
                      y="1.2"
                      textAnchor="middle"
                      fill={!t.playableInPart1 ? '#6B7280' : '#FFFFFF'}
                      fontSize="3.2"
                      fontFamily="Montserrat, sans-serif"
                      fontWeight="800"
                    >
                      {t.id}
                    </text>
                    <text
                      y="8.4"
                      textAnchor="middle"
                      fill={isSelected ? '#FFFFFF' : '#9CA3AF'}
                      fontSize="2.35"
                      fontFamily="Inter, sans-serif"
                      fontWeight={isSelected ? '700' : '500'}
                    >
                      {t.name.replace(/^The\s+/i, '')}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Accessible Stage Selector Strip */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {TERRITORIES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer border transition-colors ${
                    selected.id === t.id
                      ? 'bg-[#0B5D34] border-[#34D399]/60 text-white'
                      : 'bg-white/5 border-white/10 text-[#D1D5DB] hover:bg-white/10'
                  }`}
                >
                  {t.id}. {t.name}
                </button>
              ))}
            </div>
          </div>

          {/* Right 40% Procedural Diorama & Rival Intel */}
          <div className="lg:col-span-5 p-5 flex flex-col justify-between gap-4">
            <div>
              <ProceduralStageDiorama territory={selected} />

              <div className="mt-4 flex items-baseline justify-between gap-2">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[#00E5FF] font-display font-bold">
                    Stage {selected.id} · {selected.partLabel}
                  </div>
                  <h3 className="font-display font-extrabold text-lg text-white">{selected.name}</h3>
                </div>
                {selected.playableInPart1 && (
                  <div className="text-right tabular-nums">
                    <div className="text-[10px] uppercase text-[#9CA3AF]">Dominance</div>
                    <div className="font-display font-extrabold text-base text-[#10B981]">
                      {selectedTurf.toFixed(1)}%
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-3 space-y-2 text-xs text-[#D1D5DB]">
                <div className="flex justify-between border-b border-white/8 pb-1.5">
                  <span className="text-[#9CA3AF]">Rival Syndicate</span>
                  <span className="font-semibold text-white">
                    {selected.rivalName} ({selected.syndicateName})
                  </span>
                </div>
                <div className="flex justify-between border-b border-white/8 pb-1.5">
                  <span className="text-[#9CA3AF]">Syndicate HP / Pushback</span>
                  <span className="tabular-nums text-white">
                    {selected.syndicateHP.toLocaleString()} HP · -{selected.shiftPushback}%/shift
                  </span>
                </div>
                <div className="flex justify-between border-b border-white/8 pb-1.5">
                  <span className="text-[#9CA3AF]">Target Purity</span>
                  <span className="font-semibold text-[#F59E0B]">{selected.targetPurity}</span>
                </div>
                <p className="text-[11px] text-[#D1D5DB] leading-relaxed pt-1">{selected.signatureMechanics}</p>
              </div>
            </div>

            <div>
              {!selected.playableInPart1 ? (
                <div className="w-full py-3 px-4 rounded-lg border border-white/15 bg-white/5 text-center text-xs font-display font-bold text-[#9CA3AF] flex items-center justify-center gap-2">
                  <SvgIcon id="ico-lock" className="w-4 h-4" />
                  <span>{selected.comingSoonStamp}</span>
                </div>
              ) : selected.id === snap.stageId ? (
                <div className="w-full py-3 px-4 rounded-lg border border-[#10B981]/50 bg-[#0B5D34]/25 text-center text-xs font-display font-bold text-[#34D399]">
                  RV Currently Parked Here
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!canDrive}
                  onClick={() => {
                    onDriveToStage(selected.id);
                    onClose();
                  }}
                  className="w-full py-3 px-4 rounded-lg bg-[#0B5D34] hover:bg-[#107845] disabled:opacity-40 text-white font-display font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
                >
                  {canDrive
                    ? `Drive RV to ${selected.name}`
                    : `Conquer Stage ${Math.max(1, selected.id - 1)} (100% Turf) to Unlock`}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
