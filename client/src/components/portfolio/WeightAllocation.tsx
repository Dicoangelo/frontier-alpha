import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Card } from '@/components/shared/Card';
import { useThemeStore } from '@/stores/themeStore';
import type { Position } from '@/types';

function formatExactUsd(v: number): string {
  return `$${Math.round(v).toLocaleString('en-US')}`;
}

// Smoothly updates the donut center value whenever `target` changes.
// Initializes to `target` so the first paint never flashes "$0".
function useCenterCountUp(target: number, formatter: (v: number) => string) {
  const ref = useRef<SVGTextElement>(null);
  const prevTargetRef = useRef<number>(target);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const from = prevTargetRef.current;
    prevTargetRef.current = target;

    if (from === target) {
      el.textContent = formatter(target);
      return;
    }

    let rafId = 0;
    let start: number | null = null;
    const duration = 600;

    const step = (ts: number) => {
      if (start === null) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = formatter(from + (target - from) * eased);
      if (p < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, formatter]);

  return ref;
}

// Read chart palette from CSS variables at render time (theme-reactive)
function getSegmentColors(): string[] {
  const cs = getComputedStyle(document.documentElement);
  return [
    cs.getPropertyValue('--chart-primary').trim() || 'var(--chart-primary)',
    cs.getPropertyValue('--chart-secondary').trim() || 'var(--chart-secondary)',
    cs.getPropertyValue('--chart-accent').trim() || 'var(--chart-accent)',
    cs.getPropertyValue('--chart-danger').trim() || 'var(--chart-danger)',
    cs.getPropertyValue('--chart-purple').trim() || 'var(--chart-purple)',
    cs.getPropertyValue('--chart-cyan').trim() || 'var(--chart-cyan)',
  ];
}

interface WeightAllocationProps {
  positions: Position[];
  totalValue: number;
  cash?: number;
}

interface Segment {
  symbol: string;
  weight: number;
  value: number;
  color: string;
  dashArray: string;
  dashOffset: number;
}

function buildSegments(
  positions: Position[],
  cash: number,
  segmentColors: string[]
): { segments: Segment[]; computedTotal: number } {
  const r = 54;
  const circumference = 2 * Math.PI * r;

  const valued = positions.map((p) => ({
    symbol: p.symbol,
    value: Math.max(0, p.shares * p.currentPrice),
    fallbackWeight: Math.max(0, p.weight),
  }));

  const positionsTotal = valued.reduce((acc, p) => acc + p.value, 0);
  const safeCash = Math.max(0, cash);
  const useMarketValues = positionsTotal > 0;
  const computedTotal = useMarketValues ? positionsTotal + safeCash : 0;

  const sorted = [...valued].sort((a, b) =>
    useMarketValues ? b.value - a.value : b.fallbackWeight - a.fallbackWeight
  );

  const top = sorted.slice(0, 6);
  const rest = sorted.slice(6);

  const items: Array<{ symbol: string; value: number; rawWeight: number; isCash?: boolean }> =
    top.map((p) => ({
      symbol: p.symbol,
      value: p.value,
      rawWeight: useMarketValues && computedTotal > 0 ? p.value / computedTotal : p.fallbackWeight,
    }));

  if (rest.length > 0) {
    const otherValue = rest.reduce((acc, p) => acc + p.value, 0);
    const otherWeight = useMarketValues && computedTotal > 0
      ? otherValue / computedTotal
      : rest.reduce((acc, p) => acc + p.fallbackWeight, 0);
    items.push({ symbol: 'OTHER', value: otherValue, rawWeight: otherWeight });
  }

  if (useMarketValues && safeCash > 0) {
    items.push({
      symbol: 'CASH',
      value: safeCash,
      rawWeight: computedTotal > 0 ? safeCash / computedTotal : 0,
      isCash: true,
    });
  }

  const totalWeight = items.reduce((acc, item) => acc + item.rawWeight, 0) || 1;

  let offset = 0;
  const segments = items.map((item, i) => {
    const normalizedWeight = item.rawWeight / totalWeight;
    const dash = normalizedWeight * circumference;
    const gap = Math.max(0, circumference - dash);
    const seg: Segment = {
      symbol: item.symbol,
      weight: normalizedWeight,
      value: item.value,
      color: item.isCash ? 'var(--color-text-muted)' : segmentColors[i % segmentColors.length],
      dashArray: `${dash.toFixed(3)} ${gap.toFixed(3)}`,
      dashOffset: -offset,
    };
    offset += dash;
    return seg;
  });

  return { segments, computedTotal };
}

export const WeightAllocation = React.memo(function WeightAllocation({
  positions,
  totalValue,
  cash = 0,
}: WeightAllocationProps) {
  const [hoveredSymbol, setHoveredSymbol] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const hasAnimated = useRef(false);
  const isDark = useThemeStore((s) => s.resolved === 'dark');

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const segmentColors = useMemo(() => getSegmentColors(), [isDark]);
  const { segments, computedTotal } = useMemo(
    () => buildSegments(positions, cash, segmentColors),
    [positions, cash, segmentColors]
  );

  // Single consistent total matching PortfolioOverview to the exact dollar.
  const displayTotal = computedTotal > 0 ? computedTotal : totalValue;
  const formattedTotal = formatExactUsd(displayTotal);
  const centerRef = useCenterCountUp(displayTotal, formatExactUsd);

  useEffect(() => {
    if (hasAnimated.current) return;
    hasAnimated.current = true;
    const frame = requestAnimationFrame(() => setIsVisible(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  if (positions.length === 0) return null;

  const SIZE = 160;
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  const r = 54;
  const circumference = 2 * Math.PI * r;
  const strokeWidth = 18;

  const hovered = hoveredSymbol ? segments.find((s) => s.symbol === hoveredSymbol) : null;
  const centerFontSize = formattedTotal.length > 9 ? '12' : '14';

  return (
    <Card title="Weight Allocation" className="!p-4 sm:!p-5">
      <div className="flex flex-col items-center gap-4">
        {/* SVG Donut */}
        <div className="relative flex-shrink-0" style={{ width: SIZE, height: SIZE }}>
          <svg
            width={SIZE}
            height={SIZE}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            aria-label="Portfolio weight allocation donut chart"
            role="img"
          >
            {/* Track ring */}
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke="var(--color-border-light)"
              strokeWidth={strokeWidth}
            />

            {/* Segments rotate so first segment starts at top */}
            <g transform={`rotate(-90 ${cx} ${cy})`}>
              {segments.map((seg, i) => (
                <circle
                  key={seg.symbol}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hoveredSymbol === seg.symbol ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={isVisible ? seg.dashOffset : circumference}
                  strokeLinecap="butt"
                  className="cursor-pointer"
                  style={{
                    transition: isVisible
                      ? `stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1) ${i * 70}ms, stroke-width 0.15s ease`
                      : 'none',
                  }}
                  onMouseEnter={() => setHoveredSymbol(seg.symbol)}
                  onMouseLeave={() => setHoveredSymbol(null)}
                  onTouchStart={() => setHoveredSymbol(seg.symbol)}
                  onTouchEnd={() => setHoveredSymbol(null)}
                  aria-label={`${seg.symbol}: ${(seg.weight * 100).toFixed(1)}%`}
                />
              ))}
            </g>

            {/* Center text */}
            {hovered ? (
              <>
                <text
                  x={cx}
                  y={cy - 10}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="var(--color-text)"
                >
                  {hovered.symbol}
                </text>
                <text
                  x={cx}
                  y={cy + 5}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="var(--color-text-secondary)"
                >
                  {(hovered.weight * 100).toFixed(1)}%
                </text>
                <text
                  x={cx}
                  y={cy + 19}
                  textAnchor="middle"
                  fontSize="9"
                  fill="var(--color-text-muted)"
                >
                  {formatExactUsd(hovered.value)}
                </text>
              </>
            ) : (
              <>
                <text
                  ref={centerRef}
                  x={cx}
                  y={cy - 1}
                  textAnchor="middle"
                  fontSize={centerFontSize}
                  fontWeight="700"
                  fill="var(--color-text)"
                >
                  {formattedTotal}
                </text>
                <text
                  x={cx}
                  y={cy + 14}
                  textAnchor="middle"
                  fontSize="9"
                  fill="var(--color-text-muted)"
                >
                  total value
                </text>
              </>
            )}
          </svg>
        </div>

        {/* Full-width untruncated legend */}
        <div className="w-full grid grid-cols-1 gap-1">
          {segments.map((seg) => (
            <div
              key={seg.symbol}
              className={`flex items-center justify-between gap-2 cursor-pointer rounded-sm px-2.5 py-1.5 transition-colors ${
                hoveredSymbol === seg.symbol ? 'bg-[var(--color-bg-tertiary)]' : ''
              }`}
              onMouseEnter={() => setHoveredSymbol(seg.symbol)}
              onMouseLeave={() => setHoveredSymbol(null)}
            >
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                  aria-hidden="true"
                />
                <span className="mono text-xs font-semibold tracking-wide text-[var(--color-text)] whitespace-nowrap shrink-0">
                  {seg.symbol}
                </span>
              </div>
              <div className="flex items-center gap-3 tabular-nums shrink-0">
                <span className="text-xs text-[var(--color-text-muted)] whitespace-nowrap">
                  {formatExactUsd(seg.value)}
                </span>
                <span className="text-xs font-semibold text-[var(--color-text)] w-11 text-right whitespace-nowrap">
                  {(seg.weight * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
});
