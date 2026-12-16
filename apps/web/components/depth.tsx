'use client';
import { useRef, type ReactNode } from 'react';

// Only visual layers move. The pointer surface and nearby controls stay still.
export function Depth({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  function reset() {
    ref.current?.style.removeProperty('--rx');
    ref.current?.style.removeProperty('--ry');
  }
  return (
    <div
      ref={ref}
      className={'depth ' + className}
      onPointerLeave={reset}
      onPointerCancel={reset}
      onPointerMove={(e) => {
        if (
          e.pointerType !== 'mouse' ||
          !matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)').matches
        )
          return;
        const el = e.currentTarget,
          b = el.getBoundingClientRect();
        el.style.setProperty('--rx', (0.5 - (e.clientY - b.top) / b.height) * 9 + 'deg');
        el.style.setProperty('--ry', ((e.clientX - b.left) / b.width - 0.5) * 12 + 'deg');
      }}
    >
      <div className="plane">{children}</div>
    </div>
  );
}
