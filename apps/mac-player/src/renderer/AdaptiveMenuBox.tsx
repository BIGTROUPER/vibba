import React, { useLayoutEffect, useRef, useState } from 'react';

interface AdaptiveMenuBoxProps {
  anchorX: number;
  anchorY: number;
  anchorTopY?: number;
  width: number;
  desiredMaxHeight?: number;
  minFlipHeight?: number;
  className?: string;
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  children: React.ReactNode;
}

/**
 * Viewport-aware fixed popover/context menu container that flips above or shifts cleanly
 * and clamps maxHeight to available screen space so inner scrollable content never hides off-screen.
 */
export const AdaptiveMenuBox: React.FC<AdaptiveMenuBoxProps> = ({
  anchorX,
  anchorY,
  anchorTopY,
  width,
  desiredMaxHeight = 520,
  minFlipHeight = 200,
  className = 'vibba-squircle',
  style,
  onClick,
  children,
}) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number; maxHeight: number }>({
    left: Math.max(8, anchorX),
    top: Math.max(8, anchorY),
    maxHeight: desiredMaxHeight,
  });

  useLayoutEffect(() => {
    const computeLayout = () => {
      const el = boxRef.current;
      if (!el) return;

      const margin = 10;
      const vpW = window.innerWidth;
      const vpH = window.innerHeight;
      const capMax = Math.max(120, Math.min(desiredMaxHeight, vpH - margin * 2));
      const clampedLeft = Math.max(margin, Math.min(anchorX, vpW - width - margin));

      // Temporarily allow measuring natural unconstrained height (synchronously before paint)
      const prevMaxHeight = el.style.maxHeight;
      el.style.maxHeight = 'none';
      const naturalH = Math.max(48, Math.ceil(el.scrollHeight));
      el.style.maxHeight = prevMaxHeight;

      const triggerTop = anchorTopY ?? anchorY;
      const spaceBelow = Math.max(0, vpH - anchorY - margin);
      const spaceAbove = Math.max(0, triggerTop - margin);
      const targetH = Math.min(naturalH, capMax);

      let nextTop: number;
      let nextMaxHeight: number;

      if (spaceBelow >= targetH) {
        nextTop = Math.max(margin, anchorY);
        nextMaxHeight = Math.min(capMax, spaceBelow);
      } else if (spaceAbove >= targetH) {
        nextTop = Math.max(margin, triggerTop - targetH);
        nextMaxHeight = Math.min(capMax, spaceAbove);
      } else if (Math.max(spaceBelow, spaceAbove) >= Math.min(minFlipHeight, targetH)) {
        if (spaceBelow >= spaceAbove) {
          nextTop = Math.max(margin, anchorY);
          nextMaxHeight = Math.max(120, Math.min(capMax, spaceBelow));
        } else {
          nextMaxHeight = Math.max(120, Math.min(capMax, spaceAbove));
          nextTop = Math.max(margin, triggerTop - nextMaxHeight);
        }
      } else {
        // Triggered with very little room both above and below: maximize viewport vertical height
        nextMaxHeight = Math.max(120, Math.min(targetH, vpH - margin * 2));
        nextTop = Math.max(margin, Math.min(anchorY, vpH - nextMaxHeight - margin));
      }

      setPos((prev) =>
        prev.left === clampedLeft && prev.top === nextTop && prev.maxHeight === nextMaxHeight
          ? prev
          : { left: clampedLeft, top: nextTop, maxHeight: nextMaxHeight }
      );
    };

    computeLayout();
    window.addEventListener('resize', computeLayout);
    return () => window.removeEventListener('resize', computeLayout);
  }, [anchorX, anchorY, anchorTopY, width, desiredMaxHeight, minFlipHeight, children]);

  return (
    <div
      ref={boxRef}
      className={className}
      onClick={onClick}
      style={{
        position: 'fixed',
        left: `${pos.left}px`,
        top: `${pos.top}px`,
        width: `${width}px`,
        maxHeight: `${pos.maxHeight}px`,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        ...style,
      }}
    >
      {children}
    </div>
  );
};
