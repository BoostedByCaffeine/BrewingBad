import React from 'react';
import { SvgIcon } from './IconSprite';

interface TitleScreenProps {
  hasSave: boolean;
  part1Completed: boolean;
  rendererBackend: 'WebGPU' | 'WebGL2';
  onStartNew: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
}

export function TitleScreen({
  hasSave,
  part1Completed,
  rendererBackend,
  onStartNew,
  onContinue,
  onOpenSettings,
  onOpenCredits,
}: TitleScreenProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between p-10 pointer-events-none"
      style={{
        background:
          'linear-gradient(95deg, rgba(10, 13, 14, 0.86) 0%, rgba(10, 13, 14, 0.56) 38%, rgba(10, 13, 14, 0.08) 72%, rgba(10, 13, 14, 0.16) 100%)',
      }}
    >
      {/* Top Studio Attribution */}
      <div className="flex items-center justify-between pointer-events-auto" onPointerDown={(e) => e.stopPropagation()}>
        <div className="text-xs tracking-[0.22em] uppercase text-[#D6D3D1] font-display font-semibold">
          BoostedByCaffeine Studios <span className="text-[#9CA3AF]">·</span> Part 2: Cartel Retaliation
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenSettings}
            className="hud-surface px-3.5 py-2 rounded-lg text-xs font-medium text-[#E5E7EB] hover:border-[#00E5FF]/60 transition-colors flex items-center gap-2 cursor-pointer"
          >
            <SvgIcon id="ico-settings" className="w-4 h-4 text-[#F59E0B]" />
            <span>Settings</span>
          </button>
          <button
            type="button"
            onClick={onOpenCredits}
            className="hud-surface px-3.5 py-2 rounded-lg text-xs font-medium text-[#E5E7EB] hover:border-[#00E5FF]/60 transition-colors flex items-center gap-2 cursor-pointer"
          >
            <SvgIcon id="ico-periodic-tile" className="w-4 h-4 text-[#10B981]" />
            <span>Credits</span>
          </button>
        </div>
      </div>

      {/* Left-Third Bespoke Periodic-Table SVG Lockup over Calm Negative Space */}
      <div
        className="max-w-xl my-auto pointer-events-auto"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <svg
          viewBox="0 0 540 206"
          className="w-full max-w-[490px] h-auto mb-5 drop-shadow-[0_12px_28px_rgba(0,0,0,0.75)]"
          role="img"
          aria-label="Brewing Bad"
        >
          <defs>
            <linearGradient id="brTileGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#128048" />
              <stop offset="100%" stopColor="#073D22" />
            </linearGradient>
          </defs>
          {/* Row 1: [Br] ewing */}
          <rect x="6" y="8" width="90" height="90" rx="6" fill="url(#brTileGrad)" stroke="#E5F7EC" strokeWidth="2.5" />
          <text x="15" y="28" fill="#B7E4C7" fontFamily="Montserrat, sans-serif" fontSize="13" fontWeight="700">35</text>
          <text x="86" y="28" fill="#B7E4C7" fontFamily="Montserrat, sans-serif" fontSize="11" fontWeight="600" textAnchor="end">79.9</text>
          <text x="51" y="74" fill="#FFFFFF" fontFamily="Montserrat, sans-serif" fontSize="48" fontWeight="900" textAnchor="middle">Br</text>
          <text x="108" y="76" fill="#F3F4F6" fontFamily="Libre Baskerville, Georgia, serif" fontSize="60" fontWeight="700" letterSpacing="1">ewing</text>

          {/* Row 2: [Ba] d */}
          <rect x="82" y="108" width="90" height="90" rx="6" fill="url(#brTileGrad)" stroke="#E5F7EC" strokeWidth="2.5" />
          <text x="91" y="128" fill="#B7E4C7" fontFamily="Montserrat, sans-serif" fontSize="13" fontWeight="700">56</text>
          <text x="162" y="128" fill="#B7E4C7" fontFamily="Montserrat, sans-serif" fontSize="11" fontWeight="600" textAnchor="end">137.3</text>
          <text x="127" y="174" fill="#FFFFFF" fontFamily="Montserrat, sans-serif" fontSize="48" fontWeight="900" textAnchor="middle">Ba</text>
          <text x="184" y="176" fill="#F3F4F6" fontFamily="Libre Baskerville, Georgia, serif" fontSize="60" fontWeight="700" letterSpacing="1">d</text>
        </svg>

        <p className="font-serif-title italic text-xl text-[#F5D08A] mb-7 text-stroke-dark">
          Pure roasts. Bad intentions.
        </p>

        {/* Primary Menu Actions (<= 3 actions total) */}
        <div className="flex flex-wrap items-center gap-3.5">
          {hasSave ? (
            <>
              <button
                type="button"
                data-start="true"
                onClick={onContinue}
                className="px-7 py-3.5 rounded-lg bg-[#0B5D34] hover:bg-[#107845] border border-[#34D399]/50 text-white font-display font-bold tracking-wider uppercase text-sm shadow-[0_10px_28px_rgba(11,93,52,0.5)] transition-transform active:scale-[0.98] cursor-pointer flex items-center gap-2.5"
              >
                <SvgIcon id="ico-flask" className="w-5 h-5 text-[#00E5FF]" />
                <span>{part1Completed ? 'Continue Freeplay' : 'Resume Shift'}</span>
              </button>
              <button
                type="button"
                onClick={onStartNew}
                className="hud-surface px-6 py-3.5 rounded-lg hover:border-[#F59E0B]/70 text-[#F3F4F6] font-display font-semibold tracking-wider uppercase text-xs transition-colors cursor-pointer"
              >
                Start Fresh Run
              </button>
            </>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onStartNew}
              className="px-8 py-4 rounded-lg bg-[#0B5D34] hover:bg-[#107845] border border-[#34D399]/55 text-white font-display font-bold tracking-wider uppercase text-sm shadow-[0_12px_32px_rgba(11,93,52,0.55)] transition-transform active:scale-[0.98] cursor-pointer flex items-center gap-2.5"
            >
              <SvgIcon id="ico-flask" className="w-5 h-5 text-[#00E5FF]" />
              <span>Start Shift</span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom Safe Margin: Single Flat Control-Hint Line */}
      <div className="flex items-center justify-between text-xs text-[#D1D5DB] text-stroke-dark">
        <div>
          1-5 Lab Stations <span className="mx-1.5 text-[#6B7280]">·</span> E Smart Step{' '}
          <span className="mx-1.5 text-[#6B7280]">·</span> Space Boil <span className="mx-1.5 text-[#6B7280]">·</span> X Stash{' '}
          <span className="mx-1.5 text-[#6B7280]">·</span> R Recipes <span className="mx-1.5 text-[#6B7280]">·</span> I Pantry{' '}
          <span className="mx-1.5 text-[#6B7280]">·</span> M Turf <span className="mx-1.5 text-[#6B7280]">·</span> F Gear
        </div>
        <div className="text-[#9CA3AF] tabular-nums">
          {rendererBackend} · Desktop Edition v1.2
        </div>
      </div>
    </div>
  );
}
