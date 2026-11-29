import React, { useCallback, useEffect, useRef, useState } from 'react';
import { triggerHaptic } from '../services/nativeBridge';

export interface GlassTabItem<T extends string> {
  id: T;
  label: string;
  icon: React.ReactNode;
}

interface LiquidGlassTabBarProps<T extends string> {
  tabs: GlassTabItem<T>[];
  activeId: T;
  isLight: boolean;
  onSelect: (id: T) => void;
}

/**
 * Grounded, Docked Translucent "Liquid Glass" Bottom Navigation Bar.
 * Anchored flush at the bottom of the locked app shell (never floats in mid-air over buttons)
 * while preserving the translucent frosted glass material, luminous sliding droplet lens,
 * and Telegram / iOS 26 style press-and-hold horizontal finger scrubbing with haptic detents.
 */
export function LiquidGlassTabBar<T extends string>({
  tabs,
  activeId,
  isLight,
  onSelect,
}: LiquidGlassTabBarProps<T>) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const startXRef = useRef<number>(0);
  const lastHoveredIdxRef = useRef<number>(-1);
  const didDragRef = useRef<boolean>(false);

  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === activeId)
  );

  const [isPressed, setIsPressed] = useState(false);
  const [dragFraction, setDragFraction] = useState<number | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number>(activeIndex);

  useEffect(() => {
    if (!isPressed) {
      setHoveredIndex(activeIndex);
      setDragFraction(null);
    }
  }, [activeIndex, isPressed]);

  const computePosition = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el || tabs.length === 0) return { frac: activeIndex, idx: activeIndex };
      const rect = el.getBoundingClientRect();
      const pad = 4;
      const innerWidth = Math.max(1, rect.width - pad * 2);
      const slotWidth = innerWidth / tabs.length;
      const relX = Math.max(0, Math.min(innerWidth - 0.01, clientX - rect.left - pad));
      const idx = Math.max(0, Math.min(tabs.length - 1, Math.floor(relX / slotWidth)));
      const rawFrac = (relX - slotWidth / 2) / slotWidth;
      const frac = Math.max(0, Math.min(tabs.length - 1, rawFrac));
      return { frac, idx };
    },
    [tabs.length, activeIndex]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    didDragRef.current = false;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events
    }

    const { idx } = computePosition(e.clientX);
    lastHoveredIdxRef.current = idx;
    setIsPressed(true);
    setHoveredIndex(idx);
    setDragFraction(idx);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    const dx = Math.abs(e.clientX - startXRef.current);
    if (dx > 6) {
      didDragRef.current = true;
    }

    const { frac, idx } = computePosition(e.clientX);
    if (didDragRef.current) {
      setDragFraction(frac);
    }

    if (idx !== lastHoveredIdxRef.current) {
      lastHoveredIdxRef.current = idx;
      setHoveredIndex(idx);
      triggerHaptic('selection');
      const targetTab = tabs[idx];
      if (targetTab && targetTab.id !== activeId) {
        onSelect(targetTab.id);
      }
    }
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    if (!cancelled) {
      const { idx } = computePosition(e.clientX);
      const targetTab = tabs[idx];
      if (targetTab) {
        if (!didDragRef.current) {
          triggerHaptic('selection');
        }
        onSelect(targetTab.id);
      }
    }

    setIsPressed(false);
    setDragFraction(null);
    didDragRef.current = false;
  };

  const count = tabs.length;
  const visualPos = dragFraction !== null ? dragFraction : activeIndex;
  const isScrubbing = isPressed && didDragRef.current;

  return (
    <nav
      aria-label="Ana Navigasyon"
      className={`lg:hidden shrink-0 z-30 w-full border-t backdrop-blur-2xl pb-safe-dock pt-1.5 px-3 transition-colors ${
        isLight
          ? 'bg-white/82 border-slate-200/85 shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.08)]'
          : 'bg-[#0C1220]/84 border-white/10 shadow-[0_-6px_24px_-6px_rgba(0,0,0,0.5)]'
      }`}
    >
      {/* Grounded Translucent Glass Scrubbing Track */}
      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointer(e, false)}
        onPointerCancel={(e) => finishPointer(e, true)}
        style={{ touchAction: 'none' }}
        className={`relative w-full max-w-[420px] mx-auto h-[54px] rounded-2xl p-[4px] select-none transition-transform duration-150 ${
          isLight
            ? 'bg-slate-200/55 border border-white/80 shadow-[inset_0_1px_2px_rgba(15,23,42,0.06)]'
            : 'bg-white/[0.06] border border-white/10 shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)]'
        }`}
      >
        {/* Sliding Refractive Glass Droplet Lens */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-[4px] bottom-[4px] left-[4px] rounded-xl will-change-transform ${
            isLight ? 'liquid-glass-lens-light' : 'liquid-glass-lens-dark'
          }`}
          style={{
            width: `calc((100% - 8px) / ${count})`,
            transform: `translate3d(${visualPos * 100}%, 0, 0) scale(${
              isPressed ? 1.04 : 1
            })`,
            transition: isScrubbing
              ? 'transform 40ms linear'
              : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />

        {/* Tab Slots */}
        <div
          className="relative z-10 grid h-full"
          style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
        >
          {tabs.map((tab, idx) => {
            const isHighlighted = isPressed
              ? hoveredIndex === idx
              : activeIndex === idx;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeIndex === idx}
                onClick={(e) => {
                  if (e.detail === 0) {
                    triggerHaptic('selection');
                    onSelect(tab.id);
                  }
                }}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl transition-all duration-150 ${
                  isHighlighted
                    ? isLight
                      ? 'text-blue-600 font-extrabold scale-[1.03]'
                      : 'text-blue-300 font-extrabold scale-[1.03]'
                    : isLight
                    ? 'text-slate-500 font-semibold'
                    : 'text-slate-400 font-semibold'
                }`}
              >
                <span>{tab.icon}</span>
                <span className="text-[10.5px] leading-none tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
