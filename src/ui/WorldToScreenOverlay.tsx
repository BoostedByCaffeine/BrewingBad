import React from 'react';
import type { FloatingTagEvent, ProjectedBubble } from '../game/types';
import { SvgIcon } from './IconSprite';

interface WorldToScreenOverlayProps {
  bubbles: ProjectedBubble[];
  floatingTags: FloatingTagEvent[];
}

/**
 * Native-DPI DOM projection layer positioned strictly via transform: translate3d(x, y, 0).
 * Never mutates CSS top/left and stays pointer-events-none so 3D station raycasting works seamlessly.
 */
export function WorldToScreenOverlay({ bubbles, floatingTags }: WorldToScreenOverlayProps) {
  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {bubbles.map((b) => {
        if (!b.visible) return null;

        // Salamancafe Twins: silent monochrome silver-bordered icon-only bubble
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
              <div className="hud-surface rounded-lg px-2.5 py-2 min-w-[132px] max-w-[176px] border-[#D1D5DB]/85 bg-[#0C0E10]/92">
                <div className="flex items-center justify-center gap-2">
                  {(b.icons ?? []).map((ico, idx) => (
                    <SvgIcon key={`${b.id}-${idx}`} id={ico} className="w-4 h-4 text-[#E5E7EB]" />
                  ))}
                </div>
                {syncPct !== null && (
                  <div className="mt-1.5 h-1.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full origin-left bg-[#E5E7EB]"
                      style={{ transform: `scaleX(${syncPct})` }}
                    />
                  </div>
                )}
                {typeof b.patience === 'number' && syncPct === null && (
                  <div className="mt-1.5 h-1 rounded-full bg-white/12 overflow-hidden">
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

        // Compact icon-first world badges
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
              className="hud-surface rounded-lg px-2.5 py-1.5 min-w-[144px] max-w-[198px]"
              style={{ borderColor: `${b.accent ?? '#F59E0B'}80` }}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-display font-bold text-white truncate">{b.title}</span>
                {b.badge && (
                  <span
                    className="text-[9px] font-display font-extrabold uppercase tracking-wide whitespace-nowrap"
                    style={{ color: b.accent ?? '#EF4444' }}
                  >
                    {b.badge}
                  </span>
                )}
              </div>

              {b.icons && b.icons.length > 0 ? (
                <div className="flex items-center gap-1.5 mt-1">
                  {b.icons.map((ico, idx) => (
                    <SvgIcon key={`${b.id}-${idx}`} id={ico} className="w-3.5 h-3.5 text-[#00E5FF]" />
                  ))}
                  {b.subtitle && (
                    <span className="text-[10px] text-[#9CA3AF] truncate ml-0.5">{b.subtitle}</span>
                  )}
                </div>
              ) : (
                b.subtitle && <div className="text-[10px] text-[#D1D5DB] mt-0.5 truncate">{b.subtitle}</div>
              )}

              {typeof b.patience === 'number' && (
                <div className="mt-1.5 h-1 rounded-full bg-white/12 overflow-hidden">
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
              className="font-display font-black text-2xl tabular-nums text-stroke-dark"
              style={{ color: tag.color }}
            >
              {tag.text}
            </div>
            {tag.subtext && (
              <div className="font-display font-bold text-[11px] uppercase tracking-wider text-white text-stroke-dark">
                {tag.subtext}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
