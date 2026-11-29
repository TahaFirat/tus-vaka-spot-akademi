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
 * Translucent Floating "Liquid Glass" Pill Tab Bar (iOS 26 / Telegram / YouTube style).
 * Supports both crisp single-tap navigation AND press-and-hold horizontal scrubbing
 * with a continuous refractive glass droplet indicator & haptic detents.
 */
export function LiquidGlassTabBar<T extends string>({
  tabs,
  activeId,
  isLight,
  onSelect,
}: LiquidGlassTabBarProps<T>) {
  const trackRef = useRef<HTMLElement | null>(null);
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
      const pad = 5;
      const innerWidth = Math.max(1, rect.width - pad * 2);
      const slotWidth = innerWidth / tabs.length;
      const relX = Math.max(0, Math.min(innerWidth - 0.01, clientX - rect.left - pad));
      const idx = Math.max(0, Math.min(tabs.length - 1, Math.floor(relX / slotWidth)));
      // Center the lens smoothly on the finger while clamping inside the capsule bounds
      const rawFrac = (relX - slotWidth / 2) / slotWidth;
      const frac = Math.max(0, Math.min(tabs.length - 1, rawFrac));
      return { frac, idx };
    },
    [tabs.length, activeIndex]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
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
    // Snap lens right under the tapped slot initially so quick taps feel instant
    setDragFraction(idx);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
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
      // Live-preview tab switch while scrubbing across tabs like iOS 26 / Telegram
      const targetTab = tabs[idx];
      if (targetTab && targetTab.id !== activeId) {
        onSelect(targetTab.id);
      }
    }
  };

  const finishPointer = (e: React.PointerEvent<HTMLElement>, cancelled: boolean) => {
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
    <div
      className="lg:hidden fixed inset-x-0 bottom-0 z-30 pointer-events-none flex justify-center px-3.5"
      style={{
        paddingBottom:
          'calc(10px + max(var(--safe-bottom, 0px), env(safe-area-inset-bottom, 0px)))',
      }}
    >
      {/* Subtle bottom scroll veil so content fades elegantly behind the floating glass capsule */}
      <div
        aria-hidden="true"
        className={`fixed inset-x-0 bottom-0 h-24 pointer-events-none -z-10 ${
          isLight
            ? 'bg-gradient-to-t from-[#F6F8FC]/92 via-[#F6F8FC]/55 to-transparent'
            : 'bg-gradient-to-t from-[#0A0E17]/94 via-[#0A0E17]/55 to-transparent'
        }`}
      />

      <nav
        ref={trackRef}
        aria-label="Ana Navigasyon"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointer(e, false)}
        onPointerCancel={(e) => finishPointer(e, true)}
        style={{ touchAction: 'none' }}
        className={`pointer-events-auto relative w-full max-w-[396px] h-[62px] rounded-full p-[5px] select-none transition-transform duration-200 ${
          isPressed ? 'scale-[1.015]' : 'scale-100'
        } ${isLight ? 'liquid-glass-tabbar-light' : 'liquid-glass-tabbar-dark'}`}
      >
        {/* Sliding Refractive Glass Droplet Lens */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-[5px] bottom-[5px] left-[5px] rounded-full will-change-transform ${
            isLight ? 'liquid-glass-lens-light' : 'liquid-glass-lens-dark'
          }`}
          style={{
            width: `calc((100% - 10px) / ${count})`,
            transform: `translate3d(${visualPos * 100}%, 0, 0) scale(${
              isPressed ? 1.055 : 1
            })`,
            transition: isScrubbing
              ? 'transform 45ms linear'
              : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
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
                  // Pointer handlers handle touch/mouse; keep keyboard Enter/Space accessible
                  if (e.detail === 0) {
                    triggerHaptic('selection');
                    onSelect(tab.id);
                  }
                }}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-full transition-all duration-150 ${
                  isHighlighted
                    ? isLight
                      ? 'text-blue-600 font-extrabold scale-[1.04]'
                      : 'text-blue-300 font-extrabold scale-[1.04]'
                    : isLight
                    ? 'text-slate-500 font-semibold'
                    : 'text-slate-400 font-semibold'
                }`}
              >
                <span className="transition-transform duration-150">{tab.icon}</span>
                <span className="text-[10.5px] leading-none tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
