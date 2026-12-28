import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import type { FloatingTagEvent, ProjectedBubble } from '../game/types';
import { SvgIcon } from './IconSprite';

export interface WorldOverlayController {
  /**
   * Direct GPU-composited DOM transform & urgency-bar update at 60 FPS
   * without triggering React reconciliation on every frame.
   */
  updateTransforms: (bubbles: ProjectedBubble[]) => void;
}

interface WorldToScreenOverlayProps {
  bubbles: ProjectedBubble[];
  floatingTags: FloatingTagEvent[];
}

function getBarColor(ratio: number, accent?: string, isPatience = false): string {
  if (!isPatience) return accent ?? '#00E5FF';
  if (ratio < 0.35) return '#EF4444';
  if (ratio < 0.6) return '#F59E0B';
  return '#10B981';
}

function computeBarRatio(b: ProjectedBubble): number | null {
  if (typeof b.syncTimer === 'number') {
    return Math.max(0.02, Math.min(1, b.syncTimer / 5));
  }
  if (typeof b.urgencyRatio === 'number') {
    return Math.max(0.02, Math.min(1, b.urgencyRatio));
  }
  if (typeof b.patience === 'number') {
    return Math.max(0.02, Math.min(1, b.patience / 100));
  }
  return null;
}

/**
 * Native-DPI DOM projection layer positioned strictly via transform: translate3d(x, y, 0).
 * - Structural bubble mounts/unmounts flow through React only when bubble content changes.
 * - Continuous 60Hz screen coordinates and urgency bar scales mutate cached DOM nodes directly.
 * - Special NPCs (Tuco, Jane, Hank, Twins, Express Curb Runners, Jolz, Secret Cameos, Sprout, Tio)
 *   display a crisp geometric diamond signifier + single concise action verb + keybind/click cue.
 */
export const WorldToScreenOverlay = forwardRef<WorldOverlayController, WorldToScreenOverlayProps>(
  function WorldToScreenOverlay({ bubbles, floatingTags }, ref) {
    const bubbleNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
    const barNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());

    useImperativeHandle(
      ref,
      () => ({
        updateTransforms(nextBubbles: ProjectedBubble[]) {
          const seen = new Set<string>();
          for (let i = 0; i < nextBubbles.length; i++) {
            const b = nextBubbles[i];
            seen.add(b.id);
            const node = bubbleNodesRef.current.get(b.id);
            if (!node) continue;
            if (!b.visible) {
              node.style.opacity = '0';
              continue;
            }
            node.style.opacity = '1';
            node.style.transform = `translate3d(${Math.round(b.x)}px, ${Math.round(b.y)}px, 0) translate3d(-50%, -100%, 0)`;

            const bar = barNodesRef.current.get(b.id);
            if (bar) {
              const ratio = computeBarRatio(b);
              if (ratio !== null) {
                bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
                const isPatience = typeof b.patience === 'number' && typeof b.syncTimer !== 'number' && typeof b.urgencyRatio !== 'number';
                if (isPatience) {
                  bar.style.backgroundColor = getBarColor(ratio, b.accent, true);
                }
              }
            }
          }

          bubbleNodesRef.current.forEach((node, id) => {
            if (!seen.has(id)) {
              node.style.opacity = '0';
            }
          });
        },
      }),
      []
    );

    const bindBubbleNode = (id: string) => (el: HTMLDivElement | null) => {
      if (el) bubbleNodesRef.current.set(id, el);
      else bubbleNodesRef.current.delete(id);
    };

    const bindBarNode = (id: string) => (el: HTMLDivElement | null) => {
      if (el) barNodesRef.current.set(id, el);
      else barNodesRef.current.delete(id);
    };

    return (
      <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
        {bubbles.map((b) => {
          if (!b.visible) return null;
          const accent = b.accent ?? '#D9A04A';
          const barRatio = computeBarRatio(b);
          const isPatienceBar =
            typeof b.patience === 'number' && typeof b.syncTimer !== 'number' && typeof b.urgencyRatio !== 'number';

          // Salamancafe Twins: monochrome silver geometric diamond + silent icon-only dual-sync card
          if (b.iconOnly && b.monochrome) {
            return (
              <div
                key={b.id}
                ref={bindBubbleNode(b.id)}
                className="absolute top-0 left-0 will-change-transform flex flex-col items-center"
                style={{
                  transform: `translate3d(${Math.round(b.x)}px, ${Math.round(b.y)}px, 0) translate3d(-50%, -100%, 0)`,
                }}
                data-testid={`bubble-${b.id}`}
              >
                {/* Geometric silver diamond signifier */}
                <div className="mb-1.5 flex items-center justify-center">
                  <div className="w-6 h-6 rotate-45 bg-[#0A0D0E]/92 border border-[#E2E8F0] flex items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
                    <SvgIcon
                      id={b.specialIcon ?? 'ico-skull'}
                      className="w-3.5 h-3.5 -rotate-45 text-[#F8FAFC]"
                    />
                  </div>
                </div>
                <div className="lab-ticket rounded-sm px-2.5 py-2 min-w-[138px] max-w-[186px] border border-[#E2E8F0]/40">
                  <div className="flex items-center justify-center gap-2">
                    {(b.icons ?? []).map((ico, idx) => (
                      <SvgIcon key={`${b.id}-${idx}`} id={ico} className="w-4 h-4 text-[#E5E7EB]" />
                    ))}
                  </div>
                  {(b.actionPrompt || b.actionKey) && (
                    <div className="mt-1.5 pt-1 border-t border-white/12 flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-[9px] font-bold uppercase tracking-wider text-[#F1F5F9]">
                        {b.actionPrompt}
                      </span>
                      {b.actionKey && (
                        <span className="font-mono-tech text-[9px] font-extrabold uppercase px-1 py-0.5 bg-white/12 text-white border border-white/25 rounded-[2px]">
                          {b.actionKey}
                        </span>
                      )}
                    </div>
                  )}
                  {barRatio !== null && (
                    <div className="mt-1.5 h-[3px] bg-white/15 overflow-hidden">
                      <div
                        ref={bindBarNode(b.id)}
                        className="h-full origin-left bg-[#E5E7EB]"
                        style={{ transform: `scaleX(${barRatio})` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          }

          // Special NPCs: Distinct geometric diamond badge + single concise verb + explicit keybind/click cue
          if (b.isSpecial) {
            return (
              <div
                key={b.id}
                ref={bindBubbleNode(b.id)}
                className="absolute top-0 left-0 will-change-transform flex flex-col items-center"
                style={{
                  transform: `translate3d(${Math.round(b.x)}px, ${Math.round(b.y)}px, 0) translate3d(-50%, -100%, 0)`,
                }}
                data-testid={`bubble-${b.id}`}
              >
                {/* Floating Geometric Diamond Signifier (zero pulsing dots, crisp brass/accent framing) */}
                <div className="mb-1.5 flex items-center justify-center">
                  <div
                    className="w-6 h-6 rotate-45 bg-[#0A0D0E]/92 flex items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
                    style={{ border: `1.5px solid ${accent}` }}
                  >
                    <SvgIcon
                      id={b.specialIcon ?? 'ico-sparkle'}
                      className="w-3.5 h-3.5 -rotate-45"
                      style={{ color: accent }}
                    />
                  </div>
                </div>

                <div
                  className="lab-ticket rounded-sm px-2.5 py-1.5 min-w-[164px] max-w-[232px]"
                  style={{ borderTop: `2px solid ${accent}` }}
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

                  {b.icons && b.icons.length > 0 && (
                    <div className="flex items-center gap-1.5 mt-1 pt-1 border-t border-white/10">
                      {b.icons.map((ico, idx) => (
                        <SvgIcon key={`${b.id}-${idx}`} id={ico} className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />
                      ))}
                      {b.subtitle && (
                        <span className="font-mono-tech text-[9px] text-[#CBD5E1] truncate ml-0.5 uppercase">
                          {b.subtitle}
                        </span>
                      )}
                    </div>
                  )}

                  {(b.actionPrompt || b.actionKey) && (
                    <div className="mt-1 pt-1 border-t border-white/12 flex items-center justify-between gap-2">
                      <span
                        className="font-mono-tech text-[9px] font-extrabold uppercase tracking-wider truncate"
                        style={{ color: accent }}
                      >
                        {b.actionPrompt ?? b.subtitle}
                      </span>
                      {b.actionKey && (
                        <span
                          className="font-mono-tech text-[9px] font-extrabold uppercase px-1.5 py-[1px] rounded-[2px] whitespace-nowrap bg-white/10 text-white"
                          style={{ border: `1px solid ${accent}66` }}
                        >
                          {b.actionKey}
                        </span>
                      )}
                    </div>
                  )}

                  {barRatio !== null && (
                    <div className="mt-1.5 h-[3px] bg-white/12 overflow-hidden">
                      <div
                        ref={bindBarNode(b.id)}
                        className="h-full origin-left"
                        style={{
                          backgroundColor: getBarColor(barRatio, accent, isPatienceBar),
                          transform: `scaleX(${barRatio})`,
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          }

          // Standard Regular Customer Order Ticket
          return (
            <div
              key={b.id}
              ref={bindBubbleNode(b.id)}
              className="absolute top-0 left-0 will-change-transform"
              style={{
                transform: `translate3d(${Math.round(b.x)}px, ${Math.round(b.y)}px, 0) translate3d(-50%, -100%, 0)`,
              }}
              data-testid={`bubble-${b.id}`}
            >
              <div
                className="lab-ticket rounded-sm px-2.5 py-1.5 min-w-[152px] max-w-[218px]"
                style={{ borderTop: `2px solid ${accent}` }}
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

                {barRatio !== null && (
                  <div className="mt-1.5 h-[3px] bg-white/12 overflow-hidden">
                    <div
                      ref={bindBarNode(b.id)}
                      className="h-full origin-left"
                      style={{
                        backgroundColor: getBarColor(barRatio, accent, isPatienceBar),
                        transform: `scaleX(${barRatio})`,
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
);
