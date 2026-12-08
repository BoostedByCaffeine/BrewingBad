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
        return (
          <div
            key={b.id}
            className="absolute top-0 left-0 will-change-transform"
            style={{
              transform: `translate3d(${Math.round(b.x)}px, ${Math.round(b.y)}px, 0) translate3d(-50%, -100%, 0)`,
            }}
          >
            <div
              className="hud-surface rounded-lg px-3 py-2 min-w-[168px] max-w-[235px]"
              style={{ borderColor: `${b.accent ?? '#F59E0B'}80` }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-display font-bold text-white truncate">{b.title}</span>
                {b.badge && (
                  <span
                    className="text-[10px] font-display font-extrabold uppercase tracking-wide whitespace-nowrap"
                    style={{ color: b.accent ?? '#EF4444' }}
                  >
                    {b.badge}
                  </span>
                )}
              </div>
              {b.subtitle && <div className="text-[11px] text-[#D1D5DB] mt-0.5 truncate">{b.subtitle}</div>}

              {b.icons && b.icons.length > 0 && (
                <div className="flex items-center gap-1.5 mt-1.5">
                  {b.icons.map((ico, idx) => (
                    <SvgIcon key={`${b.id}-${idx}`} id={ico} className="w-3.5 h-3.5 text-[#00E5FF]" />
                  ))}
                </div>
              )}

              {typeof b.patience === 'number' && (
                <div className="mt-1.5 h-1.5 rounded-full bg-white/12 overflow-hidden">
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

      {/* Floating Window Payout & Purity Tags */}
      {floatingTags.map((tag) => (
        <div
          key={tag.id}
          className="absolute top-0 left-0 animate-float-tag text-center"
          style={{
            left: `${Math.round(tag.x)}px`,
            top: `${Math.round(tag.y)}px`,
          }}
        >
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
      ))}
    </div>
  );
}
