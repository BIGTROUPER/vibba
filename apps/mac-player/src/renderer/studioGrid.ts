export type StudioGridType =
  | 'adaptive'
  | '1/1'
  | '1/2'
  | '1/4'
  | '1/8'
  | '1/16'
  | '1/32'
  | '1/4T'
  | '1/8T'
  | '1/16T';

export type FixedGridType = Exclude<StudioGridType, 'adaptive'>;

export interface StudioGridOption {
  id: StudioGridType;
  label: string;
  shortLabel: string;
  group: 'Smart' | 'Straight' | 'Triplet';
}

export const STUDIO_GRID_OPTIONS: StudioGridOption[] = [
  { id: 'adaptive', label: 'Adaptive (Auto)', shortLabel: 'Auto', group: 'Smart' },
  { id: '1/1', label: '1/1 Bar', shortLabel: '1/1', group: 'Straight' },
  { id: '1/2', label: '1/2 Note', shortLabel: '1/2', group: 'Straight' },
  { id: '1/4', label: '1/4 Beat', shortLabel: '1/4', group: 'Straight' },
  { id: '1/8', label: '1/8 Note', shortLabel: '1/8', group: 'Straight' },
  { id: '1/16', label: '1/16 Note', shortLabel: '1/16', group: 'Straight' },
  { id: '1/32', label: '1/32 Note', shortLabel: '1/32', group: 'Straight' },
  { id: '1/4T', label: '1/4 Triplet', shortLabel: '1/4T', group: 'Triplet' },
  { id: '1/8T', label: '1/8 Triplet', shortLabel: '1/8T', group: 'Triplet' },
  { id: '1/16T', label: '1/16 Triplet', shortLabel: '1/16T', group: 'Triplet' },
];

export const STEP_GRID_SEQUENCE: FixedGridType[] = ['1/1', '1/2', '1/4', '1/8', '1/16', '1/32'];

export const STUDIO_GRID_STORAGE_KEY = 'vibba_studio_grid_type_v1';

export function loadSavedGridType(): StudioGridType {
  try {
    const raw = localStorage.getItem(STUDIO_GRID_STORAGE_KEY);
    if (raw && STUDIO_GRID_OPTIONS.some((o) => o.id === raw)) {
      return raw as StudioGridType;
    }
  } catch {
    // ignore storage failures
  }
  return 'adaptive';
}

export function saveGridType(gridType: StudioGridType): void {
  try {
    localStorage.setItem(STUDIO_GRID_STORAGE_KEY, gridType);
  } catch {
    // ignore storage failures
  }
}

export interface ResolvedGridMetrics {
  gridType: StudioGridType;
  effectiveDivision: FixedGridType;
  label: string;
  stepSeconds: number;
  barsPerStep: number;
  stepPx: number;
  beatWidthPx: number;
  barWidthPx: number;
  isTriplet: boolean;
}

function getFixedDivisionBars(div: FixedGridType, timeSigNum: number): number {
  const beats = Math.max(1, timeSigNum || 4);
  switch (div) {
    case '1/1':
      return 1;
    case '1/2':
      return 0.5;
    case '1/4':
      return 1 / beats;
    case '1/8':
      return 1 / (beats * 2);
    case '1/16':
      return 1 / (beats * 4);
    case '1/32':
      return 1 / (beats * 8);
    case '1/4T':
      // 3 quarter-note triplets in the span of 2 beats -> (2/3) beat
      return (2 / 3) / beats;
    case '1/8T':
      // 3 eighth-note triplets per beat -> 1/3 beat
      return (1 / 3) / beats;
    case '1/16T':
      // 6 sixteenth-note triplets per beat -> 1/6 beat
      return (1 / 6) / beats;
  }
}

/**
 * Computes industry-standard timeline grid spacing and snapping step for the given tempo,
 * time signature, horizontal zoom (`pxPerSec`), and user-selected `gridType`.
 */
export function resolveGridMetrics(
  bpm: number,
  timeSigNum: number,
  pxPerSec: number,
  gridType: StudioGridType
): ResolvedGridMetrics {
  const safeBpm = Math.max(30, bpm || 140);
  const beats = Math.max(1, timeSigNum || 4);
  const secondsPerBeat = 60 / safeBpm;
  const secondsPerBar = secondsPerBeat * beats;
  const beatWidthPx = secondsPerBeat * pxPerSec;
  const barWidthPx = secondsPerBar * pxPerSec;

  let effectiveDivision: FixedGridType;
  if (gridType === 'adaptive') {
    if (beatWidthPx >= 140) effectiveDivision = '1/32';
    else if (beatWidthPx >= 64) effectiveDivision = '1/16';
    else if (beatWidthPx >= 28) effectiveDivision = '1/8';
    else if (beatWidthPx >= 11) effectiveDivision = '1/4';
    else if (barWidthPx >= 22) effectiveDivision = '1/1';
    else effectiveDivision = '1/1';
  } else {
    effectiveDivision = gridType;
  }

  const barsPerStep = getFixedDivisionBars(effectiveDivision, beats);
  const stepSeconds = secondsPerBar * barsPerStep;
  const stepPx = stepSeconds * pxPerSec;
  const isTriplet = effectiveDivision.endsWith('T');
  const label = gridType === 'adaptive' ? `Auto (${effectiveDivision})` : effectiveDivision;

  return {
    gridType,
    effectiveDivision,
    label,
    stepSeconds,
    barsPerStep,
    stepPx,
    beatWidthPx,
    barWidthPx,
    isTriplet,
  };
}

export function snapSecondsToGrid(rawSec: number, metrics: ResolvedGridMetrics, snapEnabled: boolean): number {
  if (!snapEnabled || metrics.stepSeconds <= 0) return rawSec;
  return Math.round(rawSec / metrics.stepSeconds) * metrics.stepSeconds;
}

export function buildLaneGridBackground(metrics: ResolvedGridMetrics): string {
  const layers: string[] = [];

  // 1. Primary Bar boundaries
  layers.push(
    `repeating-linear-gradient(to right, rgba(255,255,255,0.095) 0 1px, transparent 1px ${metrics.barWidthPx}px)`
  );

  // 2. Beat lines (whenever beats are readable and grid is finer than 1 bar)
  if (metrics.beatWidthPx >= 11 && metrics.barsPerStep < 1) {
    layers.push(
      `repeating-linear-gradient(to right, rgba(255,255,255,0.045) 0 1px, transparent 1px ${metrics.beatWidthPx}px)`
    );
  }

  // 3. Subdivision / Triplet gridlines (only when pixel spacing is legible >= 7px)
  if (
    metrics.stepPx >= 7 &&
    Math.abs(metrics.stepPx - metrics.beatWidthPx) > 1 &&
    Math.abs(metrics.stepPx - metrics.barWidthPx) > 1
  ) {
    const subColor = metrics.isTriplet ? 'rgba(56, 189, 248, 0.055)' : 'rgba(255,255,255,0.026)';
    layers.push(
      `repeating-linear-gradient(to right, ${subColor} 0 1px, transparent 1px ${metrics.stepPx}px)`
    );
  }

  return layers.join(', ');
}

export function buildRulerTickBackground(metrics: ResolvedGridMetrics): string {
  const layers: string[] = [];
  if (metrics.beatWidthPx >= 11) {
    layers.push(
      `repeating-linear-gradient(to right, rgba(255,255,255,0.2) 0 1px, transparent 1px ${metrics.beatWidthPx}px)`
    );
  }
  if (
    metrics.stepPx >= 7 &&
    Math.abs(metrics.stepPx - metrics.beatWidthPx) > 1 &&
    Math.abs(metrics.stepPx - metrics.barWidthPx) > 1
  ) {
    const tickColor = metrics.isTriplet ? 'rgba(56, 189, 248, 0.28)' : 'rgba(255,255,255,0.1)';
    layers.push(
      `repeating-linear-gradient(to right, ${tickColor} 0 1px, transparent 1px ${metrics.stepPx}px)`
    );
  }
  return layers.join(', ') || 'none';
}
