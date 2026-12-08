import React from 'react';
import { RECIPES } from '../game/data/recipes';
import { SvgIcon } from './IconSprite';

interface RecipeWindshieldProps {
  open: boolean;
  onClose: () => void;
}

export function RecipeWindshield({ open, onClose }: RecipeWindshieldProps) {
  if (!open) return null;

  return (
    <aside
      className="fixed top-[148px] left-4 z-30 w-[310px] max-h-[calc(100vh-300px)] overflow-y-auto hud-panel-solid rounded-xl p-4"
      onPointerDown={(e) => e.stopPropagation()}
      aria-label="Master Recipe Book"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <SvgIcon id="ico-book" className="w-4 h-4 text-[#F59E0B]" />
          <h2 className="font-display font-bold text-xs uppercase tracking-wider text-white">
            Lab Recipe Book
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Recipes"
          className="p-1 rounded hover:bg-white/10 text-[#9CA3AF] hover:text-white cursor-pointer"
        >
          <SvgIcon id="ico-close" className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-3">
        {RECIPES.map((recipe) => {
          const lockedFuture = recipe.part > 1;
          return (
            <div
              key={recipe.id}
              className={`border-t border-white/10 pt-2.5 first:border-t-0 first:pt-0 ${
                lockedFuture ? 'opacity-55' : ''
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <div className="font-display font-bold text-xs text-white">{recipe.name}</div>
                <div className="text-[11px] font-display font-bold tabular-nums" style={{ color: recipe.accentColor }}>
                  {lockedFuture ? `Part ${recipe.part}` : `$${recipe.basePayout} base`}
                </div>
              </div>
              <p className="text-[11px] text-[#9CA3AF] mt-0.5 leading-snug">{recipe.hook}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                {recipe.steps.map((st, idx) => (
                  <div key={`${recipe.id}-${idx}`} className="flex items-center gap-1 text-[11px] text-[#E5E7EB]">
                    <SvgIcon id={st.iconId} className="w-3.5 h-3.5 text-[#00E5FF]" />
                    <span>{st.label}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
