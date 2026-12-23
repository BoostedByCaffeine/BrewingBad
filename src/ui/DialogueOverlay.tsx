import React from 'react';
import type { DialogueMessage } from '../game/types';
import { SvgIcon } from './IconSprite';

interface DialogueOverlayProps {
  modeA: DialogueMessage | null;
  modeB: DialogueMessage | null;
  onAdvanceModeA: () => void;
  onSkipTutorial: () => void;
}

function CharacterPortraitSvg({
  portraitId,
  accentColor,
  compact = false,
}: {
  portraitId: string;
  accentColor: string;
  compact?: boolean;
}) {
  const iconMap: Record<string, string> = {
    jesse: 'ico-chili-p',
    walter: 'ico-periodic-tile',
    tuco: 'ico-bolt',
    hank: 'ico-shield-warning',
    tio: 'ico-bell-ringing',
    jane: 'ico-sparkle',
    twins: 'ico-skull',
    pixelilo: 'ico-pixelilo-badge',
    jolz: 'ico-sparkle',
    secret: 'ico-cup',
  };
  return (
    <div
      className={`${compact ? 'w-9 h-9' : 'w-12 h-12'} rounded-lg flex items-center justify-center shrink-0 bg-[#12171A] border`}
      style={{ borderColor: `${accentColor}88` }}
    >
      <SvgIcon
        id={iconMap[portraitId] ?? 'ico-flask'}
        className={compact ? 'w-4.5 h-4.5' : 'w-6 h-6'}
        style={{ color: accentColor }}
      />
    </div>
  );
}

export function DialogueOverlay({ modeA, modeB, onAdvanceModeA, onSkipTutorial }: DialogueOverlayProps) {
  return (
    <>
      {/* Mode B: Live Non-Blocking Callout relocated to Top-Center below Threat Strip (keeps center & lower stations 100% clear) */}
      {modeB && !modeA && (
        <div
          className="fixed top-[68px] left-1/2 -translate-x-1/2 z-30 pointer-events-none max-w-lg w-[88vw]"
          data-testid="dialogue-mode-b"
        >
          <div
            className="hud-panel-solid rounded-xl px-3.5 py-2.5 flex items-center gap-3"
            style={{ borderColor: `${modeB.accentColor}75` }}
          >
            <CharacterPortraitSvg portraitId={modeB.portraitId} accentColor={modeB.accentColor} compact />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="font-display font-bold text-xs text-white">{modeB.speaker}</span>
                <span
                  className="text-[10px] uppercase tracking-wider font-semibold truncate"
                  style={{ color: modeB.accentColor }}
                >
                  {modeB.role}
                </span>
              </div>
              <p className="text-xs text-[#F3F4F6] leading-snug mt-0.5">{modeB.text}</p>
            </div>
          </div>
        </div>
      )}

      {/* Mode A: Focused Story / Tutorial Dialogue Card (pauses timers, >14:1 contrast) */}
      {modeA && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center pb-10 px-6 bg-black/45"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            className="hud-panel-solid rounded-2xl p-6 max-w-2xl w-full"
            style={{ borderColor: `${modeA.accentColor}99` }}
            role="dialog"
            aria-label={`${modeA.speaker} dialogue`}
          >
            <div className="flex items-start gap-4">
              <CharacterPortraitSvg portraitId={modeA.portraitId} accentColor={modeA.accentColor} />
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <h2 className="font-display font-extrabold text-base text-white">{modeA.speaker}</h2>
                    <div className="text-xs font-medium" style={{ color: modeA.accentColor }}>
                      {modeA.role}
                    </div>
                  </div>
                  <span className="text-[11px] text-[#9CA3AF]">Press Space to continue</span>
                </div>

                <p className="text-[15px] text-[#F9FAFB] leading-relaxed mt-3">{modeA.text}</p>

                <div className="mt-5 flex items-center justify-end gap-3">
                  {modeA.skipLabel && (
                    <button
                      type="button"
                      onClick={onSkipTutorial}
                      className="px-4 py-2 rounded-lg border border-white/15 text-xs font-medium text-[#D1D5DB] hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      {modeA.skipLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onAdvanceModeA}
                    className="px-5 py-2 rounded-lg bg-[#0B5D34] hover:bg-[#107845] border border-[#34D399]/50 text-white font-display font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    {modeA.actionLabel ?? 'Continue'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
