import React from 'react';
import type { FloatingTagEvent, ProjectedBubble } from '../game/types';
import { SvgIcon } from './IconSprite';

interface WorldToScreenOverlayProps {
  bubbles: ProjectedBubble[];
  floatingTags: FloatingTagEvent[];
}

/**
 * Native-DPI DOM projection layer positioned strictly via transform: translate3d(x, y, 0).
 * Styled as crisp Industrial Thermal Lab Order Tickets so world projections feel cohesive
 * with the RV chemistry bench while staying strictly pointer-events-none.
 */
export function WorldToScreenOverlay({ bubbles, floatingTags }: WorldToScreenOverlayProps) {
  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {bubbles.map((b) => {
        if (!b.visible) return null;

        // Salamancafe Twins: silent monochrome silver-bordered icon-only dual-sync ticket
        if (b.iconOnly && b.monochrome) {
          const syncPct = typeof b.syncTimer === 'number' ? Math.max(0.02, Math.min(1, b.syncTimer / 5)) : null;
          return (
            <div
              key={b.id}
              className="absolute top-0 left-0 will-change-transform"
              style={{
                transform: `translate3d(${Math.round(b.x)}px, ${Math.round(b.y)}px, 0) translate3d(-50%, -100%, 0)`,
              }}
              data-testid={`bubble-${b.id}`}
            >
              <div className="lab-ticket rounded-sm px-2.5 py-2 min-w-[132px] max-w-[178px] border-l-[3px] border-l-[#E2E8F0]">
                <div className="flex items-center justify-center gap-2">
                  {(b.icons ?? []).map((ico, idx) => (
                    <SvgIcon key={`${b.id}-${idx}`} id={ico} className="w-4 h-4 text-[#E5E7EB]" />
                  ))}
                </div>
                {syncPct !== null && (
                  <div className="mt-1.5 h-1.5 bg-white/15 overflow-hidden">
                    <div
                      className="h-full origin-left bg-[#E5E7EB]"
                      style={{ transform: `scaleX(${syncPct})` }}
                    />
                  </div>
                )}
                {typeof b.patience === 'number' && syncPct === null && (
                  <div className="mt-1.5 h-1 bg-white/12 overflow-hidden">
                    <div
                      className="h-full origin-left bg-[#CBD5E1]"
                      style={{ transform: `scaleX(${Math.max(0.02, b.patience / 100)})` }}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        }

        const accent = b.accent ?? '#D9A04A';
        return (
          <div
            key={b.id}
            className="absolute top-0 left-0 will-change-transform"
            style={{
              transform: `translate3d(${Math.round(b.x)}px, ${Math.round(b.y)}px, 0) translate3d(-50%, -100%, 0)`,
            }}
            data-testid={`bubble-${b.id}`}
          >
            <div
              className="lab-ticket rounded-sm px-2.5 py-1.5 min-w-[152px] max-w-[218px]"
              style={{ borderLeft: `3px solid ${accent}` }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-display font-bold text-white truncate tracking-tight">
                  {b.title}
                </span>
                {b.badge && (
                  <span
                    className="font-mono-tech text-[9px] font-extrabold uppercase tracking-wider whitespace-nowrap"
                    style={{ color: accent }}
                  >
                    {b.badge}
                  </span>
                )}
              </div>

              {b.icons && b.icons.length > 0 ? (
                <div className="flex items-center gap-1.5 mt-1 pt-1 border-t border-white/10">
                  {b.icons.map((ico, idx) => (
                    <SvgIcon key={`${b.id}-${idx}`} id={ico} className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />
                  ))}
                  {b.subtitle && (
                    <span className="font-mono-tech text-[9px] text-[#D1D5DB] truncate ml-0.5 uppercase">
                      {b.subtitle}
                    </span>
                  )}
                </div>
              ) : (
                b.subtitle && (
                  <div className="font-mono-tech text-[9px] text-[#D1D5DB] mt-1 pt-1 border-t border-white/10 truncate uppercase">
                    {b.subtitle}
                  </div>
                )
              )}

              {typeof b.patience === 'number' && (
                <div className="mt-1.5 h-[4px] bg-white/12 overflow-hidden">
                  <div
                    className="h-full origin-left"
                    style={{
                      backgroundColor: b.patience < 35 ? '#EF4444' : b.patience < 60 ? '#F59E0B' : '#10B981',
                      transform: `scaleX(${Math.max(0.02, b.patience / 100)})`,
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Floating Window Payout & Purity Tags — strictly GPU-composited translate3d */}
      {floatingTags.map((tag) => (
        <div
          key={tag.id}
          className="absolute top-0 left-0 will-change-transform"
          style={{
            transform: `translate3d(${Math.round(tag.x)}px, ${Math.round(tag.y)}px, 0)`,
          }}
        >
          <div className="animate-float-tag text-center">
            <div
              className="font-mono-tech font-extrabold text-2xl text-stroke-dark"
              style={{ color: tag.color }}
            >
              {tag.text}
            </div>
            {tag.subtext && (
              <div className="font-display font-bold text-[10px] uppercase tracking-widest text-white text-stroke-dark">
                {tag.subtext}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
