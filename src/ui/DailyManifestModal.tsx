import React from 'react';
import type { GameSnapshot } from '../game/types';
import { SvgIcon } from './IconSprite';

interface DailyManifestModalProps {
  snap: GameSnapshot;
  onNextShift: (stageId?: number) => void;
  onRollCredits: () => void;
  onEnterFreeplay: () => void;
}

export function DailyManifestModal({
  snap,
  onNextShift,
  onRollCredits,
  onEnterFreeplay,
}: DailyManifestModalProps) {
  const summary = snap.shiftSummary;
  if (!summary) return null;

  if (snap.phase === 'victory') {
    const isPart2 = summary.part2Victory || snap.stageId >= 4;
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/72"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div
          className="hud-panel-solid border-[#00E5FF]/60 rounded-2xl p-8 max-w-xl w-full"
          role="dialog"
          aria-label={isPart2 ? 'Part 2 Milestone Victory' : 'Part 1 Milestone Victory'}
        >
          <div className="text-xs uppercase tracking-[0.2em] text-[#00E5FF] font-display font-bold">
            {isPart2 ? 'Part 2 Complete · Cartel Retaliation' : 'Part 1 Complete · The Desert Hustle'}
          </div>
          <h2 className="font-display font-black text-3xl text-white mt-1">
            {isPart2 ? 'You Survived The Twins.' : 'You Own The Junkyard.'}
          </h2>
          {isPart2 ? (
            <p className="text-sm text-[#E5E7EB] leading-relaxed mt-3">
              You survived the Twins. Now the suits at Courthouse Plaza and Los Caf&eacute; Hermanos want a piece of your blue formula.{' '}
              <strong className="text-[#F59E0B]">Part 3: The Corporate Empire — Coming Soon.</strong> Your cash, unlocks, and save file carry over.
            </p>
          ) : (
            <p className="text-sm text-[#E5E7EB] leading-relaxed mt-3">
              You beat Tuco at the Junkyard. Word just crossed the border — Tio Salaman-caf&eacute; and the Twins are waiting in the South Valley.{' '}
              <strong className="text-[#00E5FF]">Stage 3: The South Valley is now unlocked!</strong>
            </p>
          )}

          <div className="grid grid-cols-3 gap-3 mt-6">
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[11px] text-[#9CA3AF] uppercase">Total Cups</div>
              <div className="font-display font-extrabold text-xl text-white tabular-nums mt-0.5">
                {snap.stats.totalCupsBrewed}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[11px] text-[#9CA3AF] uppercase">Peak Purity</div>
              <div className="font-display font-extrabold text-xl text-[#00E5FF] tabular-nums mt-0.5">
                {snap.stats.highestPurity.toFixed(1)}%
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[11px] text-[#9CA3AF] uppercase">Total Earned</div>
              <div className="font-display font-extrabold text-xl text-[#10B981] tabular-nums mt-0.5">
                ${snap.stats.totalCashEarned}
              </div>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onRollCredits}
              className="px-5 py-2.5 rounded-lg border border-white/15 text-xs font-display font-bold uppercase tracking-wider text-[#E5E7EB] hover:bg-white/10 cursor-pointer"
            >
              Roll Credits
            </button>
            {!isPart2 ? (
              <button
                type="button"
                data-start="true"
                onClick={() => onNextShift(3)}
                className="px-6 py-2.5 rounded-lg bg-[#0B5D34] hover:bg-[#107845] border border-[#34D399]/60 text-white font-display font-bold text-xs uppercase tracking-wider cursor-pointer"
              >
                Drive to Stage 3: South Valley
              </button>
            ) : (
              <button
                type="button"
                data-start="true"
                onClick={onEnterFreeplay}
                className="px-6 py-2.5 rounded-lg bg-[#0B5D34] hover:bg-[#107845] border border-[#34D399]/60 text-white font-display font-bold text-xs uppercase tracking-wider cursor-pointer"
              >
                Continue in Freeplay
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (snap.phase !== 'manifest') return null;

  const showHeatRow = summary.stageId >= 3 || summary.deaHeatBefore > 0 || summary.deaHeatAfter > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/68"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="hud-panel-solid rounded-2xl p-7 max-w-lg w-full"
        role="dialog"
        aria-label="Daily Shift Manifest"
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#F59E0B] font-display font-bold">
              Shift {summary.shiftNumber} Ledger · {summary.stageName}
            </div>
            <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
              {summary.stageConquered ? 'Territory Conquered' : 'Daily Shift Manifest'}
            </h2>
          </div>
          <SvgIcon id="ico-periodic-tile" className="w-8 h-8 text-[#10B981]" />
        </div>

        {summary.rvImpounded && (
          <div className="mt-4 p-3 rounded-lg border border-[#EF4444]/75 bg-[#EF4444]/15 flex items-start gap-2.5">
            <SvgIcon id="ico-shield-warning" className="w-5 h-5 text-[#EF4444] shrink-0 mt-0.5" />
            <div className="text-xs text-[#FECACA] leading-snug">
              <strong className="font-display font-extrabold uppercase text-[#EF4444]">RV IMPOUNDED!</strong>{' '}
              DEA Heat hit 100%. Agents seized <strong className="text-white">${summary.impoundSeizedCash}</strong> (50% cash) and reset Heat to 40%.
            </div>
          </div>
        )}

        <div className="mt-5 space-y-2.5 text-sm">
          <div className="flex justify-between border-b border-white/10 pb-2">
            <span className="text-[#9CA3AF]">Cups Served / Walkouts</span>
            <span className="font-display font-bold text-white tabular-nums">
              {summary.cupsServed} served · {summary.walkouts} lost
            </span>
          </div>
          <div className="flex justify-between border-b border-white/10 pb-2">
            <span className="text-[#9CA3AF]">Average / Peak Purity</span>
            <span className="font-display font-bold text-[#00E5FF] tabular-nums">
              {summary.averagePurity.toFixed(1)}% / {summary.peakPurity.toFixed(1)}%
            </span>
          </div>
          <div className="flex justify-between border-b border-white/10 pb-2">
            <span className="text-[#9CA3AF]">Shift Revenue (Tips)</span>
            <span className="font-display font-bold text-[#10B981] tabular-nums">
              +${summary.cashEarned} (${summary.tipBonusEarned} tips)
            </span>
          </div>
          {showHeatRow && (
            <div className="flex justify-between border-b border-white/10 pb-2">
              <span className="text-[#9CA3AF]">DEA Heat (Overnight -8.0%)</span>
              <span className="font-display font-bold text-[#F59E0B] tabular-nums">
                {summary.deaHeatBefore.toFixed(0)}% → {summary.deaHeatAfter.toFixed(0)}%
              </span>
            </div>
          )}
          <div className="flex justify-between pb-1">
            <span className="text-[#9CA3AF]">Turf Dominance (Rival Pushback)</span>
            <span className="font-display font-bold text-white tabular-nums">
              {summary.turfAfter.toFixed(1)}% ({summary.rivalPushback > 0 ? `-${summary.rivalPushback}%` : 'Locked 100%'})
            </span>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          {summary.stageConquered && summary.stageId === 1 ? (
            <button
              type="button"
              data-start="true"
              onClick={() => onNextShift(2)}
              className="px-6 py-3 rounded-lg bg-[#0B5D34] hover:bg-[#107845] text-white font-display font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              Drive to Stage 2: The Junkyard
            </button>
          ) : summary.stageConquered && summary.stageId === 2 ? (
            <button
              type="button"
              data-start="true"
              onClick={() => onNextShift(3)}
              className="px-6 py-3 rounded-lg bg-[#0B5D34] hover:bg-[#107845] text-white font-display font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              Drive to Stage 3: South Valley
            </button>
          ) : summary.stageConquered && summary.stageId === 3 ? (
            <button
              type="button"
              data-start="true"
              onClick={() => onNextShift(4)}
              className="px-6 py-3 rounded-lg bg-[#0B5D34] hover:bg-[#107845] text-white font-display font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              Drive to Stage 4: Superstore Lot
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={() => onNextShift()}
              className="px-6 py-3 rounded-lg bg-[#0B5D34] hover:bg-[#107845] text-white font-display font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              Start Next Shift
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
