import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import {
  StudioAudioEngine,
  StudioProjectData,
  StudioTrackData,
  StudioClipData,
  StudioFxModule,
  AutomationParam,
  AutomationPoint,
  AUTOTUNE_STYLES,
  resolveAutoTuneStyleConfig,
  extractPeaks,
  freqToNoteInfo,
} from './studioAudioEngine';
import {
  AUTO_PARAM_META,
  AUTO_PARAM_ORDER,
  AUTOMATION_PRESETS,
  AutomationPresetDef,
  getPointParam,
  getPointValue,
  makeAutomationPoint,
  mergeSectionAutomation,
  valueToLaneY,
  laneYToValue,
} from './studioAutomationPresets';
import {
  STUDIO_GRID_OPTIONS,
  STEP_GRID_SEQUENCE,
  StudioGridType,
  buildLaneGridBackground,
  buildRulerTickBackground,
  loadSavedGridType,
  resolveGridMetrics,
  saveGridType,
  snapSecondsToGrid,
} from './studioGrid';
import { StudioSessionsPage } from './StudioSessionsPage';
import { StudioDeliveryModal } from './StudioDeliveryModal';
import { StudioKeybindsModal } from './StudioKeybindsModal';
import { AdaptiveMenuBox } from './AdaptiveMenuBox';
import {
  StudioActionId,
  StudioKeyCombo,
  StudioKeybindMap,
  combosEqual,
  formatKeyCombo,
  getDefaultKeybindMap,
  loadKeybindMap,
  matchActionFromEvent,
  saveKeybindMap,
} from './studioKeybinds';
import {
  PlayIcon,
  PauseIcon,
  PlusIcon,
  TrashIcon,
  MicIcon,
  SparklesIcon,
  CopyIcon,
  DownloadIcon,
  UndoIcon,
  RedoIcon,
  ClockIcon,
  MusicNoteIcon,
  SidebarRightIcon,
  ScissorsIcon,
  MoreIcon,
  KeyboardIcon,
} from './Icons';

interface RecordingStudioProps {
  songs: any[];
  playlists: any[];
  favorites?: any[];
  initialBeatSong?: any | null;
  initialStems?: any[] | null;
  initialLyricsOpen?: boolean;
  initialLyricSongId?: string | null;
  onLibraryChanged?: () => void;
  onLyricsChanged?: () => void;
}

interface PresetRecord {
  id: string;
  name: string;
  description?: string;
  author?: string;
  category?: string;
  isBuiltin?: boolean;
  fxChain: StudioFxModule[];
}

const MAX_UNDO_STEPS = 200;

interface StudioHistoryEntry {
  id?: string;
  label: string;
  state: StudioProjectData;
  createdAt: number;
}

interface StudioSnapshotMeta {
  id: string;
  projectId: string;
  label: string;
  kind: 'auto' | 'manual';
  trackCount: number;
  clipCount: number;
  createdAt: string | Date;
}

function projectFingerprint(p: StudioProjectData | null | undefined): string {
  if (!p) return '';
  try {
    return JSON.stringify({
      title: p.title,
      bpm: p.bpm,
      timeSigNum: p.timeSigNum,
      timeSigDen: p.timeSigDen,
      musicalKey: p.musicalKey,
      masterVolumeDb: p.masterVolumeDb,
      masteringPreset: p.masteringPreset,
      snapToGrid: p.snapToGrid,
      metronomeEnabled: p.metronomeEnabled,
      loopEnabled: p.loopEnabled,
      loopStartBar: p.loopStartBar,
      loopEndBar: p.loopEndBar,
      lyricsId: p.lyricsId,
      tracks: (p.tracks || []).map((t) => ({
        id: t.id,
        name: t.name,
        position: t.position,
        trackType: t.trackType,
        volumeDb: t.volumeDb,
        pan: t.pan,
        reverbSend: t.reverbSend,
        muted: t.muted,
        solo: t.solo,
        fxPresetName: t.fxPresetName,
        fxBlend: t.fxBlend,
        fxBypass: t.fxBypass,
        fxChain: t.fxChain,
        autopitchEnabled: t.autopitchEnabled,
        autopitchStyle: t.autopitchStyle,
        autopitchAmount: t.autopitchAmount,
        autopitchRetuneMs: t.autopitchRetuneMs,
        autopitchFormant: t.autopitchFormant,
        autopitchHumanize: t.autopitchHumanize,
        sidechainDucking: t.sidechainDucking,
        automation: t.automation,
        color: t.color,
      })),
      clips: (p.clips || []).map((c) => ({
        id: c.id,
        trackId: c.trackId,
        name: c.name,
        filePath: c.filePath,
        startSeconds: Number((c.startSeconds || 0).toFixed(4)),
        offsetSeconds: Number((c.offsetSeconds || 0).toFixed(4)),
        durationSeconds: Number((c.durationSeconds || 0).toFixed(4)),
        gainDb: c.gainDb,
        pitchSemitones: c.pitchSemitones,
        playbackRate: c.playbackRate,
        fadeInSeconds: c.fadeInSeconds,
        fadeOutSeconds: c.fadeOutSeconds,
        reversed: c.reversed,
        muted: c.muted,
        color: c.color,
      })),
    });
  } catch {
    return String(Date.now());
  }
}

function formatHistoryTime(dt: string | Date): string {
  const d = typeof dt === 'string' ? new Date(dt) : dt;
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const MUSICAL_KEYS = [
  'C maj', 'C min', 'C# min', 'D maj', 'D min', 'D# min',
  'E maj', 'E min', 'F maj', 'F min', 'F# min', 'G maj',
  'G min', 'G# min', 'A maj', 'A min', 'A# min', 'B min',
];

const VIBBA_BRAND_SWATCHES = [
  '#24CF5F', // Vibba Emerald
  '#2dd4bf', // Studio Teal
  '#eab308', // Warm Amber Gold
  '#38bdf8', // Ice Sky Blue
  '#fb7185', // Rose Coral
  '#94a3b8', // Obsidian Steel
  '#a3e635', // Moss Lime
];

const LEGACY_TRACK_COLORS: Record<string, string> = {
  '#1db954': '#24CF5F',
  '#f97316': '#94a3b8',
  '#788496': '#94a3b8',
  '#a855f7': '#24CF5F',
  '#8b5cf6': '#24CF5F',
  '#06b6d4': '#2dd4bf',
  '#059669': '#2dd4bf',
  '#ec4899': '#eab308',
  '#14b8a6': '#eab308',
  '#3b82f6': '#38bdf8',
  '#34d399': '#38bdf8',
  '#22c55e': '#fb7185',
  '#10b981': '#fb7185',
};

function resolveTrackColor(color: string | undefined, trackType?: string): string {
  if (!color) return trackType === 'beat' ? '#94a3b8' : '#24CF5F';
  return LEGACY_TRACK_COLORS[color.toLowerCase()] || color;
}

const CHROMATIC_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function getScaleNotes(musicalKey: string): Set<string> {
  const parts = (musicalKey || 'F# min').trim().split(/\s+/);
  const root = parts[0] || 'C';
  const mode = (parts[1] || 'min').toLowerCase();
  const rootIdx = CHROMATIC_NOTES.indexOf(root);
  if (rootIdx < 0) return new Set(CHROMATIC_NOTES);
  const intervals = mode.startsWith('maj') ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10];
  return new Set(intervals.map((i) => CHROMATIC_NOTES[(rootIdx + i) % 12]));
}

const MASTERING_PRESETS = [
  { id: 'none', label: 'Mastering: Off' },
  { id: 'dark-punch', label: 'Dark Punch (2093)' },
  { id: 'streaming-loud', label: 'Streaming Loud (-1 dB)' },
  { id: 'space-cathedral', label: 'Space Cathedral' },
  { id: 'warm-tape', label: 'Warm Analog Tape' },
];

const LYRIC_LANES = [
  { id: 'all', label: 'All Lanes' },
  { id: 'dark-carti', label: 'Dark Carti' },
  { id: 'luxury-chrome', label: 'Rickies & Chrome' },
  { id: 'save-me-melodic', label: 'Save Me / Angelic' },
  { id: 'mantra-greats', label: 'BIGTROUPER Mantra' },
  { id: 'purple-chaos', label: 'Purple Night' },
  { id: 'gothic-future', label: 'Prince of Darkness' },
  { id: 'futurism-war', label: 'Futurism, War & Mind' },
  { id: 'empire-legacy', label: 'Wives, Kids & Dawgs' },
] as const;

const ADDABLE_EFFECTS: { type: StudioFxModule['type']; label: string }[] = [
  { type: 'digi-comp', label: 'DIGI Comp' },
  { type: 'fbk-comp', label: 'FBK Compressor' },
  { type: 'noise-gate', label: 'Noise Gate' },
  { type: 'deesser', label: 'DeEsser' },
  { type: 'eq3-m', label: 'EQ3-M' },
  { type: 'graphic-eq', label: 'Graphic EQ (7-Band)' },
  { type: 'studio-reverb', label: 'Studio Reverb' },
  { type: 'd-delay', label: 'D-Delay' },
  { type: 'space-maker', label: 'Space Maker' },
  { type: 'warm-saturation', label: 'Warm Saturation' },
  { type: 'bitcrusher', label: 'BitCrusher / Lo-Fi' },
  { type: 'hyper-chorus', label: 'HyperChorus' },
  { type: 'reverse-wash', label: 'Reverse Wash' },
  { type: 'telephone', label: 'Telephone / Lo-Fi Box' },
  { type: 'glitch-stutter', label: 'Glitch Stutter' },
  { type: 'clean-limiter', label: 'Clean Limiter' },
  { type: 'pumper', label: 'Pumper' },
  { type: 'gain', label: 'Gain' },
];

const PARAM_RANGES: Record<string, { label: string; min: number; max: number; step: number; unit: string }> = {
  attackMs: { label: 'Attack', min: 1, max: 200, step: 1, unit: 'ms' },
  releaseMs: { label: 'Release', min: 10, max: 1000, step: 5, unit: 'ms' },
  thresholdDb: { label: 'Thresh', min: -60, max: 6, step: 0.5, unit: 'dB' },
  ratio: { label: 'Ratio', min: 1, max: 20, step: 0.5, unit: ':1' },
  kneeDb: { label: 'Knee', min: 0, max: 24, step: 0.5, unit: 'dB' },
  gainDb: { label: 'Gain', min: -24, max: 24, step: 0.2, unit: 'dB' },
  frequencyHz: { label: 'Freq', min: 500, max: 16000, step: 50, unit: 'Hz' },
  lowDb: { label: 'Low', min: -20, max: 20, step: 0.2, unit: 'dB' },
  midDb: { label: 'Mid', min: -20, max: 20, step: 0.2, unit: 'dB' },
  highDb: { label: 'High', min: -20, max: 24, step: 0.2, unit: 'dB' },
  midSweepHz: { label: 'Mid Hz', min: 200, max: 6000, step: 50, unit: 'Hz' },
  levelDb: { label: 'Level', min: -12, max: 12, step: 0.2, unit: 'dB' },
  mixPct: { label: 'Mix', min: 0, max: 100, step: 1, unit: '%' },
  sizePct: { label: 'Size', min: 1, max: 100, step: 1, unit: '%' },
  tonePct: { label: 'Tone', min: 0, max: 100, step: 1, unit: '%' },
  timeHz: { label: 'Time', min: 0.02, max: 1.5, step: 0.01, unit: 's' },
  feedbackPct: { label: 'Feed', min: 0, max: 100, step: 1, unit: '%' },
  hpHz: { label: 'HiPass', min: 60, max: 2000, step: 20, unit: 'Hz' },
  lpHz: { label: 'LoPass', min: 500, max: 16000, step: 100, unit: 'Hz' },
  dryPct: { label: 'Dry', min: 0, max: 100, step: 1, unit: '%' },
  wetPct: { label: 'Wet', min: 0, max: 100, step: 1, unit: '%' },
  volumeDb: { label: 'Out Vol', min: -24, max: 12, step: 0.5, unit: 'dB' },
  width: { label: 'Width', min: 0, max: 10, step: 0.1, unit: '' },
  size: { label: 'Size', min: 0.2, max: 5, step: 0.1, unit: '' },
  dampeningHz: { label: 'Damp', min: 1000, max: 16000, step: 100, unit: 'Hz' },
  ceilingDb: { label: 'Ceiling', min: -12, max: -0.1, step: 0.1, unit: 'dB' },
  drivePct: { label: 'Drive', min: 0, max: 100, step: 1, unit: '%' },
  warmthPct: { label: 'Warmth', min: 0, max: 100, step: 1, unit: '%' },
  amountPct: { label: 'Amount', min: 0, max: 100, step: 1, unit: '%' },
  phaseDeg: { label: 'Phase', min: -180, max: 180, step: 1, unit: '°' },
  rateDiv: { label: 'Rate', min: 1, max: 16, step: 1, unit: 'th' },
  bits: { label: 'Bits', min: 4, max: 16, step: 1, unit: 'b' },
  downsample: { label: 'Crush', min: 1, max: 16, step: 1, unit: 'x' },
  rateHz: { label: 'Rate', min: 0.2, max: 4.5, step: 0.1, unit: 'Hz' },
  depthMs: { label: 'Depth', min: 1, max: 18, step: 0.5, unit: 'ms' },
  widthPct: { label: 'Width', min: 0, max: 100, step: 1, unit: '%' },
  swellPct: { label: 'Swell', min: 10, max: 100, step: 1, unit: '%' },
  preDelayMs: { label: 'PreDly', min: 5, max: 200, step: 5, unit: 'ms' },
  dampHz: { label: 'Damp', min: 1200, max: 12000, step: 100, unit: 'Hz' },
  lowCutHz: { label: 'LoCut', min: 120, max: 1000, step: 20, unit: 'Hz' },
  highCutHz: { label: 'HiCut', min: 1200, max: 8000, step: 100, unit: 'Hz' },
  intensityPct: { label: 'Glitch', min: 0, max: 100, step: 1, unit: '%' },
  division: { label: 'Grid', min: 4, max: 16, step: 4, unit: 'th' },
};

const GRAPHIC_EQ_BANDS = [
  { key: 'b100', label: '100' },
  { key: 'b200', label: '200' },
  { key: 'b400', label: '400' },
  { key: 'b800', label: '800' },
  { key: 'b1600', label: '1.6k' },
  { key: 'b3200', label: '3.2k' },
  { key: 'b6400', label: '6.4k' },
];

function formatParamValue(val: number | string, unit: string): string {
  const num = Number(val);
  if (!Number.isFinite(num)) return String(val);
  if (unit === 'Hz' && num >= 1000) {
    return `${(num / 1000).toFixed(1)}k`;
  }
  return `${Number.isInteger(num) ? num : num.toFixed(1)}${unit}`;
}

function createModuleFromType(type: StudioFxModule['type']): StudioFxModule {
  const id = `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const map: Record<StudioFxModule['type'], Omit<StudioFxModule, 'id'>> = {
    'digi-comp': { type: 'digi-comp', label: 'DIGI Comp', enabled: true, params: { attackMs: 2, releaseMs: 70, thresholdDb: -18, ratio: 4, kneeDb: 6 } },
    'fbk-comp': { type: 'fbk-comp', label: 'FBK Compressor', enabled: true, params: { attackMs: 30, releaseMs: 450, thresholdDb: -12, ratio: 12, gainDb: 6 } },
    'noise-gate': { type: 'noise-gate', label: 'Noise Gate', enabled: true, params: { thresholdDb: -32, attackMs: 5, releaseMs: 180 } },
    'deesser': { type: 'deesser', label: 'DeEsser', enabled: true, params: { thresholdDb: -20, frequencyHz: 9500 } },
    'eq3-m': { type: 'eq3-m', label: 'EQ3-M', enabled: true, params: { lowDb: 0, midDb: 0, highDb: 4, midSweepHz: 2000 } },
    'graphic-eq': { type: 'graphic-eq', label: 'Graphic EQ', enabled: true, params: { b100: -4, b200: 0, b400: 0, b800: -2, b1600: 4, b3200: 3, b6400: 1, levelDb: 0 } },
    'studio-reverb': { type: 'studio-reverb', label: 'Studio Reverb', enabled: true, params: { mixPct: 22, sizePct: 25, tonePct: 30 } },
    'd-delay': { type: 'd-delay', label: 'D-Delay', enabled: true, params: { timeHz: 0.35, feedbackPct: 30, hpHz: 400, lpHz: 3200, dryPct: 100, wetPct: 32, volumeDb: 0 } },
    'space-maker': { type: 'space-maker', label: 'Space Maker', enabled: true, params: { mixPct: 25, width: 4.0, size: 1.9, dampeningHz: 7500 } },
    'clean-limiter': { type: 'clean-limiter', label: 'Clean Limiter', enabled: true, params: { ceilingDb: -1.0, gainDb: 2.5, releaseMs: 75 } },
    'warm-saturation': { type: 'warm-saturation', label: 'Warm Saturation', enabled: true, params: { drivePct: 35, warmthPct: 50, mixPct: 60 } },
    'pumper': { type: 'pumper', label: 'Pumper', enabled: true, params: { amountPct: 20, phaseDeg: 0, rateDiv: 4 } },
    'gain': { type: 'gain', label: 'Gain', enabled: true, params: { gainDb: 0 } },
    'bitcrusher': { type: 'bitcrusher', label: 'BitCrusher / Lo-Fi', enabled: true, params: { bits: 11, downsample: 3, toneHz: 11500, mixPct: 25 } },
    'hyper-chorus': { type: 'hyper-chorus', label: 'HyperChorus', enabled: true, params: { rateHz: 1.2, depthMs: 10, widthPct: 80, mixPct: 36 } },
    'reverse-wash': { type: 'reverse-wash', label: 'Reverse Wash', enabled: true, params: { swellPct: 70, preDelayMs: 65, dampHz: 4200, mixPct: 30 } },
    'telephone': { type: 'telephone', label: 'Telephone / Lo-Fi Box', enabled: true, params: { lowCutHz: 340, highCutHz: 2800, drivePct: 35, mixPct: 75 } },
    'glitch-stutter': { type: 'glitch-stutter', label: 'Glitch Stutter', enabled: true, params: { intensityPct: 45, division: 8, mixPct: 100 } },
  };
  const tpl = map[type];
  return { ...tpl, id, params: { ...tpl.params } };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(36, 207, 95, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * BandLab-style rotary knob with vertical drag, Shift fine-control, and double-click reset
 */
const RotaryKnob: React.FC<{
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  size?: number;
  bipolar?: boolean;
  accentColor?: string;
  title?: string;
  onChange: (nextValue: number) => void;
}> = React.memo(
  ({
    value,
    min,
    max,
    step = 1,
    defaultValue = 0,
    size = 34,
    bipolar = false,
    accentColor = '#24CF5F',
    title,
    onChange,
  }) => {
    const dragRef = useRef<{ startY: number; startVal: number } | null>(null);
    const clamped = Math.max(min, Math.min(max, Number(value) || 0));
    const norm = max > min ? (clamped - min) / (max - min) : 0;

    // 270 deg sweep (-135° to +135° from top 12 o'clock)
    const startAngleDeg = -135;
    const totalSweepDeg = 270;
    const valueAngleDeg = startAngleDeg + norm * totalSweepDeg;
    const centerNorm = max > min ? Math.max(0, Math.min(1, (0 - min) / (max - min))) : 0.5;
    const zeroAngleDeg = startAngleDeg + centerNorm * totalSweepDeg;

    const r = size * 0.37;
    const cx = size / 2;
    const cy = size / 2;

    const polarToCartesian = (deg: number, radius: number) => {
      const rad = ((deg - 90) * Math.PI) / 180;
      return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
    };

    const describeArc = (a1: number, a2: number) => {
      const sweep = Math.abs(a2 - a1);
      if (sweep < 0.5) return '';
      const lo = Math.min(a1, a2);
      const hi = Math.max(a1, a2);
      const p1 = polarToCartesian(lo, r);
      const p2 = polarToCartesian(hi, r);
      const largeArc = hi - lo > 180 ? 1 : 0;
      return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
    };

    const trackArc = describeArc(startAngleDeg, startAngleDeg + totalSweepDeg);
    const activeArc = bipolar
      ? describeArc(zeroAngleDeg, valueAngleDeg)
      : describeArc(startAngleDeg, valueAngleDeg);
    const tip = polarToCartesian(valueAngleDeg, r * 0.62);
    const inner = polarToCartesian(valueAngleDeg, r * 0.16);

    const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
      e.preventDefault();
      e.stopPropagation();
      window.getSelection()?.removeAllRanges();
      document.body.classList.add('is-dragging');
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { startY: e.clientY, startVal: clamped };
    };

    const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragRef.current) return;
      const sensitivity = e.shiftKey ? 450 : 135;
      const delta = (dragRef.current.startY - e.clientY) / sensitivity;
      const raw = dragRef.current.startVal + delta * (max - min);
      const stepped = Math.round(raw / step) * step;
      const next = Math.max(min, Math.min(max, Number(stepped.toFixed(4))));
      onChange(next);
    };

    const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
      document.body.classList.remove('is-dragging');
      if (dragRef.current) {
        dragRef.current = null;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
    };

    return (
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onChange(Math.max(min, Math.min(max, defaultValue)));
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ cursor: 'ns-resize', userSelect: 'none', flexShrink: 0, display: 'block' }}
      >
        {title && <title>{title}</title>}
        <circle cx={cx} cy={cy} r={r * 0.82} fill="#131313" stroke="#2c2c2c" strokeWidth="1" />
        <path d={trackArc} fill="none" stroke="#262626" strokeWidth={Math.max(2.2, size * 0.085)} strokeLinecap="round" />
        {activeArc && (
          <path d={activeArc} fill="none" stroke={accentColor} strokeWidth={Math.max(2.2, size * 0.085)} strokeLinecap="round" />
        )}
        <line
          x1={inner.x}
          y1={inner.y}
          x2={tip.x}
          y2={tip.y}
          stroke="#ffffff"
          strokeWidth={Math.max(1.6, size * 0.06)}
          strokeLinecap="round"
        />
      </svg>
    );
  }
);

/**
 * High-resolution HiDPI continuous BandLab-style waveform canvas.
 * Uses exact decoded AudioBuffer samples when loaded, or dense smooth interpolated peaks pre-decode.
 */
const ClipWaveformCanvas: React.FC<{
  audioBuffer?: AudioBuffer | null;
  peaks: number[];
  widthPx: number;
  heightPx?: number;
  offsetSeconds?: number;
  durationSeconds?: number;
  playbackRate?: number;
  gainDb?: number;
  fadeInSeconds?: number;
  fadeOutSeconds?: number;
  reversed?: boolean;
  color: string;
  mutedLook?: boolean;
  buffersVersion?: number;
}> = React.memo(
  ({
    audioBuffer,
    peaks,
    widthPx,
    heightPx = 56,
    offsetSeconds = 0,
    durationSeconds = 1,
    playbackRate = 1,
    gainDb = 0,
    fadeInSeconds = 0,
    fadeOutSeconds = 0,
    reversed = false,
    color,
    mutedLook = false,
    buffersVersion = 0,
  }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(12, Math.min(4800, Math.round(widthPx)));
      const h = Math.max(16, Math.round(heightPx));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const upper = new Float32Array(w);
      const lower = new Float32Array(w);
      const gainMul = Math.max(0.05, Math.min(2.2, Math.pow(10, (gainDb || 0) / 20)));
      const safeDur = Math.max(0.05, durationSeconds || 1);
      const fadeInFrac = Math.min(0.5, (fadeInSeconds || 0) / safeDur);
      const fadeOutFrac = Math.min(0.5, (fadeOutSeconds || 0) / safeDur);

      if (audioBuffer && audioBuffer.length > 0) {
        const ch = audioBuffer.getChannelData(0);
        const sr = audioBuffer.sampleRate;
        const rate = Math.max(0.25, Math.min(4.0, playbackRate || 1));
        const spanSamples = Math.max(1, safeDur * rate * sr);
        const baseSample = Math.max(0, Math.min(ch.length - 1, (offsetSeconds || 0) * sr));
        const samplesPerPx = spanSamples / w;
        const stride = Math.max(1, Math.floor(samplesPerPx / 28));

        for (let x = 0; x < w; x++) {
          const pxFrac = x / w;
          const revFrac = reversed ? 1 - (x + 1) / w : pxFrac;
          const revEndFrac = reversed ? 1 - pxFrac : (x + 1) / w;
          const s0 = Math.max(0, Math.min(ch.length - 1, Math.floor(baseSample + revFrac * spanSamples)));
          const s1 = Math.max(s0 + 1, Math.min(ch.length, Math.floor(baseSample + revEndFrac * spanSamples)));

          let hi = 0;
          let lo = 0;
          for (let s = s0; s < s1; s += stride) {
            const v = ch[s];
            if (v > hi) hi = v;
            if (v < lo) lo = v;
          }

          let env = gainMul;
          if (fadeInFrac > 0 && pxFrac < fadeInFrac) env *= Math.max(0.02, pxFrac / fadeInFrac);
          if (fadeOutFrac > 0 && pxFrac > 1 - fadeOutFrac) env *= Math.max(0.02, (1 - pxFrac) / fadeOutFrac);

          upper[x] = Math.min(0.96, Math.max(0.015, hi * env));
          lower[x] = Math.max(-0.96, Math.min(-0.015, lo * env));
        }
      } else {
        const pts = peaks.length > 0 ? peaks : [0.35, 0.65, 0.45, 0.75];
        for (let x = 0; x < w; x++) {
          const pxFrac = x / w;
          const srcFrac = reversed ? 1 - pxFrac : pxFrac;
          const fIdx = srcFrac * (pts.length - 1);
          const i0 = Math.floor(fIdx);
          const i1 = Math.min(pts.length - 1, i0 + 1);
          const t = fIdx - i0;
          const raw = pts[i0] * (1 - t) + pts[i1] * t;

          let env = gainMul;
          if (fadeInFrac > 0 && pxFrac < fadeInFrac) env *= Math.max(0.02, pxFrac / fadeInFrac);
          if (fadeOutFrac > 0 && pxFrac > 1 - fadeOutFrac) env *= Math.max(0.02, (1 - pxFrac) / fadeOutFrac);

          const amp = Math.min(0.94, Math.max(0.02, raw * env));
          upper[x] = amp;
          lower[x] = -amp;
        }
      }

      const midY = h / 2;
      const halfH = (h - 4) / 2;
      const waveColor = mutedLook ? '#71717a' : color;

      // Continuous filled BandLab-style waveform body
      ctx.beginPath();
      ctx.moveTo(0, midY - upper[0] * halfH);
      for (let x = 1; x < w; x++) {
        ctx.lineTo(x + 0.5, midY - upper[x] * halfH);
      }
      for (let x = w - 1; x >= 0; x--) {
        ctx.lineTo(x + 0.5, midY - lower[x] * halfH);
      }
      ctx.closePath();
      ctx.fillStyle = mutedLook ? 'rgba(130, 130, 142, 0.65)' : hexToRgba(waveColor, 0.88);
      ctx.fill();

      // Subtle high-definition transient edge stroke
      ctx.beginPath();
      ctx.moveTo(0, midY - upper[0] * halfH);
      for (let x = 1; x < w; x++) ctx.lineTo(x + 0.5, midY - upper[x] * halfH);
      ctx.moveTo(0, midY - lower[0] * halfH);
      for (let x = 1; x < w; x++) ctx.lineTo(x + 0.5, midY - lower[x] * halfH);
      ctx.strokeStyle = mutedLook ? 'rgba(161, 161, 170, 0.55)' : hexToRgba(waveColor, 0.98);
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Center zero-axis line
      ctx.fillStyle = mutedLook ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.16)';
      ctx.fillRect(0, midY - 0.5, w, 1);
    }, [
      audioBuffer,
      peaks,
      widthPx,
      heightPx,
      offsetSeconds,
      durationSeconds,
      playbackRate,
      gainDb,
      fadeInSeconds,
      fadeOutSeconds,
      reversed,
      color,
      mutedLook,
      buffersVersion,
    ]);

    return (
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: `${heightPx}px`, display: 'block', pointerEvents: 'none' }}
      />
    );
  }
);

/**
 * Google-style snake / squiggle wave loader with bold Studio typography
 */
export const SnakeProgressSvg: React.FC = () => (
  <>
    <svg width="156" height="28" viewBox="0 0 156 28" fill="none">
      <path
        d="M 4 14 Q 16 2, 28 14 T 52 14 T 76 14 T 100 14 T 124 14 T 152 14"
        stroke="#222222"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M 4 14 Q 16 2, 28 14 T 52 14 T 76 14 T 100 14 T 124 14 T 152 14"
        stroke="#24CF5F"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
        className="studio-snake-path"
      />
    </svg>
    <style>{`
      .studio-snake-path {
        stroke-dasharray: 56 120;
        stroke-dashoffset: 0;
        animation: studioSnakeMove 1.15s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
      }
      @keyframes studioSnakeMove {
        0% { stroke-dashoffset: 176; }
        100% { stroke-dashoffset: -176; }
      }
    `}</style>
  </>
);

const StudioSnakeLoader: React.FC<{ title?: string }> = ({ title = 'Studio' }) => (
  <div className="vibba-squircle" style={{
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '18px',
    background: '#000000',
    borderRadius: '18px',
    border: '1px solid rgba(255,255,255,0.06)',
  }}>
    <div style={{ fontSize: '30px', fontWeight: 800, letterSpacing: '-0.03em', color: '#ffffff' }}>
      {title}
    </div>
    <SnakeProgressSvg />
  </div>
);

export const RecordingStudio: React.FC<RecordingStudioProps> = ({
  songs,
  playlists,
  initialBeatSong = null,
  initialStems = null,
  initialLyricsOpen = true,
  initialLyricSongId = null,
  onLibraryChanged,
  onLyricsChanged,
}) => {
  const engineRef = useRef<StudioAudioEngine>(new StudioAudioEngine());
  const [projects, setProjects] = useState<any[]>([]);
  const [project, setProject] = useState<StudioProjectData | null>(null);
  const [isStudioLoading, setIsStudioLoading] = useState(true);
  const [presets, setPresets] = useState<PresetRecord[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [selectedTrackIds, setSelectedTrackIds] = useState<string[]>([]);
  const [selectedClipIds, setSelectedClipIds] = useState<string[]>([]);
  const [primaryClipId, setPrimaryClipId] = useState<string | null>(null);
  const [lastClickedClipId, setLastClickedClipId] = useState<string | null>(null);
  const selectedClipId = primaryClipId || selectedClipIds[0] || null;
  const selectedClipIdsSet = useMemo(() => new Set(selectedClipIds), [selectedClipIds]);
  const selectedTrackIdsSet = useMemo(() => new Set(selectedTrackIds), [selectedTrackIds]);
  const selectedClipIdsRef = useRef<string[]>(selectedClipIds);
  selectedClipIdsRef.current = selectedClipIds;
  const selectedTrackIdsRef = useRef<string[]>(selectedTrackIds);
  selectedTrackIdsRef.current = selectedTrackIds;
  const setSelectedClipId = useCallback((id: string | null) => {
    setSelectedClipIds(id ? [id] : []);
    setPrimaryClipId(id);
    setLastClickedClipId(id);
  }, []);

  // Deep Undo / Redo + Persistent Session History
  const [undoStack, setUndoStack] = useState<StudioHistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<StudioHistoryEntry[]>([]);
  const undoStackRef = useRef<StudioHistoryEntry[]>([]);
  const redoStackRef = useRef<StudioHistoryEntry[]>([]);
  const [historySnapshots, setHistorySnapshots] = useState<StudioSnapshotMeta[]>([]);
  const [showHistoryPopover, setShowHistoryPopover] = useState(false);
  const [snapshotLabelInput, setSnapshotLabelInput] = useState('');
  const [isSavingSnapshot, setIsSavingSnapshot] = useState(false);
  const autoSnapshotTimerRef = useRef<number | null>(null);
  const gestureUndoRef = useRef<{ timer: number | null; active: boolean }>({ timer: null, active: false });
  const handleUndoRef = useRef<() => Promise<void>>(async () => {});
  const handleRedoRef = useRef<() => Promise<void>>(async () => {});

  // Transport & Recording state (60fps animations go through DOM refs, NOT setState!)
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [countInBeat, setCountInBeat] = useState<number | null>(null);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [pxPerSec, setPxPerSec] = useState(34);
  const [liveRecStartSec, setLiveRecStartSec] = useState(0);

  // DOM refs for 60fps zero-rerender updates
  const playheadSecRef = useRef<number>(0);
  const playheadNeedleRef = useRef<HTMLDivElement | null>(null);
  const timeDisplayRef = useRef<HTMLDivElement | null>(null);
  const masterMeterFillRef = useRef<HTMLDivElement | null>(null);
  const inputMeterFillRef = useRef<HTMLDivElement | null>(null);
  const inputDbRef = useRef<HTMLSpanElement | null>(null);
  const inputClipLedRef = useRef<HTMLSpanElement | null>(null);
  const tunerNoteRef = useRef<HTMLDivElement | null>(null);
  const tunerCentsRef = useRef<HTMLDivElement | null>(null);
  const tunerHzRef = useRef<HTMLSpanElement | null>(null);
  const tunerNeedleRef = useRef<HTMLDivElement | null>(null);
  const tunerKeyBadgeRef = useRef<HTMLSpanElement | null>(null);
  const liveRecBoxRef = useRef<HTMLDivElement | null>(null);
  const liveRecCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveRecPeaksRef = useRef<number[]>([]);

  // Closeable Left Packs-Only Beats Sidebar (collapsed by default for speed & clean layout)
  const [showPacksDrawer, setShowPacksDrawer] = useState<boolean>(false);
  const [selectedPackId, setSelectedPackId] = useState<string>('');
  const [packSongs, setPackSongs] = useState<any[]>([]);
  const [packSearch, setPackSearch] = useState('');
  const [previewingPath, setPreviewingPath] = useState<string | null>(null);

  // Right BandLab-Style Lyrics Drawer
  const [showLyricsDrawer, setShowLyricsDrawer] = useState<boolean>(initialLyricsOpen);
  const [lyricsTab, setLyricsTab] = useState<'teleprompter' | 'suggest' | 'vault' | 'dict'>('teleprompter');
  const [lyricsFontSize, setLyricsFontSize] = useState<number>(17);

  // Bottom dock (FX / Clip / Mic) + Resizable Split State
  const [dockTab, setDockTab] = useState<'fx' | 'clip' | 'input'>('fx');
  const [dockHeight, setDockHeight] = useState<number>(() => {
    const saved = Number(localStorage.getItem('vibba_studio_dock_height'));
    return Number.isFinite(saved) && saved >= 148 && saved <= 560 ? saved : 256;
  });
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [isResizingDock, setIsResizingDock] = useState<boolean>(false);
  const dockResizeRef = useRef<{ startY: number; startH: number } | null>(null);

  useEffect(() => {
    if (!isResizingDock) return;
    document.body.classList.add('is-dragging');
    const handleMove = (e: MouseEvent) => {
      const st = dockResizeRef.current;
      if (!st) return;
      const maxH = Math.min(560, Math.max(280, window.innerHeight - 250));
      const next = Math.max(148, Math.min(maxH, Math.round(st.startH + (st.startY - e.clientY))));
      setDockHeight(next);
    };
    const handleUp = () => {
      dockResizeRef.current = null;
      setIsResizingDock(false);
      document.body.classList.remove('is-dragging');
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      document.body.classList.remove('is-dragging');
    };
  }, [isResizingDock]);

  useEffect(() => {
    localStorage.setItem('vibba_studio_dock_height', String(dockHeight));
  }, [dockHeight]);

  // Drag & drop visual target over timeline
  const [dropIndicator, setDropIndicator] = useState<{ trackId: string; seconds: number } | null>(null);

  // Modals
  const [showNewModal, setShowNewModal] = useState(false);
  const [showKeybindsModal, setShowKeybindsModal] = useState(false);
  const [keybinds, setKeybinds] = useState<StudioKeybindMap>(() => loadKeybindMap());
  const keybindsRef = useRef<StudioKeybindMap>(keybinds);
  keybindsRef.current = keybinds;
  const keybindExecutorRef = useRef<(actionId: StudioActionId) => void>(() => {});
  const [newTitle, setNewTitle] = useState('NEW SESSION');
  const [newTemplate, setNewTemplate] = useState<'bigtrouper-stack' | 'blank'>('bigtrouper-stack');
  const [newBeatSongId, setNewBeatSongId] = useState<string>(initialBeatSong?.id || '');
  const [newBpm, setNewBpm] = useState<number>(initialBeatSong?.bpm || 140);
  const [newKey, setNewKey] = useState<string>(initialBeatSong?.musicalKey || 'F# min');

  // Input / Output Audio state
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [outputDevices, setOutputDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(
    () => localStorage.getItem('vibba_studio_input_id') || ''
  );
  const [selectedOutputId, setSelectedOutputId] = useState<string>(
    () => localStorage.getItem('vibba_studio_output_id') || ''
  );
  const [inputGainDb, setInputGainDb] = useState<number>(() => {
    const raw = Number(localStorage.getItem('vibba_studio_input_gain_db'));
    return Number.isFinite(raw) ? Math.max(-18, Math.min(6, raw)) : 0;
  });
  const [micStatus, setMicStatus] = useState<'idle' | 'opening' | 'live' | 'suspended' | 'denied' | 'error'>('idle');
  const [micError, setMicError] = useState<string | null>(null);
  const [micCtxInfo, setMicCtxInfo] = useState<{
    sampleRate: number;
    baseLatencyMs: number;
    state: AudioContextState;
    micOpen: boolean;
    micLabel: string;
    micMuted: boolean;
    wrapDetected: boolean;
  }>(() => ({
    sampleRate: 48000,
    baseLatencyMs: 0,
    state: 'suspended',
    micOpen: false,
    micLabel: '',
    micMuted: false,
    wrapDetected: false,
  }));

  // Presets & Bounce
  const [showSavePresetModal, setShowSavePresetModal] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [addFxMenuPos, setAddFxMenuPos] = useState<{ left: number; bottom: number } | null>(null);
  const [bounceFormat, setBounceFormat] = useState<'mp3' | 'wav' | 'flac'>('mp3');
  const [isBouncing, setIsBouncing] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [buffersVersion, setBuffersVersion] = useState(0);
  const [studioScreen, setStudioScreen] = useState<'sessions' | 'workspace'>(
    initialBeatSong || (initialStems && initialStems.length > 0) || initialLyricSongId ? 'workspace' : 'sessions'
  );
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [refABActive, setRefABActive] = useState(false);
  const [masterMono, setMasterMono] = useState(false);
  const [previewSessionId, setPreviewSessionId] = useState<string | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [automationTrackIds, setAutomationTrackIds] = useState<Set<string>>(() => new Set());
  const [automationParamByTrack, setAutomationParamByTrack] = useState<Record<string, AutomationParam>>({});
  const [autoPresetScope, setAutoPresetScope] = useState<'auto' | 'loop' | 'clip' | 'bars4' | 'full'>('auto');
  const [autoPresetMenu, setAutoPresetMenu] = useState<{
    trackId: string;
    left: number;
    top: number;
    anchorTopY?: number;
    sectionOverride?: { startSec: number; endSec: number; label: string };
  } | null>(null);
  const [autoHoverReadout, setAutoHoverReadout] = useState<{ trackId: string; text: string } | null>(null);
  const [collapsedTrackIds, setCollapsedTrackIds] = useState<Set<string>>(() => new Set());
  const [collapsedClipIds, setCollapsedClipIds] = useState<Set<string>>(() => new Set());
  const [frozenTracks, setFrozenTracks] = useState<Record<string, { origBypass: boolean; origClips: StudioClipData[] }>>({});
  const [freezingTrackId, setFreezingTrackId] = useState<string | null>(null);
  const trackNameInputRefs = useRef<Map<string, HTMLInputElement>>(new Map());
  const [clipClipboard, setClipClipboard] = useState<StudioClipData[]>([]);
  const [timelineMarqueeBox, setTimelineMarqueeBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [renamingClipId, setRenamingClipId] = useState<string | null>(null);
  const [renameClipDraft, setRenameClipDraft] = useState('');
  const [renamingTrackId, setRenamingTrackId] = useState<string | null>(null);
  const [renameTrackDraft, setRenameTrackDraft] = useState('');
  const [draggingTrackId, setDraggingTrackId] = useState<string | null>(null);
  const [trackDropLine, setTrackDropLine] = useState<{ insertIdx: number } | null>(null);
  const [analysisBanner, setAnalysisBanner] = useState<{
    clipName: string;
    peakDb: number;
    rmsDb: number;
    bpm: number | null;
    key: string | null;
  } | null>(null);
  const [contextMenu, setContextMenu] = useState<
    | { type: 'clip'; x: number; y: number; clipId: string; trackId: string; cursorSec: number }
    | { type: 'lane'; x: number; y: number; trackId: string; cursorSec: number }
    | { type: 'track'; x: number; y: number; trackId: string }
    | null
  >(null);

  // Merged Lyrics Studio state
  const [allLyrics, setAllLyrics] = useState<any[]>([]);
  const [lyricId, setLyricId] = useState<string | undefined>(undefined);
  const [lyricTitle, setLyricTitle] = useState('');
  const [lyricContent, setLyricContent] = useState('');
  const [lyricLane, setLyricLane] = useState('dark-carti');
  const [lyricStructure, setLyricStructure] = useState<'hook-verse' | 'full-song' | 'hook-only' | 'verse-only'>('hook-verse');
  const [lyricSeedWords, setLyricSeedWords] = useState('');
  const [vaultSearch, setVaultSearch] = useState('');
  const [beatSuggestions, setBeatSuggestions] = useState<any[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [dictionary, setDictionary] = useState<any[]>([]);
  const [dictText, setDictText] = useState('');
  const [dictCategory, setDictCategory] = useState<'hook_line' | 'verse_line' | 'adlib' | 'echo_word'>('hook_line');
  const [dictLane, setDictLane] = useState('dark-carti');
  const [dictRhyme, setDictRhyme] = useState('one');
  const [showAiConfig, setShowAiConfig] = useState(false);
  const [aiExpanding, setAiExpanding] = useState(false);
  const [remixingVocals, setRemixingVocals] = useState(false);
  const [aiProvider, setAiProvider] = useState<'local' | 'gemini' | 'openai' | 'ollama'>(
    () => (localStorage.getItem('vibba_ai_provider') as any) || 'local'
  );
  const [aiApiKey, setAiApiKey] = useState(() => localStorage.getItem('vibba_ai_key') || '');
  const [aiEndpointUrl, setAiEndpointUrl] = useState(() => localStorage.getItem('vibba_ai_endpoint') || '');

  // Transport & drag refs
  const tapTimesRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const hotRescheduleTimerRef = useRef<number | null>(null);
  const pendingDbRef = useRef<Map<string, { timer: number; flush: () => Promise<void> }>>(new Map());
  const playStartWallRef = useRef<number>(0);
  const playStartOffsetRef = useRef<number>(0);
  const lastMetronomeBeatRef = useRef<number>(-1);
  const projectRef = useRef<StudioProjectData | null>(project);
  projectRef.current = project;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const isRecordingRef = useRef(isRecording);
  isRecordingRef.current = isRecording;
  const pxPerSecRef = useRef(pxPerSec);
  pxPerSecRef.current = pxPerSec;

  const dragStateRef = useRef<{
    mode: 'move' | 'trim-left' | 'trim-right' | 'fade-in' | 'fade-out';
    clip: StudioClipData;
    startX: number;
    startY: number;
    origStart: number;
    origOffset: number;
    origDuration: number;
    origFadeIn: number;
    origFadeOut: number;
    origTrackId: string;
    preDragSnapshot: StudioProjectData;
    multiOrigins?: { id: string; startSeconds: number; trackId: string }[];
    narrowToClipIdOnNoDrag?: string | null;
  } | null>(null);

  const loopDragRef = useRef<{
    mode: 'loop-move' | 'loop-start' | 'loop-end';
    startX: number;
    origStartBar: number;
    origEndBar: number;
    preDragSnapshot: StudioProjectData;
  } | null>(null);

  const autoPointDragRef = useRef<{
    trackId: string;
    param: AutomationParam;
    laneRect: DOMRect;
    pointIndex: number;
    laneHeight: number;
    preDragSnapshot: StudioProjectData;
  } | null>(null);

  const timelineMarqueeRef = useRef<{
    startX: number;
    startY: number;
    additive: boolean;
    baseClipIds: string[];
    moved: boolean;
    clickedTrackId: string;
  } | null>(null);

  const trackDragRef = useRef<{
    trackId: string;
    origIdx: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const trackDropLineRef = useRef<{ insertIdx: number } | null>(null);

  const timelineScrollRef = useRef<HTMLDivElement | null>(null);
  const timelinePaneRef = useRef<HTMLDivElement | null>(null);
  const timelineInnerRef = useRef<HTMLDivElement | null>(null);
  const trackHeadersColRef = useRef<HTMLDivElement | null>(null);
  const scrollSyncLockRef = useRef<'tracks' | 'timeline' | null>(null);
  const pendingZoomScrollRef = useRef<number | null>(null);

  const [followPlayhead, setFollowPlayhead] = useState<boolean>(() => {
    const saved = localStorage.getItem('vibba_studio_follow_playhead');
    return saved === null ? true : saved === 'true';
  });
  const [followSuspended, setFollowSuspended] = useState(false);
  const [timelineExtendSec, setTimelineExtendSec] = useState(0);
  const [gridType, setGridType] = useState<StudioGridType>(() => loadSavedGridType());
  const gridTypeRef = useRef<StudioGridType>(gridType);
  gridTypeRef.current = gridType;
  const followPlayheadRef = useRef(followPlayhead);
  followPlayheadRef.current = followPlayhead;
  const followSuspendedRef = useRef(false);
  const lastAutoScrollLeftRef = useRef<number>(0);
  const lastZoomChangeAtRef = useRef<number>(0);
  const timelineTotalSecRef = useRef<number>(120);

  useEffect(() => {
    localStorage.setItem('vibba_studio_follow_playhead', String(followPlayhead));
  }, [followPlayhead]);

  useEffect(() => {
    saveGridType(gridType);
  }, [gridType]);

  // Order created playlists with "Beat Packs" first
  const orderedPacks = useMemo(() => {
    return [...playlists].sort((a, b) => {
      if (a.kind === 'beats' && b.kind !== 'beats') return -1;
      if (a.kind !== 'beats' && b.kind === 'beats') return 1;
      return 0;
    });
  }, [playlists]);

  const flashBanner = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => {
      setStatusBanner((c) => (c === msg ? null : c));
    }, 3000);
  };

  const formatTimeDisplay = useCallback((sec: number, bpm = 140, timeSigNum = 4) => {
    const spb = 60 / bpm;
    const spBar = spb * timeSigNum;
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    const bar = Math.floor(sec / spBar) + 1;
    const beat = Math.floor((sec % spBar) / spb) + 1;
    return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}  |  Bar ${bar}.${beat}`;
  }, []);

  const syncPlayheadDom = useCallback(
    (sec: number, options?: { snapIntoView?: boolean }) => {
      playheadSecRef.current = sec;
      if (playheadNeedleRef.current) {
        playheadNeedleRef.current.style.transform = `translateX(${sec * pxPerSecRef.current}px)`;
      }
      if (timeDisplayRef.current && projectRef.current) {
        timeDisplayRef.current.textContent = formatTimeDisplay(
          sec,
          projectRef.current.bpm,
          projectRef.current.timeSigNum
        );
      }
      if (isRecordingRef.current && liveRecBoxRef.current) {
        const w = Math.max(4, (sec - liveRecStartSec) * pxPerSecRef.current);
        liveRecBoxRef.current.style.width = `${w}px`;
      }
      const scroller = timelineScrollRef.current;
      if (
        scroller &&
        followPlayheadRef.current &&
        !followSuspendedRef.current &&
        (isPlayingRef.current || isRecordingRef.current || options?.snapIntoView)
      ) {
        const viewW = scroller.clientWidth;
        if (viewW > 40) {
          const playheadX = sec * pxPerSecRef.current;
          const curLeft = scroller.scrollLeft;
          const leadAnchor = viewW * 0.62;
          const maxScroll = Math.max(0, scroller.scrollWidth - viewW);
          let nextScroll: number | null = null;
          if (playheadX > curLeft + leadAnchor) {
            nextScroll = Math.min(maxScroll, playheadX - leadAnchor);
          } else if (playheadX < curLeft + 24) {
            nextScroll = Math.max(0, playheadX - viewW * 0.18);
          }
          if (nextScroll !== null && Math.abs(nextScroll - curLeft) >= 0.5) {
            lastAutoScrollLeftRef.current = nextScroll;
            scroller.scrollLeft = nextScroll;
            lastAutoScrollLeftRef.current = scroller.scrollLeft;
          }
        }
      }
    },
    [formatTimeDisplay, liveRecStartSec]
  );

  const refreshHistorySnapshots = useCallback(async (projId: string) => {
    try {
      const list = await window.vibba.studioListSnapshots(projId, 0);
      setHistorySnapshots(list);
    } catch {
      // ignore
    }
  }, []);

  const scheduleAutoSnapshot = useCallback(
    (label: string, delayMs = 360) => {
      if (autoSnapshotTimerRef.current) {
        window.clearTimeout(autoSnapshotTimerRef.current);
      }
      autoSnapshotTimerRef.current = window.setTimeout(async () => {
        autoSnapshotTimerRef.current = null;
        const curr = projectRef.current;
        if (!curr) return;
        try {
          const saved = await window.vibba.studioSaveSnapshot(curr.id, label, 'auto', curr);
          setHistorySnapshots((prev) => [saved, ...prev].slice(0, 240));
        } catch (err) {
          console.warn('Auto history snapshot failed:', err);
        }
      }, delayMs);
    },
    []
  );

  const setUndoEntries = useCallback((updater: (prev: StudioHistoryEntry[]) => StudioHistoryEntry[]) => {
    const next = updater(undoStackRef.current).slice(-MAX_UNDO_STEPS);
    undoStackRef.current = next;
    setUndoStack(next);
  }, []);

  const setRedoEntries = useCallback((updater: (prev: StudioHistoryEntry[]) => StudioHistoryEntry[]) => {
    const next = updater(redoStackRef.current).slice(-MAX_UNDO_STEPS);
    redoStackRef.current = next;
    setRedoStack(next);
  }, []);

  const pushUndo = useCallback(
    (snapshot: StudioProjectData, label = 'Edit', immediatePersist = false) => {
      const cloned: StudioProjectData = JSON.parse(JSON.stringify(snapshot));
      const fp = projectFingerprint(cloned);
      const top = undoStackRef.current[undoStackRef.current.length - 1];
      if (top && projectFingerprint(top.state) === fp) {
        return;
      }
      const entry: StudioHistoryEntry = {
        label,
        state: cloned,
        createdAt: Date.now(),
      };
      setUndoEntries((prev) => [...prev, entry]);
      setRedoEntries(() => []);
      scheduleAutoSnapshot(label, immediatePersist ? 50 : 380);
    },
    [setUndoEntries, setRedoEntries, scheduleAutoSnapshot]
  );

  const refreshDevices = useCallback(async () => {
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs = list.filter((d) => d.kind === 'audioinput');
      const outputs = list.filter((d) => d.kind === 'audiooutput');
      setAudioDevices(inputs);
      setOutputDevices(outputs);
      if (inputs.length > 0) {
        const hasMatch = selectedDeviceId && inputs.some((d) => d.deviceId === selectedDeviceId);
        if (!hasMatch && inputs[0].deviceId) {
          setSelectedDeviceId(inputs[0].deviceId);
          localStorage.setItem('vibba_studio_input_id', inputs[0].deviceId);
        }
      }
      if (selectedOutputId) {
        if (outputs.some((o) => o.deviceId === selectedOutputId)) {
          engineRef.current.setOutputDevice(selectedOutputId).catch(() => {});
        } else if (outputs.length > 0) {
          // Persisted output device was disconnected — revert cleanly to System Default
          setSelectedOutputId('');
          localStorage.removeItem('vibba_studio_output_id');
          engineRef.current.setOutputDevice('').catch(() => {});
        }
      }
    } catch (err) {
      console.error('Failed to enumerate audio devices:', err);
    }
  }, [selectedDeviceId, selectedOutputId]);

  const hydrateMissingClipPeaks = useCallback(async (loaded: StudioProjectData) => {
    const missing = loaded.clips.filter((c) => !c.peaks || c.peaks.length === 0);
    if (missing.length === 0) return;

    for (const clip of missing) {
      try {
        const buffer = await engineRef.current.loadAudioBuffer(clip.filePath);
        const peaks = extractPeaks(buffer, 1000);
        const updated = await window.vibba.studioUpdateClip(clip.id, {
          peaks,
          durationSeconds: clip.durationSeconds || buffer.duration,
          sourceDurationSeconds: buffer.duration,
        });
        if (updated) {
          setProject((prev) =>
            prev
              ? {
                  ...prev,
                  clips: prev.clips.map((c) => (c.id === clip.id ? { ...c, ...updated, peaks } : c)),
                }
              : prev
          );
          setBuffersVersion((v) => v + 1);
        }
      } catch (err) {
        console.warn('Could not decode clip waveform:', clip.filePath, err);
      }
    }
  }, []);

  const handleTogglePreviewSession = useCallback(async (sessionId: string) => {
    if (previewSessionId === sessionId) {
      engineRef.current.stopPlayback();
      setPreviewSessionId(null);
      return;
    }
    engineRef.current.stopPlayback();
    setPreviewSessionId(null);
    setPreviewLoadingId(sessionId);
    try {
      const full = await window.vibba.studioGetProject(sessionId);
      if (!full || !full.clips || full.clips.length === 0) {
        flashBanner('No clips to preview in this session');
        return;
      }
      const firstSec = Math.max(
        0,
        full.clips.reduce((min: number, c: StudioClipData) => Math.min(min, c.startSeconds), full.clips[0].startSeconds)
      );
      await engineRef.current.startPlayback(full, firstSec);
      setPreviewSessionId(sessionId);
    } catch (err: any) {
      flashBanner(`Preview failed: ${err.message}`);
    } finally {
      setPreviewLoadingId(null);
    }
  }, [previewSessionId]);

  const loadProjectById = useCallback(
    async (id: string) => {
      engineRef.current.stopPlayback();
      setPreviewSessionId(null);
      setIsPlaying(false);
      setIsRecording(false);
      const full = await window.vibba.studioGetProject(id);
      if (!full) return;
      setProject(full);
      projectRef.current = full;
      setStudioScreen('workspace');
      setShowHistoryPopover(false);
      setPlayheadSec(0);
      playheadSecRef.current = 0;

      // Hydrate persistent version history & seed deep Cmd/Ctrl+Z stack across restarts / tab switches
      try {
        let snaps = await window.vibba.studioListSnapshots(id, MAX_UNDO_STEPS);
        if (snaps.length === 0) {
          const initial = await window.vibba.studioSaveSnapshot(id, 'Session Opened', 'auto', full);
          snaps = [{ ...initial, snapshot: JSON.parse(JSON.stringify(full)) }];
        }
        setHistorySnapshots(
          snaps.map(({ snapshot: _s, ...meta }) => meta)
        );
        const autoWithPayload = snaps
          .filter((s) => s.kind === 'auto' && s.snapshot)
          .reverse(); // oldest -> newest
        const currFp = projectFingerprint(full);
        // Drop trailing head if identical to current project so first Cmd+Z goes cleanly to previous edit
        if (
          autoWithPayload.length > 0 &&
          projectFingerprint(autoWithPayload[autoWithPayload.length - 1].snapshot) === currFp
        ) {
          autoWithPayload.pop();
        }
        const seededUndo: StudioHistoryEntry[] = autoWithPayload.map((s) => ({
          id: s.id,
          label: s.label,
          state: s.snapshot,
          createdAt: typeof s.createdAt === 'string' ? new Date(s.createdAt).getTime() : new Date(s.createdAt).getTime(),
        }));
        undoStackRef.current = seededUndo;
        redoStackRef.current = [];
        setUndoStack(seededUndo);
        setRedoStack([]);
      } catch {
        undoStackRef.current = [];
        redoStackRef.current = [];
        setUndoStack([]);
        setRedoStack([]);
      }
      const defaultTrackId =
        full.tracks.find((t: StudioTrackData) => t.armed)?.id ||
        full.tracks[1]?.id ||
        full.tracks[0]?.id ||
        null;
      setSelectedTrackId(defaultTrackId);
      setSelectedTrackIds(defaultTrackId ? [defaultTrackId] : []);
      setSelectedClipId(full.clips[0]?.id || null);
      if (full.linkedLyric) {
        setLyricId(full.linkedLyric.id);
        setLyricTitle(full.linkedLyric.title);
        setLyricContent(full.linkedLyric.content);
        setLyricLane(full.linkedLyric.lane || 'dark-carti');
      }
      // Pre-warm audio buffers & reverb IRs asynchronously, then upgrade waveforms to sample resolution
      engineRef.current
        .prewarmProject(full)
        .then(() => setBuffersVersion((v) => v + 1))
        .catch(() => {});
      hydrateMissingClipPeaks(full);
    },
    [hydrateMissingClipPeaks]
  );

  // Load ONLY the selected Playlist / Beat Pack's songs when Packs drawer opens or pack switches
  useEffect(() => {
    if (!showPacksDrawer) return;
    if (!selectedPackId && orderedPacks.length > 0) {
      setSelectedPackId(orderedPacks[0].id);
      return;
    }
    if (!selectedPackId) {
      setPackSongs([]);
      return;
    }
    window.vibba.getPlaylist(selectedPackId).then((pl) => {
      setPackSongs(pl?.songs || []);
    });
  }, [showPacksDrawer, selectedPackId, orderedPacks]);

  // Initial Studio load
  useEffect(() => {
    let alive = true;
    (async () => {
      setIsStudioLoading(true);
      try {
        const [projList, presetList, lyricsList, dictList] = await Promise.all([
          window.vibba.studioListProjects(),
          window.vibba.studioListPresets(),
          window.vibba.getLyrics(),
          window.vibba.getStyleDictionary(),
        ]);
        if (!alive) return;
        setProjects(projList);
        setPresets(presetList);
        setAllLyrics(lyricsList);
        setDictionary(dictList);
        await refreshDevices();

        if (initialStems && initialStems.length > 0) {
          const lead = initialStems[0];
          const created = await window.vibba.studioCreateProject({
            title:
              initialStems.length > 1
                ? `${lead.title} (+${initialStems.length - 1} Stems)`
                : `${lead.title} — Session`,
            bpm: lead.bpm || 140,
            musicalKey: lead.musicalKey || 'F# min',
            template: 'bigtrouper-stack',
            beatSongId: lead.id,
          });
          if (created) {
            // Place additional selected stems onto consecutive tracks
            for (let i = 1; i < initialStems.length; i++) {
              const stem = initialStems[i];
              let targetTrack = created.tracks[i];
              if (!targetTrack) {
                targetTrack = await window.vibba.studioAddTrack(created.id, {
                  name: stem.title || `Stem ${i + 1}`,
                  trackType: 'vocal',
                  presetName: 'None',
                });
              }
              try {
                const buf = await engineRef.current.loadAudioBuffer(stem.filePath);
                const peaks = extractPeaks(buf, 1000);
                await window.vibba.studioAddClip({
                  projectId: created.id,
                  trackId: targetTrack.id,
                  name: stem.title || `Stem ${i + 1}`,
                  filePath: stem.filePath,
                  startSeconds: 0,
                  offsetSeconds: 0,
                  durationSeconds: buf.duration,
                  sourceDurationSeconds: buf.duration,
                  peaks,
                  color: targetTrack.color,
                  overwriteOverlap: true,
                });
              } catch (err) {
                console.warn('Could not load initial stem:', stem.filePath, err);
              }
            }
            setProjects(await window.vibba.studioListProjects());
            await loadProjectById(created.id);
          }
        } else if (initialBeatSong) {
          const created = await window.vibba.studioCreateProject({
            title: `${initialBeatSong.title} — Session`,
            bpm: initialBeatSong.bpm || 140,
            musicalKey: initialBeatSong.musicalKey || 'F# min',
            template: 'bigtrouper-stack',
            beatSongId: initialBeatSong.id,
          });
          setProjects(await window.vibba.studioListProjects());
          if (created) await loadProjectById(created.id);
        } else if (initialLyricSongId && projList.length > 0) {
          await loadProjectById(projList[0].id);
        } else if (projList.length === 0) {
          const first = await window.vibba.studioCreateProject({
            title: 'BIGTROUPER Session 01',
            bpm: 140,
            musicalKey: 'F# min',
            template: 'bigtrouper-stack',
          });
          setProjects(await window.vibba.studioListProjects());
          if (first) await loadProjectById(first.id);
        }

        if (initialLyricSongId) {
          setShowLyricsDrawer(true);
          const attached = await window.vibba.getLyrics(initialLyricSongId);
          if (attached.length > 0) {
            setLyricId(attached[0].id);
            setLyricTitle(attached[0].title);
            setLyricContent(attached[0].content);
            setLyricLane(attached[0].lane || 'dark-carti');
            setLyricsTab('teleprompter');
          } else {
            setLyricsTab('suggest');
            setLoadingSuggestions(true);
            window.vibba
              .suggestLyricsForBeat(initialLyricSongId)
              .then((res) => setBeatSuggestions(res.recommendations || []))
              .finally(() => setLoadingSuggestions(false));
          }
        }
      } finally {
        if (alive) setIsStudioLoading(false);
      }
    })();

    return () => {
      alive = false;
      if (hotRescheduleTimerRef.current) window.clearTimeout(hotRescheduleTimerRef.current);
      if (autoSnapshotTimerRef.current) {
        window.clearTimeout(autoSnapshotTimerRef.current);
        autoSnapshotTimerRef.current = null;
      }
      if (gestureUndoRef.current.timer) {
        window.clearTimeout(gestureUndoRef.current.timer);
        gestureUndoRef.current.timer = null;
      }
      pendingDbRef.current.forEach((entry) => {
        window.clearTimeout(entry.timer);
        void entry.flush();
      });
      pendingDbRef.current.clear();
      engineRef.current.dispose();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const armedTrack = project?.tracks.find((t) => t.armed) || null;
  const activeSelectedTrack =
    project?.tracks.find((t) => t.id === selectedTrackId) || project?.tracks[0] || null;
  const activeMonitorTrack =
    armedTrack ||
    (activeSelectedTrack && activeSelectedTrack.monitoring ? activeSelectedTrack : null) ||
    project?.tracks.find((t) => t.monitoring) ||
    null;
  const armedChainSig =
    activeMonitorTrack?.fxChain.map((m) => `${m.id}:${m.enabled ? 1 : 0}`).join('|') || '';

  const openAndSyncMic = useCallback(
    async (explicitDeviceId?: string, explicitMonitorTrack?: StudioTrackData | null) => {
      const targetDevice = explicitDeviceId !== undefined ? explicitDeviceId : selectedDeviceId;
      const targetMonitor =
        explicitMonitorTrack !== undefined ? explicitMonitorTrack : activeMonitorTrack;
      setMicStatus('opening');
      setMicError(null);
      try {
        if (window.vibba?.studioEnsureMicPermission) {
          const perm = await window.vibba.studioEnsureMicPermission();
          if (!perm.granted) {
            setMicStatus('denied');
            setMicError('macOS Microphone access is denied. Enable Vibba in System Settings → Privacy & Security → Microphone.');
            return false;
          }
        }
        engineRef.current.setInputGainDb(inputGainDb);
        await engineRef.current.openMic(
          targetDevice || undefined,
          targetMonitor,
          projectRef.current?.musicalKey
        );
        const info = engineRef.current.getContextInfo();
        setMicCtxInfo(info);
        setMicStatus(info.state === 'suspended' ? 'suspended' : 'live');
        await refreshDevices();
        return true;
      } catch (err: any) {
        const name = err?.name || '';
        const msg = err?.message || 'Microphone failed to initialize';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
          setMicStatus('denied');
          setMicError('Microphone permission blocked. Allow Vibba in System Settings → Privacy & Security → Microphone.');
        } else {
          setMicStatus('error');
          setMicError(msg);
        }
        console.warn('Mic access error:', err);
        return false;
      }
    },
    [selectedDeviceId, activeMonitorTrack, refreshDevices]
  );

  // Hot-plug USB / Bluetooth audio device listener
  useEffect(() => {
    const md = navigator.mediaDevices;
    if (!md || typeof md.addEventListener !== 'function') return;
    const onDeviceChange = () => {
      void refreshDevices();
    };
    md.addEventListener('devicechange', onDeviceChange);
    return () => md.removeEventListener('devicechange', onDeviceChange);
  }, [refreshDevices]);

  // Open hardware microphone whenever workspace has an armed track, monitoring track, OR Audio I/O & Mic tab is active
  useEffect(() => {
    if (studioScreen !== 'workspace' || !project) return;
    if (!armedTrack && dockTab !== 'input' && !activeMonitorTrack?.monitoring) {
      engineRef.current.closeMic();
      setMicStatus('idle');
      return;
    }
    const info = engineRef.current.getContextInfo();
    if (info.micOpen && !armedTrack && activeMonitorTrack?.monitoring) {
      // Mic already live — second effect handles rebuildMonitorChain cleanly without hardware glitch
      return;
    }
    void openAndSyncMic(selectedDeviceId || undefined, activeMonitorTrack);
  }, [studioScreen, project?.id, armedTrack?.id, activeMonitorTrack?.monitoring, dockTab, selectedDeviceId]);

  // Rewire live headphone monitor graph in place when toggling MON or adding/removing/enabling FX modules
  useEffect(() => {
    if (!activeMonitorTrack) return;
    engineRef.current.rebuildMonitorChain(activeMonitorTrack, project?.musicalKey).catch(() => {});
  }, [
    activeMonitorTrack?.id,
    activeMonitorTrack?.monitoring,
    activeMonitorTrack?.fxPresetName,
    armedChainSig,
    project?.musicalKey,
  ]);

  // Direct-DOM meter & pitch tuner updates (zero React re-renders!)
  useEffect(() => {
    const id = window.setInterval(() => {
      const { level, peakDb, freqHz } = engineRef.current.getInputMeterAndPitch();
      const masterLvl = engineRef.current.getMasterLevel();
      const ctxInfoNow = engineRef.current.getContextInfo();
      setMicCtxInfo((prev) =>
        prev.state === ctxInfoNow.state &&
        prev.sampleRate === ctxInfoNow.sampleRate &&
        prev.micOpen === ctxInfoNow.micOpen &&
        prev.micLabel === ctxInfoNow.micLabel &&
        prev.micMuted === ctxInfoNow.micMuted &&
        prev.wrapDetected === ctxInfoNow.wrapDetected
          ? prev
          : ctxInfoNow
      );
      setMicStatus((prev) => {
        if (prev === 'suspended' && ctxInfoNow.state === 'running' && ctxInfoNow.micOpen) return 'live';
        if (prev === 'live' && ctxInfoNow.state === 'suspended') return 'suspended';
        return prev;
      });

      if (masterMeterFillRef.current) {
        const pct = Math.min(100, masterLvl * 140);
        masterMeterFillRef.current.style.height = `${pct}%`;
        masterMeterFillRef.current.style.backgroundColor = masterLvl > 0.85 ? '#ef4444' : '#24CF5F';
      }
      if (inputMeterFillRef.current) {
        const pct = Math.min(100, level * 180);
        inputMeterFillRef.current.style.width = `${pct}%`;
        inputMeterFillRef.current.style.backgroundColor =
          level > 0.88 ? '#ef4444' : level > 0.65 ? '#eab308' : '#24CF5F';
      }
      if (inputDbRef.current) {
        inputDbRef.current.textContent = peakDb <= -70 ? '-∞ dB' : `${peakDb >= 0 ? '+' : ''}${peakDb} dB`;
        inputDbRef.current.style.color = peakDb > -1.5 ? '#ef4444' : '#a1a1aa';
      }
      if (inputClipLedRef.current) {
        const clipping = peakDb > -1.2;
        inputClipLedRef.current.style.backgroundColor = clipping ? '#ef4444' : '#1e1e1e';
        inputClipLedRef.current.style.color = clipping ? '#ffffff' : '#52525b';
      }
      if (tunerNoteRef.current && tunerCentsRef.current) {
        if (freqHz) {
          const info = freqToNoteInfo(freqHz);
          const inTune = Math.abs(info.cents) <= 12;
          const activeScale = getScaleNotes(projectRef.current?.musicalKey || 'F# min');
          const inKey = activeScale.has(info.note);

          tunerNoteRef.current.textContent = `${info.note}${info.octave}`;
          tunerNoteRef.current.style.color = inTune ? '#24CF5F' : '#eab308';
          tunerCentsRef.current.textContent = `${info.cents >= 0 ? '+' : ''}${info.cents}¢`;
          if (tunerHzRef.current) tunerHzRef.current.textContent = `${freqHz.toFixed(1)} Hz`;
          if (tunerNeedleRef.current) {
            const clampedCents = Math.max(-50, Math.min(50, info.cents));
            tunerNeedleRef.current.style.left = `${50 + clampedCents}%`;
            tunerNeedleRef.current.style.backgroundColor = inTune ? '#24CF5F' : '#eab308';
          }
          if (tunerKeyBadgeRef.current) {
            tunerKeyBadgeRef.current.textContent = inKey ? 'IN KEY' : 'OUT OF KEY';
            tunerKeyBadgeRef.current.style.color = inKey ? '#24CF5F' : '#f87171';
            tunerKeyBadgeRef.current.style.borderColor = inKey ? '#24CF5F' : '#ef4444';
          }
        } else {
          tunerNoteRef.current.textContent = '--';
          tunerNoteRef.current.style.color = '#52525b';
          tunerCentsRef.current.textContent = '0¢';
          if (tunerHzRef.current) tunerHzRef.current.textContent = '-- Hz';
          if (tunerNeedleRef.current) {
            tunerNeedleRef.current.style.left = '50%';
            tunerNeedleRef.current.style.backgroundColor = '#3f3f3f';
          }
          if (tunerKeyBadgeRef.current) {
            tunerKeyBadgeRef.current.textContent = 'LISTENING';
            tunerKeyBadgeRef.current.style.color = '#71717a';
            tunerKeyBadgeRef.current.style.borderColor = '#272727';
          }
        }
      }
    }, 85);
    return () => clearInterval(id);
  }, []);

  // Re-sync playhead DOM transform on zoom change
  useEffect(() => {
    syncPlayheadDom(playheadSecRef.current);
  }, [pxPerSec, project?.bpm, syncPlayheadDom]);

  const hotReschedulePlayback = useCallback((nextProj: StudioProjectData) => {
    if (!isPlayingRef.current || isRecordingRef.current) return;
    if (hotRescheduleTimerRef.current) {
      window.clearTimeout(hotRescheduleTimerRef.current);
    }
    hotRescheduleTimerRef.current = window.setTimeout(() => {
      hotRescheduleTimerRef.current = null;
      if (!isPlayingRef.current || isRecordingRef.current) return;
      const resumeAt = playheadSecRef.current;
      playStartWallRef.current = performance.now();
      playStartOffsetRef.current = resumeAt;
      engineRef.current.startPlayback(nextProj, resumeAt);
    }, 40);
  }, []);

  const scheduleDbPersist = useCallback((key: string, fn: () => Promise<void>, immediate = false) => {
    const existing = pendingDbRef.current.get(key);
    if (existing) window.clearTimeout(existing.timer);
    if (immediate) {
      pendingDbRef.current.delete(key);
      void fn();
      return;
    }
    const timer = window.setTimeout(() => {
      pendingDbRef.current.delete(key);
      void fn();
    }, 180);
    pendingDbRef.current.set(key, { timer, flush: fn });
  }, []);

  const beginGestureUndo = useCallback(
    (curr: StudioProjectData, label = 'Adjust Mix / FX') => {
      if (!gestureUndoRef.current.active) {
        gestureUndoRef.current.active = true;
        pushUndo(curr, label, false);
      }
      if (gestureUndoRef.current.timer) {
        window.clearTimeout(gestureUndoRef.current.timer);
      }
      gestureUndoRef.current.timer = window.setTimeout(() => {
        gestureUndoRef.current.active = false;
        gestureUndoRef.current.timer = null;
      }, 650);
    },
    [pushUndo]
  );

  const patchProject = async (
    updates: Partial<StudioProjectData>,
    skipUndo: boolean | 'silent' = false,
    undoLabel?: string
  ) => {
    const curr = projectRef.current;
    if (!curr) return;
    if (skipUndo === false) {
      const autoLabel =
        undoLabel ||
        (updates.bpm !== undefined
          ? `Tempo ${updates.bpm} BPM`
          : updates.musicalKey !== undefined
          ? `Key ${updates.musicalKey}`
          : updates.masteringPreset !== undefined
          ? `Mastering: ${updates.masteringPreset}`
          : updates.title !== undefined
          ? `Rename Session`
          : 'Project Settings');
      pushUndo(curr, autoLabel);
    } else if (skipUndo === true) {
      beginGestureUndo(curr, undoLabel || 'Adjust Master Volume');
    }
    const nextProj: StudioProjectData = { ...curr, ...updates };
    projectRef.current = nextProj;
    setProject(nextProj);

    if (updates.masterVolumeDb !== undefined) {
      engineRef.current.setLiveMasterVolume(updates.masterVolumeDb);
    }
    if ('masteringPreset' in updates && isPlayingRef.current && !isRecordingRef.current) {
      hotReschedulePlayback(nextProj);
    }

    if (skipUndo === true) {
      scheduleDbPersist(`project:${curr.id}`, () => window.vibba.studioUpdateProject(curr.id, updates));
    } else {
      await window.vibba.studioUpdateProject(curr.id, updates);
    }
  };

  const patchTrack = async (
    trackId: string,
    updates: Partial<StudioTrackData>,
    skipUndo: boolean | 'silent' = false,
    fxHint?: { modId: string; paramKey: string; value: number },
    undoLabel?: string
  ) => {
    const curr = projectRef.current;
    if (!curr) return;
    const targetTrack = curr.tracks.find((t) => t.id === trackId);
    const tName = targetTrack?.name || 'Track';
    if (skipUndo === false) {
      const autoLabel =
        undoLabel ||
        ('muted' in updates
          ? `${updates.muted ? 'Mute' : 'Unmute'} "${tName}"`
          : 'solo' in updates
          ? `${updates.solo ? 'Solo' : 'Unsolo'} "${tName}"`
          : 'fxPresetName' in updates
          ? `Preset ${updates.fxPresetName} on "${tName}"`
          : 'fxBypass' in updates
          ? `${updates.fxBypass ? 'Bypass' : 'Enable'} FX on "${tName}"`
          : 'fxChain' in updates
          ? `Edit FX on "${tName}"`
          : 'automation' in updates
          ? `Automation on "${tName}"`
          : 'autopitchEnabled' in updates
          ? `${updates.autopitchEnabled ? 'Enable' : 'Disable'} AutoTune on "${tName}"`
          : `Edit "${tName}"`);
      pushUndo(curr, autoLabel);
    } else if (skipUndo === true) {
      const gestLabel =
        undoLabel ||
        (fxHint
          ? `Adjust FX on "${tName}"`
          : 'volumeDb' in updates
          ? `Volume "${tName}"`
          : 'pan' in updates
          ? `Pan "${tName}"`
          : 'reverbSend' in updates
          ? `Reverb Send "${tName}"`
          : 'fxBlend' in updates
          ? `FX Blend "${tName}"`
          : `Adjust "${tName}"`);
      beginGestureUndo(curr, gestLabel);
    }
    const nextProj: StudioProjectData = {
      ...curr,
      tracks: curr.tracks.map((t) => (t.id === trackId ? { ...t, ...updates } : t)),
    };
    projectRef.current = nextProj;
    setProject(nextProj);

    // Apply live DSP updates instantaneously to both playing tracks AND live headphone monitoring
    if ('fxChain' in updates && fxHint) {
      engineRef.current.updateLiveModuleParam(trackId, fxHint.modId, fxHint.paramKey, fxHint.value);
    } else if (
      'volumeDb' in updates ||
      'pan' in updates ||
      'muted' in updates ||
      'solo' in updates ||
      'fxBlend' in updates ||
      'fxBypass' in updates ||
      'reverbSend' in updates ||
      'autopitchEnabled' in updates ||
      'autopitchStyle' in updates ||
      'autopitchAmount' in updates ||
      'autopitchRetuneMs' in updates ||
      'autopitchFormant' in updates ||
      'autopitchHumanize' in updates
    ) {
      const anySolo = nextProj.tracks.some((t) => t.solo);
      if ('solo' in updates) {
        for (const tr of nextProj.tracks) {
          engineRef.current.updateLiveTrackMix(tr, anySolo);
        }
      } else {
        const updatedTrack = nextProj.tracks.find((t) => t.id === trackId);
        if (updatedTrack) engineRef.current.updateLiveTrackMix(updatedTrack, anySolo);
      }
    }

    if (isPlayingRef.current && !isRecordingRef.current) {
      if ('fxChain' in updates && !fxHint) {
        hotReschedulePlayback(nextProj);
      } else if ('automation' in updates || 'sidechainDucking' in updates) {
        hotReschedulePlayback(nextProj);
      }
    }

    if (skipUndo === true) {
      scheduleDbPersist(`track:${trackId}`, () => window.vibba.studioUpdateTrack(trackId, updates));
    } else {
      await window.vibba.studioUpdateTrack(trackId, updates);
    }
  };

  const patchClip = async (
    clipId: string,
    updates: Partial<StudioClipData>,
    skipUndo: boolean | 'silent' = false,
    undoLabel?: string
  ) => {
    const curr = projectRef.current;
    if (!curr) return;
    const targetClip = curr.clips.find((c) => c.id === clipId);
    const cName = targetClip?.name || 'Clip';
    if (skipUndo === false) {
      const autoLabel =
        undoLabel ||
        ('muted' in updates
          ? `${updates.muted ? 'Mute' : 'Unmute'} "${cName}"`
          : 'reversed' in updates
          ? `Reverse "${cName}"`
          : 'name' in updates
          ? `Rename "${cName}"`
          : `Edit "${cName}"`);
      pushUndo(curr, autoLabel);
    } else if (skipUndo === true) {
      beginGestureUndo(curr, undoLabel || `Adjust "${cName}"`);
    }
    const nextProj: StudioProjectData = {
      ...curr,
      clips: curr.clips.map((c) => (c.id === clipId ? { ...c, ...updates } : c)),
    };
    projectRef.current = nextProj;
    setProject(nextProj);

    if (isPlayingRef.current && !isRecordingRef.current) {
      if (
        'fadeInSeconds' in updates ||
        'fadeOutSeconds' in updates ||
        'reversed' in updates ||
        'muted' in updates ||
        'startSeconds' in updates ||
        'offsetSeconds' in updates ||
        'durationSeconds' in updates ||
        'pitchSemitones' in updates ||
        'trackId' in updates
      ) {
        hotReschedulePlayback(nextProj);
      } else if ('gainDb' in updates || 'playbackRate' in updates) {
        const updatedClip = nextProj.clips.find((c) => c.id === clipId);
        if (updatedClip) {
          engineRef.current.updateLiveClipParams(
            updatedClip.id,
            updatedClip.gainDb,
            updatedClip.playbackRate,
            updatedClip.pitchSemitones
          );
        }
      }
    }

    if (skipUndo === true) {
      scheduleDbPersist(`clip:${clipId}`, () => window.vibba.studioUpdateClip(clipId, updates));
    } else {
      await window.vibba.studioUpdateClip(clipId, updates);
    }
  };

  const applySnapshot = async (target: StudioProjectData) => {
    // Cancel any queued debounced slider writes or auto-snapshots so they never overwrite the restored snapshot
    for (const pending of pendingDbRef.current.values()) {
      window.clearTimeout(pending.timer);
    }
    pendingDbRef.current.clear();
    if (autoSnapshotTimerRef.current) {
      window.clearTimeout(autoSnapshotTimerRef.current);
      autoSnapshotTimerRef.current = null;
    }
    if (gestureUndoRef.current.timer) {
      window.clearTimeout(gestureUndoRef.current.timer);
      gestureUndoRef.current.timer = null;
      gestureUndoRef.current.active = false;
    }

    const clonedTarget: StudioProjectData = JSON.parse(JSON.stringify(target));
    projectRef.current = clonedTarget;
    setProject(clonedTarget);
    if (isPlayingRef.current && !isRecordingRef.current) {
      hotReschedulePlayback(clonedTarget);
    }

    const hydrated = await window.vibba.studioRestoreSnapshot(clonedTarget.id, clonedTarget);
    if (hydrated) {
      projectRef.current = hydrated;
      setProject(hydrated);
      engineRef.current
        .prewarmProject(hydrated)
        .then(() => setBuffersVersion((v) => v + 1))
        .catch(() => {});
      if (isPlayingRef.current && !isRecordingRef.current) {
        hotReschedulePlayback(hydrated);
      }
    }
  };

  const handleUndo = async () => {
    const curr = projectRef.current;
    const stack = undoStackRef.current;
    if (!curr || stack.length === 0) return;
    const prev = stack[stack.length - 1];
    setUndoEntries((s) => s.slice(0, -1));
    setRedoEntries((r) => [
      ...r,
      { label: prev.label, state: JSON.parse(JSON.stringify(curr)), createdAt: Date.now() },
    ]);
    await applySnapshot(prev.state);
    flashBanner(`Undid: ${prev.label}`);
  };

  const handleRedo = async () => {
    const curr = projectRef.current;
    const stack = redoStackRef.current;
    if (!curr || stack.length === 0) return;
    const next = stack[stack.length - 1];
    setRedoEntries((s) => s.slice(0, -1));
    setUndoEntries((u) => [
      ...u,
      { label: next.label, state: JSON.parse(JSON.stringify(curr)), createdAt: Date.now() },
    ]);
    await applySnapshot(next.state);
    flashBanner(`Redid: ${next.label}`);
  };

  handleUndoRef.current = handleUndo;
  handleRedoRef.current = handleRedo;

  const handleSaveManualSnapshot = async () => {
    const curr = projectRef.current;
    if (!curr || isSavingSnapshot) return;
    setIsSavingSnapshot(true);
    try {
      const label = snapshotLabelInput.trim() || `Checkpoint (${curr.clips.length} clips)`;
      const saved = await window.vibba.studioSaveSnapshot(curr.id, label, 'manual', curr);
      setHistorySnapshots((prev) => [saved, ...prev]);
      setSnapshotLabelInput('');
      flashBanner(`Saved version "${saved.label}"`);
    } catch (err: any) {
      flashBanner(`Save version failed: ${err.message}`);
    } finally {
      setIsSavingSnapshot(false);
    }
  };

  const handleRestoreHistorySnapshot = async (meta: StudioSnapshotMeta) => {
    const curr = projectRef.current;
    if (!curr) return;
    try {
      const fullSnap = await window.vibba.studioGetSnapshot(meta.id);
      if (!fullSnap?.snapshot) {
        flashBanner('Snapshot data missing');
        return;
      }
      // Make restoring from History itself undoable via Cmd+Z and preserve current state in History
      const currClone: StudioProjectData = JSON.parse(JSON.stringify(curr));
      const restoreLabel = `Restored "${meta.label}"`;
      setUndoEntries((prev) => [
        ...prev,
        { label: `Restore "${meta.label}"`, state: currClone, createdAt: Date.now() },
      ]);
      setRedoEntries(() => []);
      await applySnapshot(fullSnap.snapshot);
      const saved = await window.vibba.studioSaveSnapshot(curr.id, restoreLabel, 'auto', projectRef.current || fullSnap.snapshot);
      setHistorySnapshots((prev) => [saved, ...prev]);
      setShowHistoryPopover(false);
      flashBanner(restoreLabel);
    } catch (err: any) {
      flashBanner(`Restore failed: ${err.message}`);
    }
  };

  const handleDeleteHistorySnapshot = async (snapshotId: string) => {
    try {
      await window.vibba.studioDeleteSnapshot(snapshotId);
      setHistorySnapshots((prev) => prev.filter((s) => s.id !== snapshotId));
    } catch (err: any) {
      flashBanner(`Delete snapshot failed: ${err.message}`);
    }
  };

  const secondsPerBeat = 60 / (project?.bpm || 140);
  const secondsPerBar = secondsPerBeat * (project?.timeSigNum || 4);

  const drawLiveRecCanvas = () => {
    const canvas = liveRecCanvasRef.current;
    if (!canvas) return;
    const peaks = liveRecPeaksRef.current;
    const w = Math.max(20, canvas.clientWidth || 120);
    const h = 48;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    if (peaks.length === 0) return;

    const midY = h / 2;
    const halfH = (h - 6) / 2;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const idx = Math.min(peaks.length - 1, Math.floor((x / w) * peaks.length));
      const y = midY - Math.max(0.03, peaks[idx]) * halfH;
      if (x === 0) ctx.moveTo(0, y);
      else ctx.lineTo(x, y);
    }
    for (let x = w - 1; x >= 0; x--) {
      const idx = Math.min(peaks.length - 1, Math.floor((x / w) * peaks.length));
      const y = midY + Math.max(0.03, peaks[idx]) * halfH;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.fill();
  };

  const stopAllTransport = useCallback(async () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    engineRef.current.stopPlayback();
    setPreviewingPath(null);
    setIsPlaying(false);
    setPlayheadSec(playheadSecRef.current);

    if (isRecordingRef.current && projectRef.current) {
      setIsRecording(false);
      const latencyMs = projectRef.current.inputLatencyMs || 0;
      const { wavBytes, durationSeconds, peaks } = engineRef.current.stopRecordingCapture(latencyMs);
      const targetTrack =
        projectRef.current.tracks.find((t) => t.armed) ||
        projectRef.current.tracks[1] ||
        projectRef.current.tracks[0];
      if (targetTrack && durationSeconds > 0.15) {
        const takeNum = projectRef.current.clips.filter((c) => c.trackId === targetTrack.id).length + 1;
        const clipName = `${targetTrack.name} Take ${takeNum}`;
        pushUndo(projectRef.current, `Record "${clipName}"`, true);
        const { filePath } = await window.vibba.studioSaveRecordingWav(
          projectRef.current.id,
          `${targetTrack.id}-take-${Date.now()}`,
          wavBytes
        );
        // Punch-in overwriteOverlap ensures any covered/overlapping clips on the same track are trimmed/split/replaced
        const { clip: savedClip, trackClips } = await window.vibba.studioAddClip({
          projectId: projectRef.current.id,
          trackId: targetTrack.id,
          name: clipName,
          filePath,
          startSeconds: liveRecStartSec,
          offsetSeconds: 0,
          durationSeconds,
          sourceDurationSeconds: durationSeconds,
          peaks,
          color: targetTrack.color,
          overwriteOverlap: true,
        });
        if (projectRef.current) {
          const nextProj = {
            ...projectRef.current,
            clips: projectRef.current.clips
              .filter((c) => c.trackId !== targetTrack.id)
              .concat(trackClips),
          };
          projectRef.current = nextProj;
          setProject(nextProj);
        }
        setSelectedClipId(savedClip.id);
        engineRef.current
          .loadAudioBuffer(filePath)
          .then(() => setBuffersVersion((v) => v + 1))
          .catch(() => {});
        flashBanner(`Recorded ${durationSeconds.toFixed(1)}s onto ${targetTrack.name}`);
      }
      liveRecPeaksRef.current = [];
    }
  }, [liveRecStartSec, pushUndo]);

  const startTransportLoop = useCallback(
    (startOffset: number) => {
      playStartWallRef.current = performance.now();
      playStartOffsetRef.current = startOffset;
      lastMetronomeBeatRef.current = -1;

      const tick = () => {
        const currProj = projectRef.current;
        if (!currProj) return;
        const elapsed = (performance.now() - playStartWallRef.current) / 1000;
        let currentPos = playStartOffsetRef.current + elapsed;
        const secPerBeat = 60 / currProj.bpm;
        const secPerBar = secPerBeat * currProj.timeSigNum;

        if (currProj.loopEnabled && !isRecordingRef.current) {
          const loopStartSec = Math.max(0, (currProj.loopStartBar - 1) * secPerBar);
          const loopEndSec = Math.max(loopStartSec + secPerBar, (currProj.loopEndBar - 1) * secPerBar);
          if (currentPos >= loopEndSec) {
            currentPos = loopStartSec;
            playStartWallRef.current = performance.now();
            playStartOffsetRef.current = loopStartSec;
            engineRef.current.startPlayback(currProj, loopStartSec);
          }
        }

        if (currProj.metronomeEnabled) {
          const beatIndex = Math.floor(currentPos / secPerBeat);
          if (beatIndex !== lastMetronomeBeatRef.current && beatIndex >= 0) {
            lastMetronomeBeatRef.current = beatIndex;
            engineRef.current.playClick(beatIndex % currProj.timeSigNum === 0);
          }
        }

        if (currentPos > timelineTotalSecRef.current - 20) {
          const nextMinTotal = Math.ceil((currentPos + 45) / 30) * 30;
          timelineTotalSecRef.current = nextMinTotal;
          setTimelineExtendSec(nextMinTotal);
        }

        syncPlayheadDom(currentPos);
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    },
    [syncPlayheadDom]
  );

  const togglePlay = async () => {
    if (!project) return;
    if (isPlaying || isRecording) {
      await stopAllTransport();
      return;
    }
    engineRef.current.stopPreview();
    setPreviewingPath(null);
    followSuspendedRef.current = false;
    setFollowSuspended(false);
    isPlayingRef.current = true;
    setIsPlaying(true);
    const startAt = playheadSecRef.current;
    syncPlayheadDom(startAt, { snapIntoView: true });
    await engineRef.current.startPlayback(project, startAt);
    startTransportLoop(startAt);
  };

  const startRecording = async () => {
    if (!project) return;
    if (isRecording) {
      await stopAllTransport();
      return;
    }
    const armed = project.tracks.find((t) => t.armed);
    if (!armed) {
      flashBanner('Arm a vocal track (R) before recording');
      return;
    }

    try {
      await engineRef.current.resumeContext();
      const ok = await openAndSyncMic(selectedDeviceId || undefined, armed);
      if (!ok) {
        flashBanner('Microphone access required — check Audio, Mic & Pitch routing');
        setDockTab('input');
        return;
      }
      await engineRef.current.prewarmProject(project);
    } catch (err: any) {
      flashBanner(`Microphone access required to record: ${err.message}`);
      setDockTab('input');
      return;
    }

    engineRef.current.stopPreview();
    setPreviewingPath(null);

    const punchPoint = playheadSecRef.current;
    const countBars = project.countInBars || 0;
    if (countBars > 0) {
      const totalBeats = countBars * project.timeSigNum;
      const beatMs = (60 / project.bpm) * 1000;
      for (let b = 0; b < totalBeats; b++) {
        setCountInBeat(totalBeats - b);
        engineRef.current.playClick(b % project.timeSigNum === 0);
        await new Promise((r) => setTimeout(r, beatMs));
      }
      setCountInBeat(null);
    }

    liveRecPeaksRef.current = [];
    setLiveRecStartSec(punchPoint);
    followSuspendedRef.current = false;
    setFollowSuspended(false);
    isRecordingRef.current = true;
    isPlayingRef.current = true;
    setIsRecording(true);
    setIsPlaying(true);
    syncPlayheadDom(punchPoint, { snapIntoView: true });

    // Silence any existing clips on the armed track from punchPoint onward while recording over them
    await engineRef.current.startPlayback(project, punchPoint, {
      punchInTrackId: armed.id,
      punchInStartSec: punchPoint,
    });
    await engineRef.current.startRecordingCapture((peak) => {
      liveRecPeaksRef.current.push(Number(peak.toFixed(3)));
      if (liveRecPeaksRef.current.length > 400) liveRecPeaksRef.current.shift();
      drawLiveRecCanvas();
    });
    startTransportLoop(punchPoint);
  };

  const selectedClips = useMemo(() => {
    if (!project) return [] as StudioClipData[];
    if (selectedClipIds.length === 0) return [];
    return project.clips.filter((c) => selectedClipIdsSet.has(c.id));
  }, [project, selectedClipIds.length, selectedClipIdsSet]);

  const selectedClip = project?.clips.find((c) => c.id === selectedClipId) || selectedClips[0] || null;
  const selectedTrack =
    project?.tracks.find((t) => t.id === (selectedClip?.trackId || selectedTrackId)) ||
    project?.tracks[0] ||
    null;

  const getOrderedClips = useCallback((curr: StudioProjectData) => {
    const posMap = new Map(curr.tracks.map((t, i) => [t.id, i]));
    return [...curr.clips].sort((a, b) => {
      const ta = posMap.get(a.trackId) ?? 0;
      const tb = posMap.get(b.trackId) ?? 0;
      if (ta !== tb) return ta - tb;
      return a.startSeconds - b.startSeconds;
    });
  }, []);

  const selectClipWithModifiers = useCallback(
    (clipId: string, trackId: string, e: { metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean }) => {
      const curr = projectRef.current;
      setSelectedTrackId(trackId);
      setSelectedTrackIds([trackId]);
      if (e.metaKey || e.ctrlKey) {
        setSelectedClipIds((prev) => {
          const exists = prev.includes(clipId);
          const next = exists ? prev.filter((id) => id !== clipId) : [...prev, clipId];
          setPrimaryClipId(exists ? (next[next.length - 1] || null) : clipId);
          return next;
        });
        setLastClickedClipId(clipId);
        return;
      }
      if (e.shiftKey && curr) {
        const ordered = getOrderedClips(curr);
        const anchor = lastClickedClipId || primaryClipId || selectedClipIdsRef.current[0] || clipId;
        const aIdx = ordered.findIndex((c) => c.id === anchor);
        const bIdx = ordered.findIndex((c) => c.id === clipId);
        if (aIdx >= 0 && bIdx >= 0) {
          const [lo, hi] = [Math.min(aIdx, bIdx), Math.max(aIdx, bIdx)];
          const rangeIds = ordered.slice(lo, hi + 1).map((c) => c.id);
          setSelectedClipIds((prev) => Array.from(new Set([...prev, ...rangeIds])));
        } else {
          setSelectedClipIds((prev) => (prev.includes(clipId) ? prev : [...prev, clipId]));
        }
        setPrimaryClipId(clipId);
        setLastClickedClipId(clipId);
        return;
      }
      setSelectedClipId(clipId);
    },
    [getOrderedClips, lastClickedClipId, primaryClipId, setSelectedClipId]
  );

  const handleTrackHeaderSelect = useCallback(
    (trackId: string, e: { metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean }) => {
      const curr = projectRef.current;
      setDockTab('fx');
      if (e.metaKey || e.ctrlKey) {
        setSelectedTrackIds((prev) => {
          const exists = prev.includes(trackId);
          const next = exists ? prev.filter((id) => id !== trackId) : [...prev, trackId];
          setSelectedTrackId(exists ? (next[next.length - 1] || trackId) : trackId);
          return next.length > 0 ? next : [trackId];
        });
        return;
      }
      if (e.shiftKey && curr) {
        const anchor = selectedTrackId || selectedTrackIdsRef.current[0] || trackId;
        const aIdx = curr.tracks.findIndex((t) => t.id === anchor);
        const bIdx = curr.tracks.findIndex((t) => t.id === trackId);
        if (aIdx >= 0 && bIdx >= 0) {
          const [lo, hi] = [Math.min(aIdx, bIdx), Math.max(aIdx, bIdx)];
          const range = curr.tracks.slice(lo, hi + 1).map((t) => t.id);
          setSelectedTrackIds((prev) => Array.from(new Set([...prev, ...range])));
        }
        setSelectedTrackId(trackId);
        return;
      }
      setSelectedTrackId(trackId);
      setSelectedTrackIds([trackId]);
    },
    [selectedTrackId]
  );

  const handleSplitSelectedClip = async () => {
    const curr = projectRef.current;
    if (!curr || !selectedClip) return;
    try {
      pushUndo(curr, `Split "${selectedClip.name}"`, true);
      const res = await window.vibba.studioSplitClip(selectedClip.id, playheadSecRef.current);
      const nextClips = curr.clips.filter((c) => c.id !== selectedClip.id).concat([res.leftClip, res.rightClip]);
      const nextProj = { ...curr, clips: nextClips };
      projectRef.current = nextProj;
      setProject(nextProj);
      setSelectedClipId(res.rightClip.id);
      hotReschedulePlayback(nextProj);
      flashBanner('Split clip at playhead');
    } catch (err: any) {
      flashBanner(err.message);
    }
  };

  const handleDuplicateSelectedClip = async (overrideClips?: StudioClipData[]) => {
    const curr = projectRef.current;
    const targets =
      overrideClips && overrideClips.length > 0
        ? overrideClips
        : selectedClips.length > 0
        ? selectedClips
        : selectedClip
        ? [selectedClip]
        : [];
    if (!curr || targets.length === 0) return;

    pushUndo(
      curr,
      targets.length > 1 ? `Duplicate ${targets.length} clips` : `Duplicate "${targets[0].name}"`,
      true
    );
    const created: StudioClipData[] = [];
    for (const target of targets) {
      const dup = await window.vibba.studioDuplicateClip(target.id);
      created.push(dup);
    }
    const nextProj = { ...curr, clips: [...curr.clips, ...created] };
    projectRef.current = nextProj;
    setProject(nextProj);
    const newIds = created.map((c) => c.id);
    setSelectedClipIds(newIds);
    setPrimaryClipId(newIds[0] || null);
    hotReschedulePlayback(nextProj);
    flashBanner(targets.length > 1 ? `Duplicated ${targets.length} clips` : 'Duplicated clip');
  };

  const handleDeleteSelectedClip = async (overrideClips?: StudioClipData[]) => {
    const curr = projectRef.current;
    const targets =
      overrideClips && overrideClips.length > 0
        ? overrideClips
        : selectedClips.length > 0
        ? selectedClips
        : selectedClip
        ? [selectedClip]
        : [];
    if (!curr || targets.length === 0) return;

    const targetIds = new Set(targets.map((c) => c.id));
    pushUndo(
      curr,
      targets.length > 1 ? `Delete ${targets.length} clips` : `Delete "${targets[0].name}"`,
      true
    );
    for (const id of targetIds) {
      await window.vibba.studioDeleteClip(id);
    }
    const nextProj = { ...curr, clips: curr.clips.filter((c) => !targetIds.has(c.id)) };
    projectRef.current = nextProj;
    setProject(nextProj);
    setSelectedClipId(null);
    hotReschedulePlayback(nextProj);
    flashBanner(targets.length > 1 ? `Deleted ${targets.length} clips` : 'Deleted clip');
  };

  const toggleTrackCollapsed = (trackId: string) => {
    setCollapsedTrackIds((prev) => {
      const next = new Set(prev);
      if (next.has(trackId)) next.delete(trackId);
      else next.add(trackId);
      return next;
    });
  };

  const toggleClipCollapsed = (clipId: string) => {
    setCollapsedClipIds((prev) => {
      const next = new Set(prev);
      if (next.has(clipId)) next.delete(clipId);
      else next.add(clipId);
      return next;
    });
  };

  const toggleAllTracksCollapsed = () => {
    if (!project) return;
    setCollapsedTrackIds((prev) => {
      if (prev.size === project.tracks.length) return new Set();
      return new Set(project.tracks.map((t) => t.id));
    });
  };

  const handleCopyClip = (clipOrList: StudioClipData | StudioClipData[]) => {
    const list = Array.isArray(clipOrList) ? clipOrList : [clipOrList];
    if (list.length === 0) return;
    setClipClipboard(list.map((c) => ({ ...c })));
    flashBanner(list.length > 1 ? `Copied ${list.length} clips` : `Copied "${list[0].name}"`);
  };

  const handleCutClip = async (clipOrList: StudioClipData | StudioClipData[]) => {
    const curr = projectRef.current;
    const list = Array.isArray(clipOrList) ? clipOrList : [clipOrList];
    if (!curr || list.length === 0) return;
    const cutIds = new Set(list.map((c) => c.id));
    setClipClipboard(list.map((c) => ({ ...c })));
    pushUndo(curr, list.length > 1 ? `Cut ${list.length} clips` : `Cut "${list[0].name}"`, true);
    for (const id of cutIds) {
      await window.vibba.studioDeleteClip(id);
    }
    const nextProj = { ...curr, clips: curr.clips.filter((c) => !cutIds.has(c.id)) };
    projectRef.current = nextProj;
    setProject(nextProj);
    setSelectedClipIds((prev) => prev.filter((id) => !cutIds.has(id)));
    if (primaryClipId && cutIds.has(primaryClipId)) setPrimaryClipId(null);
    hotReschedulePlayback(nextProj);
    flashBanner(list.length > 1 ? `Cut ${list.length} clips` : `Cut "${list[0].name}"`);
  };

  const handlePasteClip = async (targetTrackId?: string, atSeconds?: number) => {
    const curr = projectRef.current;
    if (!curr || clipClipboard.length === 0) return;
    const baseTrack =
      curr.tracks.find((t) => t.id === (targetTrackId || selectedTrackId)) || curr.tracks[0];
    if (!baseTrack) return;

    const sorted = [...clipClipboard].sort((a, b) => a.startSeconds - b.startSeconds);
    const minStart = sorted[0].startSeconds;
    const baseStart = Math.max(0, atSeconds ?? playheadSecRef.current);
    const uniqueSrcTracks = Array.from(new Set(sorted.map((c) => c.trackId)));
    const baseTrackIdx = Math.max(0, curr.tracks.findIndex((t) => t.id === baseTrack.id));

    pushUndo(
      curr,
      sorted.length > 1 ? `Paste ${sorted.length} clips` : `Paste "${sorted[0].name}"`,
      true
    );

    const touchedTrackClips = new Map<string, StudioClipData[]>();
    const pastedIds: string[] = [];

    for (const src of sorted) {
      let dstTrack = baseTrack;
      if (uniqueSrcTracks.length > 1) {
        const srcIdx = curr.tracks.findIndex((t) => t.id === src.trackId);
        const minSrcIdx = curr.tracks.findIndex((t) => t.id === sorted[0].trackId);
        const offsetIdx = srcIdx >= 0 && minSrcIdx >= 0 ? srcIdx - minSrcIdx : 0;
        const clampedIdx = Math.max(0, Math.min(curr.tracks.length - 1, baseTrackIdx + offsetIdx));
        dstTrack = curr.tracks[clampedIdx] || baseTrack;
      }
      const { clip: pasted, trackClips } = await window.vibba.studioAddClip({
        projectId: curr.id,
        trackId: dstTrack.id,
        name: `${src.name} (Copy)`,
        filePath: src.filePath,
        startSeconds: baseStart + Math.max(0, src.startSeconds - minStart),
        offsetSeconds: src.offsetSeconds,
        durationSeconds: src.durationSeconds,
        sourceDurationSeconds: src.sourceDurationSeconds,
        peaks: src.peaks,
        color: dstTrack.color,
        overwriteOverlap: true,
      });
      pastedIds.push(pasted.id);
      touchedTrackClips.set(dstTrack.id, trackClips);
    }

    const nextProj = {
      ...curr,
      clips: curr.clips
        .filter((c) => !touchedTrackClips.has(c.trackId))
        .concat(Array.from(touchedTrackClips.values()).flat()),
    };
    projectRef.current = nextProj;
    setProject(nextProj);
    setSelectedClipIds(pastedIds);
    setPrimaryClipId(pastedIds[0] || null);
    setSelectedTrackId(baseTrack.id);
    setSelectedTrackIds([baseTrack.id]);
    hotReschedulePlayback(nextProj);
    flashBanner(sorted.length > 1 ? `Pasted ${sorted.length} clips` : `Pasted "${sorted[0].name}"`);
  };

  const handleBatchTrackMute = async (clickedTrack: StudioTrackData) => {
    const curr = projectRef.current;
    if (!curr) return;
    if (selectedTrackIds.length > 1 && selectedTrackIdsSet.has(clickedTrack.id)) {
      const nextMuted = !clickedTrack.muted;
      const targets = curr.tracks.filter((t) => selectedTrackIdsSet.has(t.id));
      pushUndo(curr, `${nextMuted ? 'Mute' : 'Unmute'} ${targets.length} tracks`, true);
      for (const tr of targets) {
        await patchTrack(tr.id, { muted: nextMuted }, 'silent');
      }
      return;
    }
    await patchTrack(clickedTrack.id, { muted: !clickedTrack.muted });
  };

  const handleBatchTrackSolo = async (clickedTrack: StudioTrackData) => {
    const curr = projectRef.current;
    if (!curr) return;
    if (selectedTrackIds.length > 1 && selectedTrackIdsSet.has(clickedTrack.id)) {
      const nextSolo = !clickedTrack.solo;
      const targets = curr.tracks.filter((t) => selectedTrackIdsSet.has(t.id));
      pushUndo(curr, `${nextSolo ? 'Solo' : 'Unsolo'} ${targets.length} tracks`, true);
      for (const tr of targets) {
        await patchTrack(tr.id, { solo: nextSolo }, 'silent');
      }
      return;
    }
    await patchTrack(clickedTrack.id, { solo: !clickedTrack.solo });
  };

  const handleSliceClipAt = async (clip: StudioClipData, splitSec: number) => {
    const curr = projectRef.current;
    if (!curr) return;
    try {
      pushUndo(curr, `Slice "${clip.name}"`, true);
      const res = await window.vibba.studioSplitClip(clip.id, splitSec);
      const nextClips = curr.clips.filter((c) => c.id !== clip.id).concat([res.leftClip, res.rightClip]);
      const nextProj = { ...curr, clips: nextClips };
      projectRef.current = nextProj;
      setProject(nextProj);
      setSelectedClipId(res.rightClip.id);
      hotReschedulePlayback(nextProj);
      flashBanner('Sliced clip');
    } catch (err: any) {
      flashBanner(err.message);
    }
  };

  const handleSetCycleToClip = async (clip: StudioClipData) => {
    const curr = projectRef.current;
    if (!curr) return;
    const spb = (60 / curr.bpm) * (curr.timeSigNum || 4);
    const startBar = Math.max(1, Number((clip.startSeconds / spb + 1).toFixed(2)));
    const endBar = Math.max(startBar + 0.25, Number(((clip.startSeconds + clip.durationSeconds) / spb + 1).toFixed(2)));
    await patchProject({
      loopEnabled: true,
      loopStartBar: startBar,
      loopEndBar: endBar,
    });
    flashBanner(`Cycle locked to "${clip.name}"`);
  };

  const handleExportClipWav = async (clip: StudioClipData) => {
    try {
      flashBanner(`Preparing "${clip.name}.wav"...`);
      const { wavBytes } = await engineRef.current.renderClipProcessedWav(clip, 'export');
      const res = await window.vibba.studioExportClipWav(clip.name, wavBytes);
      if (!res.canceled && res.filePath) {
        flashBanner(`Exported WAV: ${res.filePath.split('/').pop()}`);
      }
    } catch (err: any) {
      flashBanner(`Export failed: ${err.message}`);
    }
  };

  const handleNormalizeClip = async (clip: StudioClipData) => {
    try {
      const analysis = await engineRef.current.analyzeClipAudio(clip);
      await patchClip(clip.id, { gainDb: analysis.recommendedGainDb });
      flashBanner(
        `Normalized "${clip.name}" (${analysis.peakDb} dB → -0.5 dB, Gain ${analysis.recommendedGainDb >= 0 ? '+' : ''}${analysis.recommendedGainDb} dB)`
      );
    } catch (err: any) {
      flashBanner(`Normalize failed: ${err.message}`);
    }
  };

  const handleDenoiseClip = async (clip: StudioClipData) => {
    const curr = projectRef.current;
    if (!curr) return;
    try {
      flashBanner(`Denoising "${clip.name}"...`);
      pushUndo(curr, `Denoise "${clip.name}"`, true);
      const { wavBytes, peaks } = await engineRef.current.renderClipProcessedWav(clip, 'denoise');
      const { filePath } = await window.vibba.studioSaveRecordingWav(
        curr.id,
        `${clip.name}-denoised-${Date.now()}`,
        wavBytes
      );
      await engineRef.current.loadAudioBuffer(filePath);
      const cleanName = clip.name.includes('(Denoised)') ? clip.name : `${clip.name} (Denoised)`;
      await patchClip(clip.id, { filePath, peaks, name: cleanName }, 'silent');
      setBuffersVersion((v) => v + 1);
      hotReschedulePlayback({
        ...curr,
        clips: curr.clips.map((c) => (c.id === clip.id ? { ...c, filePath, peaks, name: cleanName } : c)),
      });
      flashBanner(`Denoised "${clip.name}" cleanly`);
    } catch (err: any) {
      flashBanner(`Denoise failed: ${err.message}`);
    }
  };

  const handleAnalyzeClip = async (clip: StudioClipData) => {
    try {
      const res = await engineRef.current.analyzeClipAudio(clip);
      setAnalysisBanner({
        clipName: clip.name,
        peakDb: res.peakDb,
        rmsDb: res.rmsDb,
        bpm: res.estimatedBpm,
        key: res.estimatedKey,
      });
      flashBanner(
        `${clip.name}: Peak ${res.peakDb}dB · RMS ${res.rmsDb}dB${res.estimatedBpm ? ` · ~${res.estimatedBpm} BPM` : ''}${res.estimatedKey ? ` · ${res.estimatedKey}` : ''}`
      );
    } catch (err: any) {
      flashBanner(`Analyze failed: ${err.message}`);
    }
  };

  const handleGlitchChopClip = async (
    clip: StudioClipData,
    mode: 'repeat-2x' | 'reverse-glitch' | 'stutter-16th'
  ) => {
    const curr = projectRef.current;
    if (!curr) return;
    pushUndo(curr, `Glitch "${clip.name}"`, true);

    const beatSec = 60 / Math.max(40, curr.bpm);
    const clipEnd = clip.startSeconds + clip.durationSeconds;
    const cursorInside =
      playheadSecRef.current > clip.startSeconds + 0.12 && playheadSecRef.current < clipEnd - 0.12;
    const anchorTimelineSec = cursorInside ? playheadSecRef.current : Math.max(clip.startSeconds + 0.05, clipEnd - beatSec * 0.5);
    const unitLen = mode === 'stutter-16th' ? beatSec * 0.25 : beatSec * 0.5;
    const sliceDur = Math.max(0.08, Math.min(unitLen, clip.durationSeconds * 0.6));
    const sampleOffset = Math.max(
      0,
      clip.offsetSeconds + Math.max(0, anchorTimelineSec - clip.startSeconds - sliceDur * 0.5) * (clip.playbackRate || 1)
    );

    const specs: { start: number; dur: number; reversed: boolean }[] =
      mode === 'repeat-2x'
        ? [
            { start: anchorTimelineSec, dur: sliceDur, reversed: false },
            { start: anchorTimelineSec + sliceDur, dur: sliceDur, reversed: false },
          ]
        : mode === 'reverse-glitch'
        ? [
            { start: anchorTimelineSec, dur: sliceDur, reversed: true },
            { start: anchorTimelineSec + sliceDur, dur: sliceDur * 0.5, reversed: false },
            { start: anchorTimelineSec + sliceDur * 1.5, dur: sliceDur * 0.5, reversed: false },
          ]
        : [0, 1, 2, 3].map((idx) => ({
            start: anchorTimelineSec + idx * sliceDur,
            dur: sliceDur,
            reversed: false,
          }));

    let latestTrackClips = curr.clips.filter((c) => c.trackId === clip.trackId);
    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const tag = sp.reversed ? 'RevPull' : mode === 'stutter-16th' ? '1/16' : 'Rpt';
      const { trackClips } = await window.vibba.studioAddClip({
        projectId: curr.id,
        trackId: clip.trackId,
        name: `${clip.name} [${tag} ${i + 1}]`,
        filePath: clip.filePath,
        startSeconds: sp.start,
        offsetSeconds: sampleOffset,
        durationSeconds: sp.dur,
        sourceDurationSeconds: clip.sourceDurationSeconds,
        peaks: clip.peaks,
        color: clip.color,
        overwriteOverlap: true,
      });
      latestTrackClips = trackClips;
      const added = trackClips.find((c) => Math.abs(c.startSeconds - sp.start) < 0.01);
      if (added && (sp.reversed || clip.gainDb !== 0 || clip.pitchSemitones !== 0)) {
        const res = await window.vibba.studioUpdateClip(added.id, {
          reversed: sp.reversed,
          gainDb: clip.gainDb,
          pitchSemitones: clip.pitchSemitones,
          fadeInSeconds: 0.01,
          fadeOutSeconds: 0.01,
        });
        if (res?.trackClips) latestTrackClips = res.trackClips;
      }
    }

    const nextProj = {
      ...curr,
      clips: curr.clips.filter((c) => c.trackId !== clip.trackId).concat(latestTrackClips),
    };
    projectRef.current = nextProj;
    setProject(nextProj);
    hotReschedulePlayback(nextProj);
    flashBanner(
      mode === 'repeat-2x'
        ? `Stamped 2x Glitch Phrase Repeat on "${clip.name}"`
        : mode === 'reverse-glitch'
        ? `Stamped Reverse-Glitch Pull & Repeat on "${clip.name}"`
        : `Stamped 1/16 Glitch Stutter on "${clip.name}"`
    );
  };

  const handleRunLyricsAi = async (mode: 'expand-draft' | 'remix-vault') => {
    if (!project) return;
    setAiExpanding(true);
    try {
      const res = await window.vibba.lyricsAiExpand({
        mode,
        draft: lyricContent,
        title: lyricTitle,
        lane: lyricLane,
        bpm: project.bpm,
        musicalKey: project.musicalKey,
        provider: aiProvider,
        apiKey: aiApiKey,
        endpointUrl: aiEndpointUrl,
      });
      setLyricId(undefined);
      setLyricTitle(res.title);
      setLyricContent(res.content);
      setLyricsTab('teleprompter');
      if (res.aiWarning) {
        flashBanner(`AI fallback: ${res.aiWarning}`);
      } else {
        flashBanner(
          mode === 'remix-vault'
            ? `Remixed Vault (${res.providerUsed || 'local'})`
            : `Expanded Draft (${res.providerUsed || 'local'})`
        );
      }
    } catch (err: any) {
      flashBanner(`AI lyrics failed: ${err.message}`);
    } finally {
      setAiExpanding(false);
    }
  };

  const handleRemixVaultVocals = async () => {
    const curr = projectRef.current;
    if (!curr) return;
    setRemixingVocals(true);
    try {
      const allProjects = await window.vibba.studioListProjects();
      const vocalPool: { clip: StudioClipData; projTitle: string }[] = [];
      for (const pMeta of allProjects.slice(0, 14)) {
        const full = await window.vibba.studioGetProject(pMeta.id);
        if (!full) continue;
        const vTrackIds = new Set(full.tracks.filter((t: any) => t.trackType === 'vocal').map((t: any) => t.id));
        for (const c of full.clips) {
          if (vTrackIds.has(c.trackId) && !c.muted && c.durationSeconds >= 0.35) {
            vocalPool.push({ clip: c, projTitle: full.title });
          }
        }
      }
      if (vocalPool.length === 0) {
        flashBanner('Record at least one vocal clip in Studio first to remix Vault vocals');
        return;
      }

      pushUndo(curr, 'Remix Vault Vocals', true);
      const leadTrack = curr.tracks.find((t) => t.trackType === 'vocal') || curr.tracks[0];
      const adlibTrack = curr.tracks.filter((t) => t.trackType === 'vocal')[1] || leadTrack;
      const spBar = (60 / Math.max(40, curr.bpm)) * (curr.timeSigNum || 4);
      const picked = [...vocalPool].sort(() => Math.random() - 0.5).slice(0, 4);

      const nextClipsByTrack = new Map<string, StudioClipData[]>();
      for (let i = 0; i < picked.length; i++) {
        const { clip: srcClip, projTitle } = picked[i];
        const targetTrack = i % 2 === 0 ? leadTrack : adlibTrack;
        const sliceDur = Math.min(spBar * 1.5, Math.max(0.45, srcClip.durationSeconds * 0.5));
        const startAt = Number((i * spBar * 2 + (i % 2 === 1 ? spBar * 0.5 : 0)).toFixed(2));
        const offsetAt = Math.min(Math.max(0, srcClip.offsetSeconds), Math.max(0, srcClip.sourceDurationSeconds - sliceDur));
        const { clip: placed, trackClips } = await window.vibba.studioAddClip({
          projectId: curr.id,
          trackId: targetTrack.id,
          name: `${srcClip.name} [${projTitle.slice(0, 12)} Remix]`,
          filePath: srcClip.filePath,
          startSeconds: startAt,
          offsetSeconds: offsetAt,
          durationSeconds: sliceDur,
          sourceDurationSeconds: srcClip.sourceDurationSeconds,
          peaks: srcClip.peaks,
          color: targetTrack.color,
          overwriteOverlap: true,
        });
        const pitchMod = i === 1 ? 2 : i === 3 ? -2 : 0;
        if (pitchMod !== 0 || i === 2) {
          const upd = await window.vibba.studioUpdateClip(placed.id, {
            pitchSemitones: pitchMod,
            reversed: i === 2,
            fadeInSeconds: 0.02,
            fadeOutSeconds: 0.04,
          });
          if (upd?.trackClips) nextClipsByTrack.set(targetTrack.id, upd.trackClips);
        } else {
          nextClipsByTrack.set(targetTrack.id, trackClips);
        }
      }

      const untouched = curr.clips.filter((c) => !nextClipsByTrack.has(c.trackId));
      const merged = untouched.concat(Array.from(nextClipsByTrack.values()).flat());
      const nextProj = { ...curr, clips: merged };
      projectRef.current = nextProj;
      setProject(nextProj);
      hotReschedulePlayback(nextProj);
      flashBanner(`Remixed ${picked.length} vocal takes from Vault across your beat`);
    } catch (err: any) {
      flashBanner(`Vault vocal remix failed: ${err.message}`);
    } finally {
      setRemixingVocals(false);
    }
  };

  const focusRenameTrack = (trackId: string) => {
    const tr = projectRef.current?.tracks.find((t) => t.id === trackId);
    setRenamingTrackId(trackId);
    setRenameTrackDraft(tr?.name || '');
    window.setTimeout(() => {
      const inp = trackNameInputRefs.current.get(trackId);
      if (inp) {
        inp.focus();
        inp.select();
      }
    }, 30);
  };

  const handleMoveTrack = async (trackId: string, direction: -1 | 1) => {
    const curr = projectRef.current;
    if (!curr) return;
    const idx = curr.tracks.findIndex((t) => t.id === trackId);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= curr.tracks.length) return;

    pushUndo(curr, `Reorder "${curr.tracks[idx]?.name || 'Track'}"`, true);
    const reordered = [...curr.tracks];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);
    const withPositions = reordered.map((t, i) => ({ ...t, position: i }));
    const nextProj = { ...curr, tracks: withPositions };
    projectRef.current = nextProj;
    setProject(nextProj);
    for (const tr of withPositions) {
      await window.vibba.studioUpdateTrack(tr.id, { position: tr.position });
    }
    flashBanner(`Moved "${moved.name}" ${direction < 0 ? 'up' : 'down'}`);
  };

  const handleDuplicateTrack = async (track: StudioTrackData) => {
    const curr = projectRef.current;
    if (!curr) return;
    pushUndo(curr, `Duplicate Track "${track.name}"`, true);
    const created = await window.vibba.studioAddTrack(curr.id, {
      name: `${track.name} (Copy)`,
      trackType: track.trackType,
      presetName: track.fxPresetName,
      color: track.color,
    });
    const synced = await window.vibba.studioUpdateTrack(created.id, {
      volumeDb: track.volumeDb,
      pan: track.pan,
      reverbSend: track.reverbSend,
      fxPresetName: track.fxPresetName,
      fxBlend: track.fxBlend,
      fxBypass: track.fxBypass,
      fxChain: track.fxChain,
      autopitchEnabled: track.autopitchEnabled,
      autopitchStyle: track.autopitchStyle,
      autopitchAmount: track.autopitchAmount,
      autopitchRetuneMs: track.autopitchRetuneMs,
      autopitchFormant: track.autopitchFormant,
      autopitchHumanize: track.autopitchHumanize,
      sidechainDucking: !!track.sidechainDucking,
      automation: track.automation || [],
      color: track.color,
    });
    const finalTrack: StudioTrackData = { ...created, ...(synced || {}) };

    const srcClips = curr.clips.filter((c) => c.trackId === track.id);
    const addedClips: StudioClipData[] = [];
    for (const c of srcClips) {
      const { clip: cloned } = await window.vibba.studioAddClip({
        projectId: curr.id,
        trackId: finalTrack.id,
        name: c.name,
        filePath: c.filePath,
        startSeconds: c.startSeconds,
        offsetSeconds: c.offsetSeconds,
        durationSeconds: c.durationSeconds,
        sourceDurationSeconds: c.sourceDurationSeconds,
        peaks: c.peaks,
        color: finalTrack.color,
        overwriteOverlap: false,
      });
      addedClips.push(cloned);
    }

    const srcIdx = curr.tracks.findIndex((t) => t.id === track.id);
    const insertAt = srcIdx >= 0 ? srcIdx + 1 : curr.tracks.length;
    const rawTracks = [...curr.tracks];
    rawTracks.splice(insertAt, 0, finalTrack);
    const reindexedTracks = rawTracks.map((t, i) => ({ ...t, position: i }));

    const nextProj: StudioProjectData = {
      ...curr,
      tracks: reindexedTracks,
      clips: [...curr.clips, ...addedClips],
    };
    projectRef.current = nextProj;
    setProject(nextProj);
    setSelectedTrackId(finalTrack.id);
    setSelectedTrackIds([finalTrack.id]);
    hotReschedulePlayback(nextProj);
    flashBanner(`Duplicated "${track.name}"`);

    // Persist exact track positions so the duplicate stays directly below the source track
    for (const tr of reindexedTracks) {
      if (tr.position >= insertAt || tr.id === finalTrack.id) {
        await window.vibba.studioUpdateTrack(tr.id, { position: tr.position });
      }
    }
  };

  const handleDeleteTrack = async (track: StudioTrackData) => {
    const curr = projectRef.current;
    if (!curr || curr.tracks.length <= 1) return;
    pushUndo(curr, `Delete Track "${track.name}"`, true);
    await window.vibba.studioDeleteTrack(track.id);
    const remainingTracks = curr.tracks.filter((t) => t.id !== track.id);
    const nextProj = {
      ...curr,
      tracks: remainingTracks,
      clips: curr.clips.filter((c) => c.trackId !== track.id),
    };
    projectRef.current = nextProj;
    setProject(nextProj);
    if (selectedTrackId === track.id) setSelectedTrackId(remainingTracks[0]?.id || null);
    hotReschedulePlayback(nextProj);
    flashBanner(`Deleted "${track.name}"`);
  };

  const handleExportTrackAudio = async (track: StudioTrackData) => {
    const curr = projectRef.current;
    if (!curr) return;
    const trackClips = curr.clips.filter((c) => c.trackId === track.id && !c.muted);
    if (trackClips.length === 0) {
      flashBanner(`No active audio clips on "${track.name}" to export`);
      return;
    }
    try {
      flashBanner(`Exporting "${track.name}" stem...`);
      const { wavBytes } = await engineRef.current.renderOfflineMixdownWithMetrics(curr, {
        sampleRate: curr.sampleRate === 44100 ? 44100 : 48000,
        bitDepth: 24,
        onlyTrackIds: new Set([track.id]),
      });
      const res = await window.vibba.studioExportClipWav(track.name, wavBytes);
      if (!res.canceled && res.filePath) {
        flashBanner(`Exported track stem: ${res.filePath.split('/').pop()}`);
      }
    } catch (err: any) {
      flashBanner(`Track export failed: ${err.message}`);
    }
  };

  const handleFreezeToggleTrack = async (track: StudioTrackData) => {
    const curr = projectRef.current;
    if (!curr) return;
    const existingFreeze = frozenTracks[track.id];

    if (existingFreeze) {
      setFreezingTrackId(track.id);
      try {
        for (const fc of curr.clips.filter((c) => c.trackId === track.id)) {
          await window.vibba.studioDeleteClip(fc.id);
        }
        const restoredClips: StudioClipData[] = [];
        for (const oc of existingFreeze.origClips) {
          const { clip: restored } = await window.vibba.studioAddClip({
            projectId: curr.id,
            trackId: track.id,
            name: oc.name,
            filePath: oc.filePath,
            startSeconds: oc.startSeconds,
            offsetSeconds: oc.offsetSeconds,
            durationSeconds: oc.durationSeconds,
            sourceDurationSeconds: oc.sourceDurationSeconds,
            peaks: oc.peaks,
            color: track.color,
            overwriteOverlap: false,
          });
          restoredClips.push(restored);
        }
        await patchTrack(track.id, { fxBypass: existingFreeze.origBypass }, 'silent');
        setFrozenTracks((prev) => {
          const copy = { ...prev };
          delete copy[track.id];
          return copy;
        });
        const nextProj = {
          ...projectRef.current!,
          clips: projectRef.current!.clips.filter((c) => c.trackId !== track.id).concat(restoredClips),
        };
        projectRef.current = nextProj;
        setProject(nextProj);
        hotReschedulePlayback(nextProj);
        flashBanner(`Unfroze "${track.name}" — live FX restored`);
      } finally {
        setFreezingTrackId(null);
      }
      return;
    }

    const origClips = curr.clips.filter((c) => c.trackId === track.id && !c.muted);
    if (origClips.length === 0) {
      flashBanner(`No clips on "${track.name}" to freeze`);
      return;
    }

    setFreezingTrackId(track.id);
    flashBanner(`Freezing "${track.name}" (rendering FX & AutoTune)...`);
    try {
      const { wavBytes } = await engineRef.current.renderOfflineMixdownWithMetrics(curr, {
        sampleRate: curr.sampleRate === 44100 ? 44100 : 48000,
        bitDepth: 24,
        onlyTrackIds: new Set([track.id]),
      });
      const { filePath } = await window.vibba.studioSaveRecordingWav(
        curr.id,
        `${track.name}-frozen-${Date.now()}`,
        wavBytes
      );
      const buf = await engineRef.current.loadAudioBuffer(filePath);
      const peaks = extractPeaks(buf, 1000);

      for (const c of curr.clips.filter((cl) => cl.trackId === track.id)) {
        await window.vibba.studioDeleteClip(c.id);
      }
      const { clip: frozenClip } = await window.vibba.studioAddClip({
        projectId: curr.id,
        trackId: track.id,
        name: `${track.name} [Frozen Stem]`,
        filePath,
        startSeconds: 0,
        offsetSeconds: 0,
        durationSeconds: buf.duration,
        sourceDurationSeconds: buf.duration,
        peaks,
        color: track.color,
        overwriteOverlap: true,
      });

      const origBypass = track.fxBypass;
      await patchTrack(track.id, { fxBypass: true }, 'silent');
      setFrozenTracks((prev) => ({
        ...prev,
        [track.id]: { origBypass, origClips },
      }));
      const nextProj = {
        ...projectRef.current!,
        clips: projectRef.current!.clips.filter((c) => c.trackId !== track.id).concat([frozenClip]),
      };
      projectRef.current = nextProj;
      setProject(nextProj);
      setBuffersVersion((v) => v + 1);
      hotReschedulePlayback(nextProj);
      flashBanner(`Froze "${track.name}" (CPU freed)`);
    } catch (err: any) {
      flashBanner(`Freeze failed: ${err.message}`);
    } finally {
      setFreezingTrackId(null);
    }
  };

  const dropAudioOntoTrack = useCallback(
    async (
      source: { filePath: string; title?: string; bpm?: number | null; musicalKey?: string | null },
      targetTrackId?: string,
      startAtSeconds = 0
    ) => {
      const currProj = projectRef.current;
      if (!currProj) return;
      const track =
        currProj.tracks.find((t) => t.id === targetTrackId) ||
        currProj.tracks.find((t) => t.trackType === 'beat') ||
        currProj.tracks[0];
      if (!track) return;
      const clipTitle = source.title || source.filePath.split('/').pop()?.replace(/\.[^.]+$/, '') || 'Audio Clip';
      pushUndo(currProj, `Import "${clipTitle}"`, true);

      try {
        const buffer = await engineRef.current.loadAudioBuffer(source.filePath);
        const peaks = extractPeaks(buffer, 1000);
        const name = clipTitle;
        const { clip: saved, trackClips } = await window.vibba.studioAddClip({
          projectId: currProj.id,
          trackId: track.id,
          name,
          filePath: source.filePath,
          startSeconds: Math.max(0, startAtSeconds),
          offsetSeconds: 0,
          durationSeconds: buffer.duration,
          sourceDurationSeconds: buffer.duration,
          peaks,
          color: track.color,
          overwriteOverlap: true,
        });
        const nextProj = {
          ...currProj,
          clips: currProj.clips.filter((c) => c.trackId !== track.id).concat(trackClips),
        };
        projectRef.current = nextProj;
        setProject(nextProj);
        setSelectedClipId(saved.id);
        setSelectedTrackId(track.id);
        hotReschedulePlayback(nextProj);
        if (source.bpm && currProj.clips.length === 0) {
          await patchProject({ bpm: source.bpm }, 'silent');
        }
        if (source.musicalKey && currProj.clips.length === 0) {
          await patchProject({ musicalKey: source.musicalKey }, 'silent');
        }
        flashBanner(`Loaded "${name}" onto ${track.name}`);
      } catch (err: any) {
        alert(`Could not load audio "${source.filePath}": ${err.message}`);
      }
    },
    [pushUndo]
  );

  const handleAssignKeybind = useCallback((actionId: StudioActionId, combo: StudioKeyCombo | null) => {
    setKeybinds((prev) => {
      const next: StudioKeybindMap = { ...prev };
      if (combo) {
        for (const key of Object.keys(next) as StudioActionId[]) {
          if (key !== actionId && combosEqual(next[key], combo)) {
            next[key] = null;
          }
        }
        next[actionId] = { ...combo };
      } else {
        next[actionId] = null;
      }
      saveKeybindMap(next);
      return next;
    });
  }, []);

  const handleResetAllKeybinds = useCallback(() => {
    const fresh = getDefaultKeybindMap();
    saveKeybindMap(fresh);
    setKeybinds(fresh);
  }, []);

  const handleAddBlankTrack = async () => {
    const curr = projectRef.current;
    if (!curr) return;
    pushUndo(curr, `Add Track "Vocal ${curr.tracks.length + 1}"`, true);
    const tr = await window.vibba.studioAddTrack(curr.id, { name: `Vocal ${curr.tracks.length + 1}` });
    const nextProj = projectRef.current
      ? { ...projectRef.current, tracks: [...projectRef.current.tracks, tr] }
      : null;
    if (nextProj) {
      projectRef.current = nextProj;
      setProject(nextProj);
    }
    setSelectedTrackId(tr.id);
    setSelectedTrackIds([tr.id]);
  };

  const kbHint = (actionId: StudioActionId, fallback = ''): string => {
    const label = formatKeyCombo(keybinds[actionId]);
    return label || fallback;
  };

  keybindExecutorRef.current = (actionId: StudioActionId) => {
    const curr = projectRef.current;
    switch (actionId) {
      case 'transport.playStop':
        void togglePlay();
        break;
      case 'transport.record':
        void startRecording();
        break;
      case 'transport.returnToStart':
        stopAllTransport();
        followSuspendedRef.current = false;
        setFollowSuspended(false);
        syncPlayheadDom(0, { snapIntoView: true });
        setPlayheadSec(0);
        break;
      case 'transport.toggleMetronome':
        if (curr) patchProject({ metronomeEnabled: !curr.metronomeEnabled });
        break;
      case 'transport.tapTempo':
        handleTapTempo();
        break;
      case 'transport.toggleLoop': {
        if (!curr) break;
        const activeClip = curr.clips.find((c) => c.id === selectedClipId) || null;
        if (!curr.loopEnabled && activeClip) {
          const spb = (60 / curr.bpm) * (curr.timeSigNum || 4);
          const clipStartBar = Math.max(1, Number((activeClip.startSeconds / spb + 1).toFixed(2)));
          const clipEndBar = Math.max(
            clipStartBar + 0.25,
            Number(((activeClip.startSeconds + activeClip.durationSeconds) / spb + 1).toFixed(2))
          );
          patchProject({ loopEnabled: true, loopStartBar: clipStartBar, loopEndBar: clipEndBar });
          flashBanner(`Loop set to "${activeClip.name}"`);
        } else {
          patchProject({ loopEnabled: !curr.loopEnabled });
        }
        break;
      }
      case 'transport.loopSelection': {
        if (!curr) break;
        const activeClip = curr.clips.find((c) => c.id === selectedClipId) || null;
        if (activeClip) {
          const spb = (60 / curr.bpm) * (curr.timeSigNum || 4);
          const clipStartBar = Math.max(1, Number((activeClip.startSeconds / spb + 1).toFixed(2)));
          const clipEndBar = Math.max(
            clipStartBar + 0.25,
            Number(((activeClip.startSeconds + activeClip.durationSeconds) / spb + 1).toFixed(2))
          );
          const alreadySame =
            curr.loopEnabled &&
            Math.abs(curr.loopStartBar - clipStartBar) < 0.05 &&
            Math.abs(curr.loopEndBar - clipEndBar) < 0.05;
          if (alreadySame) {
            patchProject({ loopEnabled: false });
          } else {
            patchProject({ loopEnabled: true, loopStartBar: clipStartBar, loopEndBar: clipEndBar });
            flashBanner(`Loop set to "${activeClip.name}"`);
          }
        } else {
          patchProject({ loopEnabled: !curr.loopEnabled });
        }
        break;
      }
      case 'edit.splitClip':
        void handleSplitSelectedClip();
        break;
      case 'edit.toggleSnap':
        if (curr) patchProject({ snapToGrid: !curr.snapToGrid });
        break;
      case 'edit.gridWider':
      case 'edit.gridNarrower': {
        const currMetrics = resolveGridMetrics(
          curr?.bpm || 140,
          curr?.timeSigNum || 4,
          pxPerSecRef.current,
          gridTypeRef.current
        );
        const baseDiv = currMetrics.effectiveDivision.replace('T', '') as any;
        const idx = Math.max(0, STEP_GRID_SEQUENCE.indexOf(baseDiv));
        const nextIdx =
          actionId === 'edit.gridWider'
            ? Math.max(0, idx - 1)
            : Math.min(STEP_GRID_SEQUENCE.length - 1, idx + 1);
        const nextGrid = STEP_GRID_SEQUENCE[nextIdx];
        gridTypeRef.current = nextGrid;
        setGridType(nextGrid);
        flashBanner(`Grid: ${nextGrid}`);
        break;
      }
      case 'edit.undo':
        void handleUndoRef.current();
        break;
      case 'edit.redo':
        void handleRedoRef.current();
        break;
      case 'edit.selectAllClips':
        if (curr && curr.clips.length > 0) {
          setSelectedClipIds(curr.clips.map((c) => c.id));
          setPrimaryClipId(curr.clips[0].id);
          flashBanner(`Selected all ${curr.clips.length} clips`);
        }
        break;
      case 'edit.duplicateClip':
        void handleDuplicateSelectedClip();
        break;
      case 'edit.deleteClip':
        if (selectedClipIds.length > 0) void handleDeleteSelectedClip();
        break;
      case 'edit.copyClip':
        if (selectedClips.length > 0) handleCopyClip(selectedClips);
        break;
      case 'edit.cutClip':
        if (selectedClips.length > 0) void handleCutClip(selectedClips);
        break;
      case 'edit.pasteClip':
        if (clipClipboard.length > 0) void handlePasteClip(selectedTrack?.id, playheadSecRef.current);
        break;
      case 'track.arm':
        if (selectedTrack) void patchTrack(selectedTrack.id, { armed: !selectedTrack.armed });
        break;
      case 'track.mute':
        if (selectedTrack) void patchTrack(selectedTrack.id, { muted: !selectedTrack.muted });
        break;
      case 'track.solo':
        if (selectedTrack) void patchTrack(selectedTrack.id, { solo: !selectedTrack.solo });
        break;
      case 'track.monitor':
        if (selectedTrack) void patchTrack(selectedTrack.id, { monitoring: !selectedTrack.monitoring });
        break;
      case 'track.duplicate':
        if (selectedTrack) void handleDuplicateTrack(selectedTrack);
        break;
      case 'track.delete':
        if (selectedTrack) void handleDeleteTrack(selectedTrack);
        break;
      case 'track.add':
        void handleAddBlankTrack();
        break;
      case 'panel.lyrics':
        setShowLyricsDrawer((v) => !v);
        break;
      case 'panel.packs':
        setShowPacksDrawer((v) => !v);
        break;
      case 'panel.fx':
        setDockCollapsed(false);
        setDockTab('fx');
        break;
      case 'panel.clipEditor':
        setDockCollapsed(false);
        setDockTab('clip');
        break;
      case 'panel.micTuner':
        setDockCollapsed(false);
        setDockTab('input');
        break;
      case 'view.toggleFollowPlayhead':
        if (!followPlayheadRef.current || followSuspendedRef.current) {
          followSuspendedRef.current = false;
          setFollowSuspended(false);
          followPlayheadRef.current = true;
          setFollowPlayhead(true);
          syncPlayheadDom(playheadSecRef.current, { snapIntoView: true });
        } else {
          followPlayheadRef.current = false;
          setFollowPlayhead(false);
        }
        break;
      case 'view.zoomIn': {
        const el = timelineScrollRef.current;
        const oldZoom = pxPerSecRef.current;
        const nextZoom = Math.min(240, Number((oldZoom * 1.25).toFixed(2)));
        if (el) {
          const centerX = el.clientWidth * 0.5;
          const anchorSec = Math.max(0, (el.scrollLeft + centerX) / oldZoom);
          pendingZoomScrollRef.current = Math.max(0, anchorSec * nextZoom - centerX);
        }
        pxPerSecRef.current = nextZoom;
        setPxPerSec(nextZoom);
        break;
      }
      case 'view.zoomOut': {
        const el = timelineScrollRef.current;
        const oldZoom = pxPerSecRef.current;
        const nextZoom = Math.max(6, Number((oldZoom / 1.25).toFixed(2)));
        if (el) {
          const centerX = el.clientWidth * 0.5;
          const anchorSec = Math.max(0, (el.scrollLeft + centerX) / oldZoom);
          pendingZoomScrollRef.current = Math.max(0, anchorSec * nextZoom - centerX);
        }
        pxPerSecRef.current = nextZoom;
        setPxPerSec(nextZoom);
        break;
      }
      case 'view.zoomReset': {
        const el = timelineScrollRef.current;
        const oldZoom = pxPerSecRef.current;
        const nextZoom = 34;
        if (el) {
          const centerX = el.clientWidth * 0.5;
          const anchorSec = Math.max(0, (el.scrollLeft + centerX) / oldZoom);
          pendingZoomScrollRef.current = Math.max(0, anchorSec * nextZoom - centerX);
        }
        pxPerSecRef.current = nextZoom;
        setPxPerSec(nextZoom);
        break;
      }
    }
  };

  // Customizable keyboard shortcuts dispatcher
  useEffect(() => {
    const swallowedReleaseCodes = new Set<string>();

    const onKeyDown = (e: KeyboardEvent) => {
      if (studioScreen !== 'workspace' || isStudioLoading || showKeybindsModal || showNewModal || showDeliveryModal || showSavePresetModal) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const inInput =
        !target ||
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable;
      if (inInput) return;

      if (e.key === 'Escape') {
        setContextMenu(null);
        setRenamingClipId(null);
        setRenamingTrackId(null);
        if (selectedClipIds.length > 0) setSelectedClipId(null);
        if (selectedTrackIds.length > 1 && selectedTrackId) setSelectedTrackIds([selectedTrackId]);
        return;
      }

      const actionId = matchActionFromEvent(keybindsRef.current, e);
      if (!actionId) return;

      // Guard clip clipboard shortcuts if no clips apply or user has highlighted selectable text
      if (actionId === 'edit.copyClip' && (!window.getSelection()?.isCollapsed || selectedClips.length === 0)) {
        return;
      }
      if (actionId === 'edit.cutClip' && selectedClips.length === 0) return;
      if (actionId === 'edit.pasteClip' && clipClipboard.length === 0) return;
      if (actionId === 'edit.deleteClip' && selectedClipIds.length === 0) return;
      if ((actionId === 'track.duplicate' || actionId === 'track.delete') && !selectedTrack) return;

      e.preventDefault();
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        swallowedReleaseCodes.add(e.code);
      }
      keybindExecutorRef.current(actionId);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (swallowedReleaseCodes.has(e.code)) {
        e.preventDefault();
        swallowedReleaseCodes.delete(e.code);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    selectedClipIds,
    selectedClips,
    clipClipboard,
    selectedTrack,
    selectedTrackId,
    selectedTrackIds,
    studioScreen,
    isStudioLoading,
    showKeybindsModal,
    showNewModal,
    showDeliveryModal,
    showSavePresetModal,
  ]);

  // Lock scrollLeft to zoom anchor in the same layout frame as pxPerSec update
  useLayoutEffect(() => {
    lastZoomChangeAtRef.current = performance.now();
    if (pendingZoomScrollRef.current !== null && timelineScrollRef.current) {
      timelineScrollRef.current.scrollLeft = pendingZoomScrollRef.current;
      lastAutoScrollLeftRef.current = timelineScrollRef.current.scrollLeft;
      pendingZoomScrollRef.current = null;
    }
  }, [pxPerSec]);

  // Native macOS trackpad pinch-to-zoom & Ctrl/Cmd/Alt + wheel timeline-only cursor-anchored zoom
  useEffect(() => {
    const paneEl = timelinePaneRef.current;
    const scrollEl = timelineScrollRef.current;
    if (!paneEl || !scrollEl || studioScreen !== 'workspace' || isStudioLoading) return;

    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey || e.altKey)) return;
      e.preventDefault();
      e.stopPropagation();

      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta === 0) return;

      const scrollRect = scrollEl.getBoundingClientRect();
      const inScrollViewport = e.clientX >= scrollRect.left && e.clientX <= scrollRect.right;
      const anchorXInViewport = inScrollViewport ? e.clientX - scrollRect.left : scrollEl.clientWidth * 0.5;
      const oldZoom = pxPerSecRef.current;
      const anchorSec = Math.max(0, (scrollEl.scrollLeft + anchorXInViewport) / oldZoom);

      const factor = Math.exp(-delta * (e.ctrlKey ? 0.012 : 0.005));
      const nextZoom = Math.max(6, Math.min(240, Number((oldZoom * factor).toFixed(2))));
      if (Math.abs(nextZoom - oldZoom) < 0.01) return;

      pendingZoomScrollRef.current = Math.max(0, anchorSec * nextZoom - anchorXInViewport);
      pxPerSecRef.current = nextZoom;
      setPxPerSec(nextZoom);
    };

    paneEl.addEventListener('wheel', onWheel, { passive: false });
    return () => paneEl.removeEventListener('wheel', onWheel);
  }, [studioScreen, project?.id, isStudioLoading]);

  // Global clip + loop cycle + automation point + marquee + group drag handler
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const tDrag = trackDragRef.current;
      const currP = projectRef.current;
      if (tDrag && currP && trackHeadersColRef.current) {
        const dy = e.clientY - tDrag.startY;
        if (!tDrag.moved && Math.abs(dy) > 5) {
          tDrag.moved = true;
          setDraggingTrackId(tDrag.trackId);
          document.body.classList.add('is-dragging');
          window.getSelection()?.removeAllRanges();
        }
        if (tDrag.moved) {
          const colEl = trackHeadersColRef.current;
          const colRect = colEl.getBoundingClientRect();
          if (e.clientY < colRect.top + 38) {
            colEl.scrollTop = Math.max(0, colEl.scrollTop - 8);
          } else if (e.clientY > colRect.bottom - 24) {
            colEl.scrollTop += 8;
          }

          const rows = Array.from(colEl.querySelectorAll<HTMLElement>('[data-track-header-id]'));
          let insertIdx = currP.tracks.length;
          for (let i = 0; i < rows.length; i++) {
            const box = rows[i].getBoundingClientRect();
            if (e.clientY < box.top + box.height * 0.5) {
              insertIdx = i;
              break;
            }
          }
          trackDropLineRef.current = { insertIdx };
          setTrackDropLine({ insertIdx });
        }
        return;
      }

      const tMarquee = timelineMarqueeRef.current;
      if (tMarquee && currP && timelineInnerRef.current) {
        const innerRect = timelineInnerRef.current.getBoundingClientRect();
        const currX = Math.max(0, e.clientX - innerRect.left);
        const currY = Math.max(26, e.clientY - innerRect.top);
        if (!tMarquee.moved && Math.hypot(currX - tMarquee.startX, currY - tMarquee.startY) > 4) {
          tMarquee.moved = true;
          document.body.classList.add('is-dragging');
          window.getSelection()?.removeAllRanges();
        }
        if (!tMarquee.moved) return;

        const left = Math.min(tMarquee.startX, currX);
        const top = Math.min(tMarquee.startY, currY);
        const width = Math.abs(currX - tMarquee.startX);
        const height = Math.abs(currY - tMarquee.startY);
        setTimelineMarqueeBox({ left, top, width, height });

        // Compute Y intervals for each track below the 26px sticky ruler
        let accY = 26;
        const trackBoxes = new Map<string, { top: number; bottom: number }>();
        for (const tr of currP.tracks) {
          const h = collapsedTrackIds.has(tr.id) ? 36 : automationTrackIds.has(tr.id) ? 146 : 90;
          trackBoxes.set(tr.id, { top: accY + 4, bottom: accY + h - 4 });
          accY += h;
        }

        const hitIds: string[] = [];
        for (const cl of currP.clips) {
          const tb = trackBoxes.get(cl.trackId);
          if (!tb) continue;
          const clLeft = cl.startSeconds * pxPerSec;
          const clRight = clLeft + Math.max(14, cl.durationSeconds * pxPerSec);
          if (clLeft < left + width && clRight > left && tb.top < top + height && tb.bottom > top) {
            hitIds.push(cl.id);
          }
        }
        const mergedIds = tMarquee.additive
          ? Array.from(new Set([...tMarquee.baseClipIds, ...hitIds]))
          : hitIds;
        setSelectedClipIds(mergedIds);
        setPrimaryClipId(mergedIds[0] || null);
        return;
      }

      const aSt = autoPointDragRef.current;
      const proj = projectRef.current;
      if (aSt && proj) {
        const track = proj.tracks.find((t) => t.id === aSt.trackId);
        if (!track) return;
        const xPx = Math.max(0, e.clientX - aSt.laneRect.left);
        const rawSec = xPx / pxPerSec;
        const gMetrics = resolveGridMetrics(proj.bpm, proj.timeSigNum, pxPerSec, gridTypeRef.current);
        const timeSec = Number(snapSecondsToGrid(rawSec, gMetrics, proj.snapToGrid).toFixed(3));
        const yPx = e.clientY - aSt.laneRect.top;
        const val = laneYToValue(aSt.param, yPx, aSt.laneHeight);
        const currPts = [...(track.automation || [])];
        if (aSt.pointIndex >= 0 && aSt.pointIndex < currPts.length) {
          currPts[aSt.pointIndex] = makeAutomationPoint(aSt.param, timeSec, val);
          const nextProj: StudioProjectData = {
            ...proj,
            tracks: proj.tracks.map((t) => (t.id === track.id ? { ...t, automation: currPts } : t)),
          };
          projectRef.current = nextProj;
          setProject(nextProj);
          setAutoHoverReadout({
            trackId: track.id,
            text: `${timeSec.toFixed(1)}s · ${AUTO_PARAM_META[aSt.param].formatValue(val)}`,
          });
        }
        return;
      }

      const lSt = loopDragRef.current;
      if (lSt && proj) {
        const gMetrics = resolveGridMetrics(proj.bpm, proj.timeSigNum, pxPerSec, gridTypeRef.current);
        const secPerBar = (60 / proj.bpm) * (proj.timeSigNum || 4);
        const dxBars = ((e.clientX - lSt.startX) / pxPerSec) / secPerBar;
        const barStep = gMetrics.barsPerStep;
        const snapBars = (b: number) => (proj.snapToGrid ? Math.round(b / barStep) * barStep : Number(b.toFixed(2)));
        const minLen = Math.min(0.25, barStep);

        let nextStart = lSt.origStartBar;
        let nextEnd = lSt.origEndBar;

        if (lSt.mode === 'loop-move') {
          const span = Math.max(minLen, lSt.origEndBar - lSt.origStartBar);
          nextStart = Math.max(1, snapBars(lSt.origStartBar + dxBars));
          nextEnd = nextStart + span;
        } else if (lSt.mode === 'loop-start') {
          nextStart = Math.max(1, Math.min(lSt.origEndBar - minLen, snapBars(lSt.origStartBar + dxBars)));
        } else if (lSt.mode === 'loop-end') {
          nextEnd = Math.max(lSt.origStartBar + minLen, snapBars(lSt.origEndBar + dxBars));
        }

        const nextProj = { ...proj, loopStartBar: nextStart, loopEndBar: nextEnd };
        projectRef.current = nextProj;
        setProject(nextProj);
        return;
      }

      const st = dragStateRef.current;
      if (!st || !proj) return;

      const dxSec = (e.clientX - st.startX) / pxPerSec;
      const dragGrid = resolveGridMetrics(proj.bpm, proj.timeSigNum, pxPerSec, gridTypeRef.current);
      const snap = (sec: number) => snapSecondsToGrid(sec, dragGrid, proj.snapToGrid);

      if (st.mode === 'move') {
        const snappedLeadStart = Math.max(0, snap(st.origStart + dxSec));
        const deltaSec = snappedLeadStart - st.origStart;
        const dy = e.clientY - st.startY;
        const origIdx = proj.tracks.findIndex((t) => t.id === st.origTrackId);
        let nextIdx = origIdx;
        if (Math.abs(dy) > 20 && origIdx >= 0) {
          let acc = 0;
          if (dy > 0) {
            for (let i = origIdx; i < proj.tracks.length - 1; i++) {
              const tId = proj.tracks[i].id;
              const h = collapsedTrackIds.has(tId) ? 36 : automationTrackIds.has(tId) ? 146 : 90;
              acc += h * 0.65;
              if (dy >= acc) nextIdx = i + 1;
            }
          } else {
            for (let i = origIdx; i > 0; i--) {
              const tId = proj.tracks[i - 1].id;
              const h = collapsedTrackIds.has(tId) ? 36 : automationTrackIds.has(tId) ? 146 : 90;
              acc += h * 0.65;
              if (-dy >= acc) nextIdx = i - 1;
            }
          }
        }
        const deltaTrackIdx = origIdx >= 0 ? nextIdx - origIdx : 0;

        if (st.multiOrigins && st.multiOrigins.length > 1) {
          const originMap = new Map(st.multiOrigins.map((o) => [o.id, o]));
          const nextProj = {
            ...proj,
            clips: proj.clips.map((c) => {
              const orig = originMap.get(c.id);
              if (!orig) return c;
              const srcTrackIdx = proj.tracks.findIndex((t) => t.id === orig.trackId);
              const dstIdx =
                srcTrackIdx >= 0
                  ? Math.max(0, Math.min(proj.tracks.length - 1, srcTrackIdx + deltaTrackIdx))
                  : srcTrackIdx;
              const dstTrackId = dstIdx >= 0 ? proj.tracks[dstIdx]?.id || orig.trackId : orig.trackId;
              return {
                ...c,
                startSeconds: Math.max(0, orig.startSeconds + deltaSec),
                trackId: dstTrackId,
              };
            }),
          };
          projectRef.current = nextProj;
          setProject(nextProj);
        } else {
          const targetTrackId = proj.tracks[nextIdx]?.id || st.origTrackId;
          const nextProj = {
            ...proj,
            clips: proj.clips.map((c) =>
              c.id === st.clip.id ? { ...c, startSeconds: snappedLeadStart, trackId: targetTrackId } : c
            ),
          };
          projectRef.current = nextProj;
          setProject(nextProj);
        }
      } else if (st.mode === 'trim-left') {
        const maxShift = st.origDuration - 0.15;
        const rawShift = Math.min(maxShift, Math.max(-st.origOffset, dxSec));
        const nextStart = Math.max(0, snap(st.origStart + rawShift));
        const actualShift = nextStart - st.origStart;
        const nextOffset = Math.max(0, st.origOffset + actualShift * st.clip.playbackRate);
        const nextDuration = Math.max(0.15, st.origDuration - actualShift);

        const nextProj = {
          ...proj,
          clips: proj.clips.map((c) =>
            c.id === st.clip.id
              ? { ...c, startSeconds: nextStart, offsetSeconds: nextOffset, durationSeconds: nextDuration }
              : c
          ),
        };
        projectRef.current = nextProj;
        setProject(nextProj);
      } else if (st.mode === 'trim-right') {
        const maxDur = Math.max(0.2, (st.clip.sourceDurationSeconds - st.origOffset) / st.clip.playbackRate);
        const rawEnd = st.origStart + st.origDuration + dxSec;
        const snappedEnd = proj.snapToGrid ? snap(rawEnd) : rawEnd;
        const nextDur = Math.min(maxDur, Math.max(0.15, snappedEnd - st.origStart));
        const nextProj = {
          ...proj,
          clips: proj.clips.map((c) => (c.id === st.clip.id ? { ...c, durationSeconds: nextDur } : c)),
        };
        projectRef.current = nextProj;
        setProject(nextProj);
      } else if (st.mode === 'fade-in') {
        const nextFade = Math.max(0, Math.min(st.origDuration * 0.5, st.origFadeIn + dxSec));
        const nextProj = {
          ...proj,
          clips: proj.clips.map((c) => (c.id === st.clip.id ? { ...c, fadeInSeconds: Number(nextFade.toFixed(2)) } : c)),
        };
        projectRef.current = nextProj;
        setProject(nextProj);
      } else if (st.mode === 'fade-out') {
        const nextFade = Math.max(0, Math.min(st.origDuration * 0.5, st.origFadeOut - dxSec));
        const nextProj = {
          ...proj,
          clips: proj.clips.map((c) => (c.id === st.clip.id ? { ...c, fadeOutSeconds: Number(nextFade.toFixed(2)) } : c)),
        };
        projectRef.current = nextProj;
        setProject(nextProj);
      }
    };

    const onUp = async () => {
      document.body.classList.remove('is-dragging');

      const tDrag = trackDragRef.current;
      if (tDrag) {
        trackDragRef.current = null;
        const dropInfo = trackDropLineRef.current;
        trackDropLineRef.current = null;
        setDraggingTrackId(null);
        setTrackDropLine(null);

        const currP = projectRef.current;
        if (tDrag.moved && dropInfo && currP) {
          const origIdx = tDrag.origIdx;
          const rawTarget = dropInfo.insertIdx > origIdx ? dropInfo.insertIdx - 1 : dropInfo.insertIdx;
          const targetIdx = Math.max(0, Math.min(currP.tracks.length - 1, rawTarget));
          if (origIdx >= 0 && targetIdx !== origIdx) {
            pushUndo(currP, `Reorder "${currP.tracks[origIdx]?.name || 'Track'}"`, true);
            const reordered = [...currP.tracks];
            const [movedTrack] = reordered.splice(origIdx, 1);
            reordered.splice(targetIdx, 0, movedTrack);
            const withPositions = reordered.map((t, i) => ({ ...t, position: i }));
            const nextProj = { ...currP, tracks: withPositions };
            projectRef.current = nextProj;
            setProject(nextProj);
            setSelectedTrackId(movedTrack.id);
            setSelectedTrackIds([movedTrack.id]);
            for (const tr of withPositions) {
              await window.vibba.studioUpdateTrack(tr.id, { position: tr.position });
            }
            flashBanner(`Moved "${movedTrack.name}"`);
          }
        }
        return;
      }

      const tMarquee = timelineMarqueeRef.current;
      if (tMarquee) {
        timelineMarqueeRef.current = null;
        setTimelineMarqueeBox(null);
        if (!tMarquee.moved && !tMarquee.additive) {
          setSelectedClipId(null);
          setSelectedTrackId(tMarquee.clickedTrackId);
          setSelectedTrackIds([tMarquee.clickedTrackId]);
        }
        return;
      }

      const aSt = autoPointDragRef.current;
      const proj = projectRef.current;
      if (aSt && proj) {
        autoPointDragRef.current = null;
        setAutoHoverReadout(null);
        const track = proj.tracks.find((t) => t.id === aSt.trackId);
        if (track) {
          const sorted = [...(track.automation || [])].sort((a, b) => a.timeSec - b.timeSec);
          if (projectFingerprint(proj) !== projectFingerprint(aSt.preDragSnapshot)) {
            pushUndo(aSt.preDragSnapshot, `Automation on "${track.name}"`, true);
          }
          await patchTrack(track.id, { automation: sorted }, 'silent');
          hotReschedulePlayback({
            ...proj,
            tracks: proj.tracks.map((t) => (t.id === track.id ? { ...t, automation: sorted } : t)),
          });
        }
        return;
      }

      const lSt = loopDragRef.current;
      if (lSt && proj) {
        loopDragRef.current = null;
        if (lSt.origStartBar !== proj.loopStartBar || lSt.origEndBar !== proj.loopEndBar) {
          pushUndo(lSt.preDragSnapshot, 'Adjust Loop Region', true);
        }
        await window.vibba.studioUpdateProject(proj.id, {
          loopStartBar: proj.loopStartBar,
          loopEndBar: proj.loopEndBar,
        });
        return;
      }

      const st = dragStateRef.current;
      if (!st || !proj) return;
      dragStateRef.current = null;

      if (st.mode === 'move' && st.multiOrigins && st.multiOrigins.length > 1) {
        const anyMoved = st.multiOrigins.some((o) => {
          const fc = proj.clips.find((c) => c.id === o.id);
          return fc && (fc.trackId !== o.trackId || Math.abs(fc.startSeconds - o.startSeconds) > 0.001);
        });
        if (!anyMoved) {
          if (st.narrowToClipIdOnNoDrag) {
            setSelectedClipId(st.narrowToClipIdOnNoDrag);
          }
          return;
        }
        pushUndo(st.preDragSnapshot, `Move ${st.multiOrigins.length} clips`, true);
        for (const o of st.multiOrigins) {
          const fc = proj.clips.find((c) => c.id === o.id);
          if (!fc) continue;
          const dstTrack = proj.tracks.find((t) => t.id === fc.trackId);
          const syncedColor = resolveTrackColor(dstTrack?.color, dstTrack?.trackType);
          await window.vibba.studioUpdateClip(fc.id, {
            trackId: fc.trackId,
            startSeconds: fc.startSeconds,
            color: syncedColor,
            resolveOverlap: true,
          });
        }
        const refreshed = await window.vibba.studioGetProject(proj.id);
        if (refreshed) {
          projectRef.current = refreshed;
          setProject(refreshed);
          hotReschedulePlayback(refreshed);
        } else {
          hotReschedulePlayback(proj);
        }
        return;
      }

      const finalClip = proj.clips.find((c) => c.id === st.clip.id);
      if (finalClip) {
        const changed =
          finalClip.trackId !== st.origTrackId ||
          Math.abs(finalClip.startSeconds - st.origStart) > 0.001 ||
          Math.abs(finalClip.offsetSeconds - st.origOffset) > 0.001 ||
          Math.abs(finalClip.durationSeconds - st.origDuration) > 0.001 ||
          Math.abs(finalClip.fadeInSeconds - st.origFadeIn) > 0.001 ||
          Math.abs(finalClip.fadeOutSeconds - st.origFadeOut) > 0.001;
        if (changed) {
          const actionVerb =
            st.mode === 'move'
              ? 'Move'
              : st.mode === 'trim-left' || st.mode === 'trim-right'
              ? 'Trim'
              : 'Fade';
          pushUndo(st.preDragSnapshot, `${actionVerb} "${st.clip.name}"`, true);
        }
        const dstTrack = proj.tracks.find((t) => t.id === finalClip.trackId);
        const syncedColor = resolveTrackColor(dstTrack?.color, dstTrack?.trackType);
        const updated = await window.vibba.studioUpdateClip(finalClip.id, {
          trackId: finalClip.trackId,
          startSeconds: finalClip.startSeconds,
          offsetSeconds: finalClip.offsetSeconds,
          durationSeconds: finalClip.durationSeconds,
          fadeInSeconds: finalClip.fadeInSeconds,
          fadeOutSeconds: finalClip.fadeOutSeconds,
          color: syncedColor,
          resolveOverlap: changed,
        });
        if (updated?.trackClips && projectRef.current) {
          const nextProj = {
            ...projectRef.current,
            clips: projectRef.current.clips
              .filter((c) => c.trackId !== finalClip.trackId)
              .concat(updated.trackClips),
          };
          projectRef.current = nextProj;
          setProject(nextProj);
          if (changed) hotReschedulePlayback(nextProj);
        } else if (changed) {
          hotReschedulePlayback(proj);
        }
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [pxPerSec, automationTrackIds, collapsedTrackIds]);

  const resolveAutomationSection = (
    track: StudioTrackData,
    scopeOverride?: 'auto' | 'loop' | 'clip' | 'bars4' | 'full',
    explicitRange?: { startSec: number; endSec: number; label: string }
  ): { startSec: number; endSec: number; label: string } => {
    if (explicitRange) return explicitRange;
    const proj = projectRef.current;
    if (!proj) return { startSec: 0, endSec: 8, label: '0s – 8s' };
    const spBar = (60 / proj.bpm) * (proj.timeSigNum || 4);
    const scope = scopeOverride || autoPresetScope;
    const selClip = selectedClipId
      ? proj.clips.find((c) => c.id === selectedClipId && c.trackId === track.id) ||
        proj.clips.find((c) => c.id === selectedClipId)
      : null;
    const trackMaxEnd = proj.clips
      .filter((c) => c.trackId === track.id)
      .reduce((m, c) => Math.max(m, c.startSeconds + c.durationSeconds), 0);
    const projectMaxEnd = Math.max(
      spBar * 8,
      trackMaxEnd,
      proj.clips.reduce((m, c) => Math.max(m, c.startSeconds + c.durationSeconds), 0)
    );

    if (scope === 'loop' || (scope === 'auto' && proj.loopEnabled)) {
      const s = Math.max(0, (proj.loopStartBar - 1) * spBar);
      const e = Math.max(s + spBar * 0.5, (proj.loopEndBar - 1) * spBar);
      return { startSec: s, endSec: e, label: `Loop Bars ${proj.loopStartBar}–${proj.loopEndBar}` };
    }
    if (scope === 'clip' || (scope === 'auto' && selClip)) {
      if (selClip) {
        return {
          startSec: selClip.startSeconds,
          endSec: selClip.startSeconds + selClip.durationSeconds,
          label: `Clip "${selClip.name}"`,
        };
      }
    }
    if (scope === 'full') {
      return { startSec: 0, endSec: projectMaxEnd, label: `Full Track (${projectMaxEnd.toFixed(1)}s)` };
    }
    const barStart = Math.floor(playheadSecRef.current / spBar);
    const s = Math.max(0, barStart * spBar);
    const e = s + spBar * 4;
    return { startSec: s, endSec: e, label: `Bars ${barStart + 1}–${barStart + 5}` };
  };

  const applyAutomationPreset = async (
    track: StudioTrackData,
    preset: AutomationPresetDef,
    explicitRange?: { startSec: number; endSec: number; label: string }
  ) => {
    const proj = projectRef.current;
    if (!proj) return;
    const range = resolveAutomationSection(track, undefined, explicitRange);
    const sectionPts = preset.buildPoints(range.startSec, range.endSec, track, proj.bpm);
    const nextAutomation = mergeSectionAutomation(track.automation, sectionPts, range.startSec, range.endSec);

    setAutomationTrackIds((prev) => new Set(prev).add(track.id));
    setAutomationParamByTrack((prev) => ({ ...prev, [track.id]: preset.primaryParam }));
    setAutoPresetMenu(null);
    await patchTrack(track.id, { automation: nextAutomation });
    flashBanner(`Applied "${preset.name}" to ${track.name} (${range.label})`);
  };

  const handleApplyPresetToTrack = async (track: StudioTrackData, presetName: string) => {
    const preset = presets.find((p) => p.name === presetName);
    const chain = preset
      ? preset.fxChain.map((m) => ({
          ...m,
          id: `${m.type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          params: { ...m.params },
        }))
      : [];
    await patchTrack(track.id, { fxPresetName: presetName, fxChain: chain });
    flashBanner(`Loaded "${presetName}" on ${track.name}`);
  };

  const handleBounceMixdown = async () => {
    if (!project) return;
    setIsBouncing(true);
    try {
      const wavBytes = await engineRef.current.renderOfflineMixdown(project);
      const res = await window.vibba.studioBounceMixdown({
        projectId: project.id,
        title: project.title,
        format: bounceFormat,
        wavBytes,
        sampleRate: project.sampleRate === 44100 ? 44100 : 48000,
        bitDepth: project.bitDepth === 16 ? 16 : 24,
        metadata: {
          title: project.title,
          artist: project.artist || 'BIGTROUPER',
          album: project.album || '',
          genre: project.genre || 'Hip-Hop / Rap',
          producer: project.producer || '',
          isrc: project.isrc || '',
          copyright: project.copyright || '',
          bpm: project.bpm,
          musicalKey: project.musicalKey,
          coverArtPath: project.coverArt || null,
        },
        addToLibrary: true,
      });
      onLibraryChanged?.();
      flashBanner(`Bounced ${bounceFormat.toUpperCase()} to Library: ${res.filePath.split('/').pop()}`);
    } catch (err: any) {
      alert(`Mixdown failed: ${err.message}`);
    } finally {
      setIsBouncing(false);
    }
  };

  const toggleRefAB = async () => {
    if (!project) return;
    const refSong = songs.find((s) => s.id === project.referenceSongId);
    if (!refSong) {
      flashBanner('Select a Reference Track from your library first');
      return;
    }
    if (refABActive) {
      setRefABActive(false);
      if (isPlaying) {
        await engineRef.current.startPlayback(project, playheadSecRef.current);
      } else {
        engineRef.current.stopPlayback();
      }
      flashBanner('Switched back to Studio Mix');
    } else {
      setRefABActive(true);
      setIsPlaying(true);
      await engineRef.current.playReferenceAB(refSong.filePath, playheadSecRef.current, -3);
      flashBanner(`A/B Reference: ${refSong.title}`);
    }
  };

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 2500);
    recent.push(now);
    tapTimesRef.current = recent;
    if (recent.length >= 2) {
      const intervals: number[] = [];
      for (let i = 1; i < recent.length; i++) intervals.push(recent[i] - recent[i - 1]);
      const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      const computedBpm = Math.max(50, Math.min(220, Math.round(60000 / avg)));
      patchProject({ bpm: computedBpm }, true);
    }
  };

  const computeDropSeconds = (clientX: number): number => {
    const scroller = timelineScrollRef.current;
    if (!scroller || !project) return playheadSecRef.current;
    const rect = scroller.getBoundingClientRect();
    const xInside = clientX - rect.left + scroller.scrollLeft;
    const rawSec = Math.max(0, xInside / pxPerSec);
    if (!project.snapToGrid) return Number(rawSec.toFixed(2));
    const gMetrics = resolveGridMetrics(project.bpm, project.timeSigNum, pxPerSec, gridTypeRef.current);
    return Number(snapSecondsToGrid(rawSec, gMetrics, true).toFixed(3));
  };

  const handleLaneDrop = async (e: React.DragEvent, targetTrackId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const dropSec = computeDropSeconds(e.clientX);
    setDropIndicator(null);

    const vibbaData = e.dataTransfer.getData('application/x-vibba-song');
    if (vibbaData) {
      try {
        const songObj = JSON.parse(vibbaData);
        if (songObj?.filePath) {
          await dropAudioOntoTrack(songObj, targetTrackId, dropSec);
          return;
        }
      } catch {
        // continue
      }
    }

    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) {
      const supported = ['mp3', 'wav', 'm4a', 'flac', 'ogg', 'aac', 'opus'];
      let cursor = dropSec;
      for (const f of files) {
        const fp = window.vibba.getPathForFile(f);
        if (!fp) continue;
        const ext = fp.toLowerCase().split('.').pop() || '';
        if (!supported.includes(ext)) continue;
        await dropAudioOntoTrack({ filePath: fp, title: f.name.replace(/\.[^.]+$/, '') }, targetTrackId, cursor);
        cursor += 4;
      }
    }
  };

  const filteredPackSongs = useMemo(() => {
    if (!packSearch.trim()) return packSongs;
    const q = packSearch.toLowerCase();
    return packSongs.filter(
      (s) => s.title?.toLowerCase().includes(q) || (s.artist || '').toLowerCase().includes(q)
    );
  }, [packSongs, packSearch]);

  const formatDurationShort = (sec?: number) => {
    if (!sec) return '--:--';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleAnalyzeSessionBeat = async () => {
    if (!project) return;
    const beatTrackIds = new Set(project.tracks.filter((t) => t.trackType === 'beat').map((t) => t.id));
    const beatClip = project.clips.find((c) => beatTrackIds.has(c.trackId)) || project.clips[0];
    const matchedSong = beatClip ? songs.find((s) => s.filePath === beatClip.filePath) : null;

    if (matchedSong) {
      setLoadingSuggestions(true);
      try {
        const res = await window.vibba.suggestLyricsForBeat(matchedSong.id);
        setBeatSuggestions(res.recommendations || []);
      } finally {
        setLoadingSuggestions(false);
      }
      return;
    }

    setLoadingSuggestions(true);
    try {
      const lanes = ['dark-carti', 'mantra-greats', 'save-me-melodic'];
      const gens = await Promise.all(
        lanes.map(async (l) => {
          const g = await window.vibba.generateLyrics({
            lane: l,
            structure: 'hook-verse',
            bpm: project.bpm,
            musicalKey: project.musicalKey,
          });
          return { ...g, reason: `Matched ${project.bpm} BPM · ${project.musicalKey}` };
        })
      );
      setBeatSuggestions(gens);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  if (isStudioLoading) {
    return <StudioSnakeLoader />;
  }

  if (studioScreen === 'sessions' || !project) {
    return (
      <>
        <StudioSessionsPage
          sessions={projects}
          previewSessionId={previewSessionId}
          previewLoadingId={previewLoadingId}
          onTogglePreviewSession={handleTogglePreviewSession}
          onOpenSession={async (id) => {
            setIsStudioLoading(true);
            await loadProjectById(id);
            setIsStudioLoading(false);
          }}
          onCreateSession={() => setShowNewModal(true)}
          onRenameSession={async (id, nextTitle) => {
            await window.vibba.studioUpdateProject(id, { title: nextTitle });
            setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, title: nextTitle } : p)));
            if (project?.id === id) setProject({ ...project, title: nextTitle });
          }}
          onDeleteSession={async (id) => {
            await window.vibba.studioDeleteProject(id);
            setProjects((prev) => prev.filter((p) => p.id !== id));
            if (project?.id === id) setProject(null);
          }}
        />
        {showNewModal && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000 }} onClick={() => setShowNewModal(false)}>
            <div className="vibba-squircle" style={{ background: '#111111', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px', boxShadow: '0 24px 64px rgba(0,0,0,0.84)', padding: '24px', width: '440px', maxWidth: '92vw', display: 'flex', flexDirection: 'column', gap: '12px' }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700' }}>New Studio Session</h3>
              <input type="text" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Session title..." style={{ padding: '11px 13px', background: '#080808', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '11px', color: '#fff', fontSize: '13px' }} />
              <div style={{ display: 'flex', gap: '4px', background: '#080808', borderRadius: '12px', padding: '4px' }}>
                {[{ id: 'bigtrouper-stack', label: 'BIGTROUPER Stack (6 Tracks)' }, { id: 'blank', label: '2-Track Basic (Beat + Lead)' }].map((tpl) => (
                  <button
                    key={tpl.id}
                    onClick={() => setNewTemplate(tpl.id as any)}
                    style={{
                      flex: 1,
                      padding: '9px',
                      background: newTemplate === tpl.id ? 'rgba(36,207,95,0.18)' : 'transparent',
                      border: 'none',
                      borderRadius: '9px',
                      color: newTemplate === tpl.id ? '#24CF5F' : '#a1a1aa',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer',
                    }}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
              <select
                value={newBeatSongId}
                onChange={(e) => {
                  setNewBeatSongId(e.target.value);
                  const s = songs.find((x) => x.id === e.target.value);
                  if (s) {
                    setNewTitle(`${s.title} — Session`);
                    if (s.bpm) setNewBpm(s.bpm);
                    if (s.musicalKey) setNewKey(s.musicalKey);
                  }
                }}
                style={{ padding: '11px 13px', background: '#080808', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '11px', color: '#fff', fontSize: '13px' }}
              >
                <option value="">Start without Beat (drag or drop later)</option>
                {songs.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <input type="number" value={newBpm} onChange={(e) => setNewBpm(Number(e.target.value) || 140)} placeholder="BPM" style={{ padding: '11px 13px', background: '#080808', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '11px', color: '#fff', fontSize: '13px' }} />
                <select value={newKey} onChange={(e) => setNewKey(e.target.value)} style={{ padding: '11px 13px', background: '#080808', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '11px', color: '#fff', fontSize: '13px' }}>
                  {MUSICAL_KEYS.map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                <button onClick={() => setShowNewModal(false)} style={{ padding: '10px 18px', background: '#1b1b1b', border: 'none', borderRadius: '11px', color: '#fff', fontWeight: '600', cursor: 'pointer' }}>Cancel</button>
                <button
                  onClick={async () => {
                    setIsStudioLoading(true);
                    const created = await window.vibba.studioCreateProject({
                      title: newTitle,
                      bpm: newBpm,
                      musicalKey: newKey,
                      template: newTemplate,
                      beatSongId: newBeatSongId || null,
                    });
                    setProjects(await window.vibba.studioListProjects());
                    setShowNewModal(false);
                    if (created) await loadProjectById(created.id);
                    setIsStudioLoading(false);
                  }}
                  style={{ padding: '10px 18px', background: '#24CF5F', border: 'none', borderRadius: '11px', color: '#000', fontWeight: '700', cursor: 'pointer' }}
                >
                  Create Session
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  const maxClipEnd = project.clips.reduce((m, c) => Math.max(m, c.startSeconds + c.durationSeconds), 60);
  const timelineTotalSec = Math.max(120, maxClipEnd + 30, timelineExtendSec);
  timelineTotalSecRef.current = timelineTotalSec;
  const totalBars = Math.ceil(timelineTotalSec / secondsPerBar);
  const timelineWidthPx = timelineTotalSec * pxPerSec;
  const gridMetrics = resolveGridMetrics(project.bpm, project.timeSigNum, pxPerSec, gridType);
  const barWidthPx = gridMetrics.barWidthPx;
  const laneGridBg = buildLaneGridBackground(gridMetrics);
  const rulerTickBg = buildRulerTickBackground(gridMetrics);
  const barLabelStride = barWidthPx < 22 ? 4 : barWidthPx < 36 ? 2 : 1;

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      background: 'transparent',
      color: '#fff',
      overflow: 'hidden',
      gap: '8px',
    }}>
      {/* Count-In Overlay */}
      {countInBeat !== null && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.65)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          pointerEvents: 'none',
        }}>
          <div style={{
            width: '112px',
            height: '112px',
            borderRadius: '50%',
            background: '#ef4444',
            color: '#fff',
            fontSize: '46px',
            fontWeight: '800',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            {countInBeat}
          </div>
        </div>
      )}

      {/* TOP STUDIO TRANSPORT BAR BENTO CARD */}
      <div className="vibba-squircle" style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        padding: '8px 10px',
        background: '#0f0f0f',
        border: '1px solid rgba(255,255,255,0.055)',
        borderRadius: '18px',
      }}>
        {/* Left: Sessions List + Quick-Switch Dropdown + Editable Title + New + Undo/Redo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#070707', borderRadius: '13px', padding: '3px' }}>
            <button
              onClick={() => {
                stopAllTransport();
                window.vibba.studioListProjects().then(setProjects).catch(() => {});
                setStudioScreen('sessions');
              }}
              style={{
                height: '30px',
                padding: '0 11px',
                background: '#1b1b1b',
                border: 'none',
                borderRadius: '10px',
                color: '#e4e4e7',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
              }}
              title="All Studio Sessions"
            >
              ‹ Sessions
            </button>

            <select
              value={project.id}
              onChange={async (e) => {
                setIsStudioLoading(true);
                await loadProjectById(e.target.value);
                setIsStudioLoading(false);
              }}
              style={{
                height: '30px',
                padding: '0 8px',
                background: '#1b1b1b',
                border: 'none',
                borderRadius: '10px',
                color: '#d4d4d8',
                fontSize: '12px',
                maxWidth: '134px',
                outline: 'none',
              }}
              title="Quick Switch Session"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>

            <input
              value={project.title}
              onChange={(e) => {
                const nextTitle = e.target.value;
                patchProject({ title: nextTitle }, true);
                setProjects((prev) => prev.map((p) => (p.id === project.id ? { ...p, title: nextTitle } : p)));
              }}
              style={{
                height: '30px',
                padding: '0 10px',
                background: '#131313',
                border: '1px solid rgba(255,255,255,0.06)',
                borderRadius: '10px',
                color: '#fff',
                fontSize: '12px',
                fontWeight: '700',
                width: '136px',
                outline: 'none',
              }}
              title="Edit Session Name"
            />

            <button
              onClick={() => setShowNewModal(true)}
              style={{
                height: '30px',
                padding: '0 12px',
                background: '#1b1b1b',
                border: 'none',
                borderRadius: '10px',
                color: '#fff',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <PlusIcon size={12} color="#fff" />
              New
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '3px', background: '#070707', borderRadius: '12px', padding: '3px' }}>
            <button
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              style={{
                height: '30px',
                padding: '0 9px',
                background: '#1b1b1b',
                border: 'none',
                borderRadius: '9.5px',
                cursor: undoStack.length ? 'pointer' : 'default',
                display: 'flex',
                alignItems: 'center',
              }}
              title={
                undoStack.length > 0
                  ? `Undo: ${undoStack[undoStack.length - 1].label} (${undoStack.length} steps)${kbHint('edit.undo') ? ` — ${kbHint('edit.undo')}` : ''}`
                  : kbHint('edit.undo') ? `Undo (${kbHint('edit.undo')})` : 'Undo'
              }
            >
              <UndoIcon size={14} color={undoStack.length ? '#fff' : '#444'} />
            </button>
            <button
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              style={{
                height: '30px',
                padding: '0 9px',
                background: '#1b1b1b',
                border: 'none',
                borderRadius: '9.5px',
                cursor: redoStack.length ? 'pointer' : 'default',
                display: 'flex',
                alignItems: 'center',
              }}
              title={
                redoStack.length > 0
                  ? `Redo: ${redoStack[redoStack.length - 1].label}${kbHint('edit.redo') ? ` — ${kbHint('edit.redo')}` : ''}`
                  : kbHint('edit.redo') ? `Redo (${kbHint('edit.redo')})` : 'Redo'
              }
            >
              <RedoIcon size={14} color={redoStack.length ? '#fff' : '#444'} />
            </button>
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => {
                  const next = !showHistoryPopover;
                  setShowHistoryPopover(next);
                  if (next && project) void refreshHistorySnapshots(project.id);
                }}
                style={{
                  height: '30px',
                  padding: '0 10px',
                  background: showHistoryPopover ? '#262626' : '#1b1b1b',
                  border: 'none',
                  borderRadius: '9.5px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  color: showHistoryPopover ? '#24CF5F' : '#d4d4d8',
                  fontSize: '11px',
                  fontWeight: '600',
                }}
                title={`Version History & Snapshots (${historySnapshots.length})`}
              >
              <ClockIcon size={13} color={showHistoryPopover ? '#24CF5F' : '#d4d4d8'} />
              {historySnapshots.length > 0 && (
                <span style={{ fontSize: '10px', fontVariantNumeric: 'tabular-nums' }}>
                  {historySnapshots.length}
                </span>
              )}
            </button>

            {showHistoryPopover && (
              <>
                <div
                  style={{ position: 'fixed', inset: 0, zIndex: 11999 }}
                  onClick={() => setShowHistoryPopover(false)}
                />
                <div
                  className="vibba-squircle"
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    left: 0,
                    width: '350px',
                    maxHeight: '460px',
                    background: '#111111',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '14px',
                    boxShadow: '0 18px 44px rgba(0,0,0,0.82)',
                    zIndex: 12000,
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                  }}
                >
                  <div style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <div style={{ fontSize: '12px', fontWeight: '700', color: '#fff' }}>Session History</div>
                      <div style={{ fontSize: '10px', color: '#71717a' }}>
                        {undoStack.length} deep undo steps · {historySnapshots.length} saved states
                      </div>
                    </div>
                    <button
                      onClick={() => setShowHistoryPopover(false)}
                      style={{ background: 'none', border: 'none', color: '#71717a', cursor: 'pointer', fontSize: '14px' }}
                    >
                      ×
                    </button>
                  </div>

                  <div style={{ padding: '8px 10px', borderBottom: '1px solid rgba(255,255,255,0.07)', display: 'flex', gap: '6px' }}>
                    <input
                      type="text"
                      value={snapshotLabelInput}
                      onChange={(e) => setSnapshotLabelInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleSaveManualSnapshot();
                      }}
                      placeholder="Checkpoint name (e.g. Before vocal cut)..."
                      style={{
                        flex: 1,
                        padding: '7px 10px',
                        background: '#080808',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '9px',
                        color: '#fff',
                        fontSize: '11px',
                        outline: 'none',
                      }}
                    />
                    <button
                      onClick={() => void handleSaveManualSnapshot()}
                      disabled={isSavingSnapshot}
                      style={{
                        padding: '7px 11px',
                        background: '#24CF5F',
                        border: 'none',
                        borderRadius: '9px',
                        color: '#000',
                        fontSize: '11px',
                        fontWeight: '700',
                        cursor: isSavingSnapshot ? 'default' : 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {isSavingSnapshot ? 'Saving...' : 'Save Version'}
                    </button>
                  </div>

                  <div style={{ overflowY: 'auto', padding: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {historySnapshots.length === 0 ? (
                      <div style={{ padding: '18px 12px', textAlign: 'center', fontSize: '11px', color: '#71717a' }}>
                        No snapshots recorded yet. Every edit automatically saves a restorable snapshot.
                      </div>
                    ) : (
                      historySnapshots.map((snap, idx) => {
                        const isManual = snap.kind === 'manual';
                        const isCurrentHead = idx === 0 && !isManual;
                        return (
                          <div
                            key={snap.id}
                            style={{
                              padding: '8px 9px',
                              borderRadius: '10px',
                              background: isManual ? 'rgba(36, 207, 95, 0.08)' : '#181818',
                              border: isManual ? '1px solid rgba(36, 207, 95, 0.3)' : '1px solid rgba(255,255,255,0.06)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                            }}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '2px' }}>
                                <span
                                  style={{
                                    fontSize: '9px',
                                    fontWeight: '700',
                                    padding: '1px 6px',
                                    borderRadius: '6px',
                                    background: isManual ? '#24CF5F' : isCurrentHead ? '#38bdf8' : '#272727',
                                    color: isManual || isCurrentHead ? '#000' : '#a1a1aa',
                                    textTransform: 'uppercase',
                                  }}
                                >
                                  {isManual ? 'Version' : isCurrentHead ? 'Latest' : 'Auto'}
                                </span>
                                <span
                                  style={{
                                    fontSize: '11.5px',
                                    fontWeight: '600',
                                    color: '#f4f4f5',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                  }}
                                  title={snap.label}
                                >
                                  {snap.label}
                                </span>
                              </div>
                              <div style={{ fontSize: '10px', color: '#71717a' }}>
                                {formatHistoryTime(snap.createdAt)} · {snap.trackCount} tracks · {snap.clipCount} clips
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                              <button
                                onClick={() => void handleRestoreHistorySnapshot(snap)}
                                style={{
                                  padding: '5px 9px',
                                  background: '#222222',
                                  border: '1px solid rgba(255,255,255,0.1)',
                                  borderRadius: '8px',
                                  color: '#fff',
                                  fontSize: '10.5px',
                                  fontWeight: '600',
                                  cursor: 'pointer',
                                }}
                                title="Restore session to this snapshot (undoable with Cmd+Z)"
                              >
                                Restore
                              </button>
                              <button
                                onClick={() => void handleDeleteHistorySnapshot(snap.id)}
                                style={{
                                  padding: '4px 6px',
                                  background: 'transparent',
                                  border: 'none',
                                  color: '#71717a',
                                  fontSize: '12px',
                                  cursor: 'pointer',
                                }}
                                title="Remove snapshot"
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
          </div>
        </div>

        {/* Center: Transport Capsule */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap', background: '#070707', borderRadius: '13px', padding: '3px 5px' }}>
          <button
            onClick={() => {
              stopAllTransport();
              followSuspendedRef.current = false;
              setFollowSuspended(false);
              syncPlayheadDom(0, { snapIntoView: true });
              setPlayheadSec(0);
            }}
            style={{ height: '30px', padding: '0 10px', background: '#1b1b1b', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '11px', cursor: 'pointer' }}
            title={kbHint('transport.returnToStart') ? `Return to Start (${kbHint('transport.returnToStart')})` : 'Return to Start'}
          >
            ⏮
          </button>

          <button
            onClick={togglePlay}
            title={
              kbHint('transport.playStop')
                ? `${isPlaying ? 'Stop' : 'Play'} (${kbHint('transport.playStop')})`
                : isPlaying
                ? 'Stop'
                : 'Play'
            }
            style={{
              width: '36px',
              height: '30px',
              background: isPlaying ? '#262626' : '#1b1b1b',
              border: 'none',
              borderRadius: '10px',
              color: isPlaying ? '#24CF5F' : '#fff',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isPlaying ? (
              <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#24CF5F', display: 'block' }} />
            ) : (
              <PlayIcon size={13} color="#fff" />
            )}
          </button>

          <button
            onClick={startRecording}
            title={
              kbHint('transport.record')
                ? `${isRecording ? 'Stop Recording' : 'Record'} (${kbHint('transport.record')})`
                : isRecording
                ? 'Stop Recording'
                : 'Record'
            }
            style={{
              width: '36px',
              height: '30px',
              background: isRecording ? '#ef4444' : 'rgba(239,68,68,0.16)',
              border: 'none',
              borderRadius: '10px',
              color: '#fff',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isRecording ? (
              <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#fff', display: 'block' }} />
            ) : (
              <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ef4444', display: 'block' }} />
            )}
          </button>

          <div
            ref={timeDisplayRef}
            className="vibba-squircle"
            style={{
              height: '30px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 11px',
              background: '#151515',
              border: 'none',
              borderRadius: '10px',
              fontSize: '12px',
              fontWeight: '700',
              fontVariantNumeric: 'tabular-nums',
              color: '#24CF5F',
              minWidth: '128px',
              textAlign: 'center',
            }}
          >
            {formatTimeDisplay(playheadSec, project.bpm, project.timeSigNum)}
          </div>

          <div className="vibba-squircle" style={{ height: '30px', display: 'flex', alignItems: 'center', background: '#1b1b1b', border: 'none', borderRadius: '10px', padding: '0 6px', gap: '4px' }}>
            <input
              type="number"
              value={project.bpm}
              min={50}
              max={240}
              onChange={(e) => patchProject({ bpm: Math.max(50, Math.min(240, Number(e.target.value) || 120)) }, true)}
              style={{ width: '38px', background: 'transparent', border: 'none', color: '#fff', fontSize: '12px', fontWeight: '700', textAlign: 'center', outline: 'none' }}
            />
            <span style={{ fontSize: '10px', color: '#71717a' }}>BPM</span>
            <button
              onClick={handleTapTempo}
              style={{ padding: '3px 7px', background: '#292929', border: 'none', borderRadius: '7px', color: '#e4e4e7', fontSize: '10px', fontWeight: '700', cursor: 'pointer' }}
            >
              TAP
            </button>
          </div>

          <select
            value={project.musicalKey}
            onChange={(e) => patchProject({ musicalKey: e.target.value })}
            style={{ height: '30px', padding: '0 8px', background: '#1b1b1b', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '12px', fontWeight: '600' }}
          >
            {MUSICAL_KEYS.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>

          <button
            onClick={() => patchProject({ metronomeEnabled: !project.metronomeEnabled })}
            title={kbHint('transport.toggleMetronome') ? `Metronome (${kbHint('transport.toggleMetronome')})` : 'Metronome'}
            style={{
              height: '30px',
              padding: '0 11px',
              background: project.metronomeEnabled ? '#262626' : '#1b1b1b',
              border: 'none',
              borderRadius: '10px',
              color: project.metronomeEnabled ? '#24CF5F' : '#d4d4d8',
              fontSize: '12px',
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            Metro
          </button>

          <select
            value={project.countInBars}
            onChange={(e) => patchProject({ countInBars: Number(e.target.value) })}
            style={{ height: '30px', padding: '0 7px', background: '#1b1b1b', border: 'none', borderRadius: '10px', color: '#d4d4d8', fontSize: '11px', fontWeight: '600' }}
          >
            <option value={0}>Count: Off</option>
            <option value={1}>Count: 1 Bar</option>
            <option value={2}>Count: 2 Bars</option>
          </select>

          <button
            onClick={() => patchProject({ loopEnabled: !project.loopEnabled })}
            title={kbHint('transport.toggleLoop') ? `Toggle Loop (${kbHint('transport.toggleLoop')})` : 'Toggle Loop'}
            style={{
              height: '30px',
              padding: '0 11px',
              background: project.loopEnabled ? '#eab308' : '#1b1b1b',
              border: 'none',
              borderRadius: '10px',
              color: project.loopEnabled ? '#000' : '#d4d4d8',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            Loop
          </button>
        </div>

        {/* Right: Mastering, Master Fader, Bounce, Packs Toggle, Right Lyrics Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap', background: '#070707', borderRadius: '13px', padding: '3px 5px' }}>
          <select
            value={project.masteringPreset}
            onChange={(e) => patchProject({ masteringPreset: e.target.value })}
            style={{ height: '30px', padding: '0 8px', background: '#1b1b1b', border: 'none', borderRadius: '10px', color: '#d4d4d8', fontSize: '12px', fontWeight: '600' }}
          >
            {MASTERING_PRESETS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>

          <div className="vibba-squircle" style={{ height: '30px', display: 'flex', alignItems: 'center', gap: '5px', background: '#1b1b1b', padding: '0 8px', borderRadius: '10px', border: 'none' }}>
            <div style={{ width: '4px', height: '16px', background: '#0a0a0a', borderRadius: '2px', overflow: 'hidden', display: 'flex', alignItems: 'flex-end' }}>
              <div ref={masterMeterFillRef} style={{ width: '100%', height: '0%', backgroundColor: '#24CF5F' }} />
            </div>
            <input
              type="range"
              className="vibba-slider-accent"
              min={-24}
              max={6}
              step={0.5}
              value={project.masterVolumeDb}
              onChange={(e) => patchProject({ masterVolumeDb: Number(e.target.value) }, true)}
              style={{ width: '54px' }}
            />
            <button
              onClick={() => {
                const nextMono = !masterMono;
                setMasterMono(nextMono);
                engineRef.current.setLiveMasterMono(nextMono);
                flashBanner(nextMono ? 'Master Sum: MONO' : 'Master Sum: STEREO');
              }}
              title="Toggle Mono Compatibility Audition"
              style={{
                padding: '3px 6px',
                borderRadius: '6.5px',
                background: masterMono ? '#eab308' : '#292929',
                border: 'none',
                color: masterMono ? '#000' : '#a1a1aa',
                fontSize: '9px',
                fontWeight: '800',
                cursor: 'pointer',
              }}
            >
              MONO
            </button>
          </div>

          <div className="vibba-squircle" style={{ height: '30px', display: 'flex', alignItems: 'center', gap: '4px', background: '#1b1b1b', border: 'none', borderRadius: '10px', padding: '0 5px' }}>
            <select
              value={project.referenceSongId || ''}
              onChange={(e) => patchProject({ referenceSongId: e.target.value || null }, true)}
              style={{ maxWidth: '104px', backgroundColor: 'transparent', border: 'none', color: '#a1a1aa', fontSize: '11px', outline: 'none' }}
              title="Reference Track for A/B comparison"
            >
              <option value="">Ref Track</option>
              {songs.slice(0, 60).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
            <button
              onClick={toggleRefAB}
              style={{
                padding: '3px 7px',
                borderRadius: '6.5px',
                background: refABActive ? '#eab308' : '#292929',
                border: 'none',
                color: refABActive ? '#000' : '#d4d4d8',
                fontSize: '10px',
                fontWeight: '700',
                cursor: 'pointer',
              }}
              title="Toggle Studio Mix vs Reference Track"
            >
              {refABActive ? 'REF ON' : 'A/B'}
            </button>
          </div>

          <select
            value={bounceFormat}
            onChange={(e) => setBounceFormat(e.target.value as 'mp3' | 'wav' | 'flac')}
            style={{ height: '30px', padding: '0 7px', background: '#1b1b1b', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '11px', fontWeight: '600' }}
          >
            <option value="mp3">MP3</option>
            <option value="wav">WAV</option>
            <option value="flac">FLAC</option>
          </select>

          <button
            onClick={handleBounceMixdown}
            disabled={isBouncing}
            style={{
              height: '30px',
              padding: '0 13px',
              background: '#1b1b1b',
              border: 'none',
              borderRadius: '10px',
              color: '#fff',
              fontSize: '12px',
              fontWeight: '700',
              cursor: isBouncing ? 'wait' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <DownloadIcon size={12} color="#fff" />
            {isBouncing ? 'Bouncing...' : 'Bounce'}
          </button>

          <button
            onClick={() => setShowDeliveryModal(true)}
            style={{
              height: '30px',
              padding: '0 12px',
              background: '#1b1b1b',
              border: 'none',
              borderRadius: '10px',
              color: '#24CF5F',
              fontSize: '11.5px',
              fontWeight: '700',
              cursor: 'pointer',
            }}
            title="Commercial Metadata, Loudness & Release Pack"
          >
            Release
          </button>

          <button
            onClick={() => setShowPacksDrawer((v) => !v)}
            style={{
              height: '30px',
              padding: '0 11px',
              background: showPacksDrawer ? '#262626' : '#1b1b1b',
              border: 'none',
              borderRadius: '10px',
              color: showPacksDrawer ? '#24CF5F' : '#d4d4d8',
              fontSize: '12px',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
            }}
            title={kbHint('panel.packs') ? `Toggle Beat Packs Sidebar (${kbHint('panel.packs')})` : 'Toggle Beat Packs Sidebar'}
          >
            <MusicNoteIcon size={13} color={showPacksDrawer ? '#24CF5F' : '#d4d4d8'} />
            Packs
          </button>

          <button
            onClick={() => setShowLyricsDrawer((v) => !v)}
            style={{
              height: '30px',
              padding: '0 11px',
              background: showLyricsDrawer ? '#262626' : '#1b1b1b',
              border: 'none',
              borderRadius: '10px',
              color: showLyricsDrawer ? '#24CF5F' : '#d4d4d8',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
            }}
            title={kbHint('panel.lyrics') ? `Toggle Right-Side Lyrics Drawer (${kbHint('panel.lyrics')})` : 'Toggle Right-Side Lyrics Drawer'}
          >
            <SidebarRightIcon size={13} color={showLyricsDrawer ? '#24CF5F' : '#d4d4d8'} />
            Lyrics
          </button>

          <button
            onClick={() => setShowKeybindsModal(true)}
            style={{
              height: '30px',
              padding: '0 10px',
              background: showKeybindsModal ? '#262626' : '#1b1b1b',
              border: 'none',
              borderRadius: '10px',
              color: showKeybindsModal ? '#24CF5F' : '#d4d4d8',
              fontSize: '12px',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
            }}
            title="Assign custom keyboard shortcuts to Record, Play, Edit & Track functions"
          >
            <KeyboardIcon size={14} color={showKeybindsModal ? '#24CF5F' : '#d4d4d8'} />
            Keys
          </button>
        </div>
      </div>

      {/* BODY */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden', gap: '8px' }}>
        {/* CLOSEABLE LEFT DRAWER: CREATED PLAYLISTS / BEAT PACKS ONLY */}
        {showPacksDrawer && (
          <div className="vibba-squircle" style={{
            width: '236px',
            flexShrink: 0,
            background: '#0f0f0f',
            border: '1px solid rgba(255,255,255,0.055)',
            borderRadius: '18px',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            overflow: 'hidden',
          }}>
            <div style={{ padding: '10px 12px', borderBottom: '1px solid #1f1f1f', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', fontWeight: '700', letterSpacing: '0.06em', color: '#aaa' }}>
                  BEAT PACKS
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    onClick={async () => {
                      const paths = await window.vibba.studioImportAudioDialog();
                      for (const fp of paths) {
                        await dropAudioOntoTrack({ filePath: fp }, selectedTrack?.id, playheadSecRef.current);
                      }
                    }}
                    style={{ padding: '4px 8px', background: '#181818', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '7px', color: '#ccc', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}
                  >
                    + File
                  </button>
                  <button
                    onClick={() => setShowPacksDrawer(false)}
                    style={{ background: 'none', border: 'none', color: '#777', fontSize: '15px', cursor: 'pointer', lineHeight: 1 }}
                    title="Close Packs"
                  >
                    ×
                  </button>
                </div>
              </div>

              <select
                value={selectedPackId}
                onChange={(e) => setSelectedPackId(e.target.value)}
                style={{
                  width: '100%',
                  padding: '7px 9px',
                  background: '#131313',
                  border: '1px solid rgba(255,255,255,0.09)',
                  borderRadius: '9px',
                  color: '#fff',
                  fontSize: '12px',
                  fontWeight: '600',
                }}
              >
                {orderedPacks.length === 0 ? (
                  <option value="">No packs/playlists yet</option>
                ) : (
                  orderedPacks.map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.kind === 'beats' ? `[Beat Pack] ${pl.name}` : pl.name} ({pl.songCount || 0})
                    </option>
                  ))
                )}
              </select>

              <input
                type="text"
                value={packSearch}
                onChange={(e) => setPackSearch(e.target.value)}
                placeholder="Filter pack..."
                style={{
                  width: '100%',
                  padding: '7px 10px',
                  background: '#080808',
                  border: '1px solid rgba(255,255,255,0.09)',
                  borderRadius: '9px',
                  color: '#fff',
                  fontSize: '11px',
                  outline: 'none',
                }}
              />
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {orderedPacks.length === 0 ? (
                <div style={{ color: '#666', fontSize: '11px', textAlign: 'center', padding: '24px 10px', lineHeight: 1.5 }}>
                  Create a Beat Pack in <strong>Playlists</strong> to load your beats here, or drop audio files directly onto any track.
                </div>
              ) : filteredPackSongs.length === 0 ? (
                <div style={{ color: '#666', fontSize: '11px', textAlign: 'center', padding: '24px 10px' }}>
                  This pack is empty. Add beats in Playlists or drag files from Finder.
                </div>
              ) : (
                filteredPackSongs.map((song) => {
                  const isPrev = previewingPath === song.filePath;
                  return (
                    <div
                      key={song.id}
                      className="vibba-squircle"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          'application/x-vibba-song',
                          JSON.stringify({
                            id: song.id,
                            title: song.title,
                            filePath: song.filePath,
                            bpm: song.bpm,
                            musicalKey: song.musicalKey,
                          })
                        );
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      style={{
                        padding: '8px 9px',
                        background: '#111111',
                        border: '1px solid rgba(255,255,255,0.07)',
                        borderRadius: '11px',
                        cursor: 'grab',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                      title="Drag onto any track lane or click +"
                    >
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          const next = await engineRef.current.togglePreviewFile(song.filePath);
                          setPreviewingPath(next);
                        }}
                        style={{
                          width: '26px',
                          height: '26px',
                          borderRadius: '8px',
                          background: isPrev ? '#24CF5F' : '#1a1a1a',
                          border: isPrev ? 'none' : '1px solid rgba(255,255,255,0.09)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          cursor: 'pointer',
                        }}
                      >
                        {isPrev ? <PauseIcon size={10} color="#000" /> : <PlayIcon size={10} color="#fff" />}
                      </button>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '12px', fontWeight: '600', color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {song.title}
                        </div>
                        <div style={{ fontSize: '10px', color: '#777' }}>{formatDurationShort(song.duration)}</div>
                      </div>
                      <button
                        onClick={() => dropAudioOntoTrack(song, project.tracks[0]?.id, 0)}
                        style={{
                          width: '26px',
                          height: '26px',
                          background: '#1a1a1a',
                          border: '1px solid rgba(255,255,255,0.09)',
                          borderRadius: '8px',
                          color: '#24CF5F',
                          fontSize: '13px',
                          fontWeight: '700',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                        title="Add to Track 1 at 0:00"
                      >
                        +
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* CENTER WORKSPACE: FLOATING TIMELINE CARD + RESIZABLE BOTTOM BENTO DOCK */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', gap: '0px' }}>
          {/* TIMELINE BENTO CARD */}
          <div className="vibba-squircle" style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            background: '#0c0c0c',
            border: '1px solid rgba(255,255,255,0.055)',
            borderRadius: '18px',
          }}>
          {/* Editing Bar */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '7px 12px',
            background: '#131313',
            borderBottom: '1px solid rgba(255,255,255,0.05)',
            gap: '8px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
              <button
                onClick={() => patchProject({ snapToGrid: !project.snapToGrid })}
                style={{
                  height: '29px',
                  padding: '0 11px',
                  background: project.snapToGrid ? 'rgba(36,207,95,0.16)' : '#1b1b1b',
                  border: 'none',
                  borderRadius: '10px',
                  color: project.snapToGrid ? '#24CF5F' : '#888',
                  fontSize: '11px',
                  fontWeight: '700',
                  cursor: 'pointer',
                }}
              >
                Snap{kbHint('edit.toggleSnap') ? ` (${kbHint('edit.toggleSnap')})` : ''}: {project.snapToGrid ? 'ON' : 'OFF'}
              </button>

              <select
                aria-label="Timeline Grid Size"
                value={gridType}
                onChange={(e) => {
                  const next = e.target.value as StudioGridType;
                  gridTypeRef.current = next;
                  setGridType(next);
                  const nextMetrics = resolveGridMetrics(project.bpm, project.timeSigNum, pxPerSec, next);
                  flashBanner(`Grid: ${nextMetrics.label}`);
                }}
                title={`Timeline Grid (${gridMetrics.label}) · ${kbHint('edit.gridWider', '[')} / ${kbHint('edit.gridNarrower', ']')} to step size`}
                style={{
                  height: '29px',
                  padding: '0 8px',
                  background: '#1b1b1b',
                  border: '1px solid rgba(255,255,255,0.06)',
                  borderRadius: '10px',
                  color: gridMetrics.isTriplet ? '#38bdf8' : project.snapToGrid ? '#e4e4e7' : '#888',
                  fontSize: '11px',
                  fontWeight: '600',
                }}
              >
                <optgroup label="Industry Default">
                  <option value="adaptive">Grid: Auto ({gridMetrics.effectiveDivision})</option>
                </optgroup>
                <optgroup label="Straight">
                  {STUDIO_GRID_OPTIONS.filter((o) => o.group === 'Straight').map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      Grid: {opt.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Triplet">
                  {STUDIO_GRID_OPTIONS.filter((o) => o.group === 'Triplet').map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      Grid: {opt.label}
                    </option>
                  ))}
                </optgroup>
              </select>

              <button
                onClick={handleSplitSelectedClip}
                disabled={!selectedClip}
                style={{
                  height: '29px',
                  padding: '0 11px',
                  background: '#1b1b1b',
                  border: 'none',
                  borderRadius: '10px',
                  color: selectedClip ? '#fff' : '#555',
                  fontSize: '11px',
                  fontWeight: '600',
                  cursor: selectedClip ? 'pointer' : 'default',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <ScissorsIcon size={12} color={selectedClip ? '#fff' : '#555'} />
                Split{kbHint('edit.splitClip') ? ` (${kbHint('edit.splitClip')})` : ''}
              </button>

              <button
                onClick={() => handleDuplicateSelectedClip()}
                disabled={selectedClipIds.length === 0}
                style={{ height: '29px', padding: '0 11px', background: '#1b1b1b', border: 'none', borderRadius: '10px', color: selectedClipIds.length > 0 ? '#fff' : '#555', fontSize: '11px', fontWeight: '600', cursor: selectedClipIds.length > 0 ? 'pointer' : 'default' }}
              >
                {selectedClipIds.length > 1 ? `Duplicate (${selectedClipIds.length})` : 'Duplicate'}
              </button>

              <button
                onClick={() => handleDeleteSelectedClip()}
                disabled={selectedClipIds.length === 0}
                style={{ height: '29px', padding: '0 11px', background: selectedClipIds.length > 0 ? 'rgba(248,113,113,0.16)' : '#1b1b1b', border: 'none', borderRadius: '10px', color: selectedClipIds.length > 0 ? '#f87171' : '#555', fontSize: '11px', fontWeight: '600', cursor: selectedClipIds.length > 0 ? 'pointer' : 'default' }}
              >
                {selectedClipIds.length > 1 ? `Delete (${selectedClipIds.length})` : 'Delete'}
              </button>

              {(selectedClipIds.length > 1 || selectedTrackIds.length > 1) && (
                <span style={{ fontSize: '10.5px', fontWeight: '700', color: '#24CF5F', background: 'rgba(36,207,95,0.14)', border: 'none', padding: '4px 10px', borderRadius: '8px' }}>
                  {selectedClipIds.length > 1 ? `${selectedClipIds.length} clips` : ''}
                  {selectedClipIds.length > 1 && selectedTrackIds.length > 1 ? ' · ' : ''}
                  {selectedTrackIds.length > 1 ? `${selectedTrackIds.length} tracks` : ''}
                </span>
              )}

              <button
                onClick={async () => {
                  const paths = await window.vibba.studioImportAudioDialog();
                  for (const fp of paths) {
                    await dropAudioOntoTrack({ filePath: fp }, selectedTrack?.id, playheadSecRef.current);
                  }
                }}
                style={{ height: '29px', padding: '0 11px', background: '#1b1b1b', border: 'none', borderRadius: '10px', color: '#e4e4e7', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}
              >
                + Import Audio
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {analysisBanner && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#1b1b1b', border: 'none', padding: '4px 10px', borderRadius: '10px', fontSize: '11px', color: '#ccc' }}>
                  <span>
                    {analysisBanner.peakDb}dB peak · {analysisBanner.rmsDb}dB RMS
                    {analysisBanner.bpm ? ` · ${analysisBanner.bpm} BPM` : ''}
                    {analysisBanner.key ? ` · ${analysisBanner.key}` : ''}
                  </span>
                  {analysisBanner.bpm && (
                    <button
                      onClick={() => patchProject({ bpm: analysisBanner.bpm! })}
                      style={{ background: '#24CF5F', color: '#000', border: 'none', borderRadius: '7px', padding: '2px 7px', fontSize: '10px', fontWeight: '700', cursor: 'pointer' }}
                    >
                      Set BPM
                    </button>
                  )}
                  {analysisBanner.key && (
                    <button
                      onClick={() => patchProject({ musicalKey: analysisBanner.key! })}
                      style={{ background: 'rgba(36,207,95,0.16)', color: '#24CF5F', border: 'none', borderRadius: '7px', padding: '2px 7px', fontSize: '10px', fontWeight: '700', cursor: 'pointer' }}
                    >
                      Set Key
                    </button>
                  )}
                  <button
                    onClick={() => setAnalysisBanner(null)}
                    style={{ background: 'none', border: 'none', color: '#666', cursor: 'pointer', fontSize: '12px', padding: '0 2px' }}
                  >
                    ×
                  </button>
                </div>
              )}
              {statusBanner && <span style={{ color: '#24CF5F', fontWeight: '600', fontSize: '11px' }}>{statusBanner}</span>}
              <button
                onClick={() => {
                  if (!followPlayhead || followSuspended) {
                    followSuspendedRef.current = false;
                    setFollowSuspended(false);
                    followPlayheadRef.current = true;
                    setFollowPlayhead(true);
                    syncPlayheadDom(playheadSecRef.current, { snapIntoView: true });
                  } else {
                    followPlayheadRef.current = false;
                    setFollowPlayhead(false);
                  }
                }}
                title={
                  followSuspended
                    ? `Manual scroll paused auto-follow — click to snap back to playhead (${kbHint('view.toggleFollowPlayhead', 'F')})`
                    : `Auto-move timeline while playing (${kbHint('view.toggleFollowPlayhead', 'F')})`
                }
                style={{
                  height: '29px',
                  padding: '0 10px',
                  background:
                    followPlayhead && !followSuspended
                      ? 'rgba(36,207,95,0.16)'
                      : followSuspended
                      ? 'rgba(234,179,8,0.18)'
                      : '#1b1b1b',
                  border: 'none',
                  borderRadius: '10px',
                  color:
                    followPlayhead && !followSuspended
                      ? '#24CF5F'
                      : followSuspended
                      ? '#eab308'
                      : '#888',
                  fontSize: '11px',
                  fontWeight: '700',
                  cursor: 'pointer',
                }}
              >
                {followSuspended ? 'Recenter' : `Follow${kbHint('view.toggleFollowPlayhead') ? ` (${kbHint('view.toggleFollowPlayhead')})` : ''}`}
              </button>
              <span style={{ color: '#71717a', fontSize: '11px' }}>Zoom</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '3px', background: '#070707', border: 'none', borderRadius: '10px', padding: '3px' }}>
                <button onClick={() => setPxPerSec((z) => Math.max(6, Number((z / 1.22).toFixed(2))))} style={{ height: '23px', padding: '0 8px', background: '#1b1b1b', border: 'none', borderRadius: '7px', color: '#fff', fontSize: '12px', cursor: 'pointer' }} title="Zoom Out (Cmd+-)">-</button>
                <button
                  onClick={() => setPxPerSec(34)}
                  style={{ height: '23px', padding: '0 7px', background: 'transparent', border: 'none', borderRadius: '7px', color: '#a1a1aa', fontSize: '10px', fontWeight: '600', cursor: 'pointer', fontVariantNumeric: 'tabular-nums' }}
                  title="Reset Zoom to 100% (Cmd+0 · Pinch or Ctrl+Scroll on timeline to zoom at cursor)"
                >
                  {Math.round((pxPerSec / 34) * 100)}%
                </button>
                <button onClick={() => setPxPerSec((z) => Math.min(240, Number((z * 1.22).toFixed(2))))} style={{ height: '23px', padding: '0 8px', background: '#1b1b1b', border: 'none', borderRadius: '7px', color: '#fff', fontSize: '12px', cursor: 'pointer' }} title="Zoom In (Cmd+=)">+</button>
              </div>
            </div>
          </div>

          {/* Multi-Track Timeline */}
          <div ref={timelinePaneRef} style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
            {/* Left Track Headers (bidirectionally synced vertical scroll with timeline clips) */}
            <div
              ref={trackHeadersColRef}
              className="vibba-hide-scrollbar"
              onScroll={(e) => {
                if (scrollSyncLockRef.current === 'timeline') return;
                const tEl = timelineScrollRef.current;
                if (!tEl) return;
                const top = e.currentTarget.scrollTop;
                if (Math.abs(tEl.scrollTop - top) >= 0.5) {
                  scrollSyncLockRef.current = 'tracks';
                  tEl.scrollTop = top;
                  requestAnimationFrame(() => {
                    if (scrollSyncLockRef.current === 'tracks') scrollSyncLockRef.current = null;
                  });
                }
              }}
              style={{ width: '256px', flexShrink: 0, background: '#0f0f0f', borderRight: '1px solid rgba(255,255,255,0.05)', overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column' }}
            >
              <div style={{ height: '28px', position: 'sticky', top: 0, zIndex: 20, background: '#0f0f0f', borderBottom: '1px solid rgba(255,255,255,0.06)', padding: '0 8px 0 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '10px', color: '#71717a', flexShrink: 0, letterSpacing: '0.06em' }}>
                <span>TRACKS ({project.tracks.length})</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <button
                    onClick={toggleAllTracksCollapsed}
                    title={collapsedTrackIds.size === project.tracks.length ? 'Expand all tracks' : 'Collapse all tracks'}
                    style={{ background: '#1b1b1b', border: 'none', borderRadius: '7px', color: '#a1a1aa', fontSize: '10px', fontWeight: '600', padding: '3px 8px', cursor: 'pointer' }}
                  >
                    {collapsedTrackIds.size === project.tracks.length ? 'Expand' : 'Collapse'}
                  </button>
                  <button
                    onClick={() => void handleAddBlankTrack()}
                    title={kbHint('track.add') ? `Add Track (${kbHint('track.add')})` : 'Add Track'}
                    style={{ background: '#1b1b1b', border: 'none', borderRadius: '7px', color: '#fff', fontSize: '10px', fontWeight: '600', padding: '3px 8px', cursor: 'pointer' }}
                  >
                    + Track
                  </button>
                </div>
              </div>

              {project.tracks.map((track, trackIdx) => {
                const isSel = selectedTrackIdsSet.has(track.id) || selectedTrack?.id === track.id;
                const isMultiTrackSel = selectedTrackIds.length > 1 && selectedTrackIdsSet.has(track.id);
                const isCollapsed = collapsedTrackIds.has(track.id);
                const isFrozen = Boolean(frozenTracks[track.id]);
                const isAutoOpen = !isCollapsed && automationTrackIds.has(track.id);
                const activeAutoParam: AutomationParam = automationParamByTrack[track.id] || 'volume';
                const trackAutoPts = track.automation || [];
                const anySolo = project.tracks.some((t) => t.solo);
                const isSilenced = track.muted || (anySolo && !track.solo);
                const trackColor = resolveTrackColor(track.color, track.trackType);
                const isBeingDragged = draggingTrackId === track.id;
                const showDropTop = trackDropLine?.insertIdx === trackIdx;
                const showDropBottom = trackIdx === project.tracks.length - 1 && trackDropLine?.insertIdx === project.tracks.length;

                return (
                  <div
                    key={track.id}
                    data-track-header-id={track.id}
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      const tgt = e.target as HTMLElement;
                      if (tgt.closest('button, input, select, svg')) return;
                      window.getSelection()?.removeAllRanges();
                      if (e.metaKey || e.ctrlKey || e.shiftKey) {
                        handleTrackHeaderSelect(track.id, e);
                        return;
                      }
                      setDockTab('fx');
                      setSelectedTrackId(track.id);
                      setSelectedTrackIds([track.id]);
                      trackDragRef.current = {
                        trackId: track.id,
                        origIdx: trackIdx,
                        startY: e.clientY,
                        moved: false,
                      };
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!selectedTrackIdsSet.has(track.id)) {
                        setSelectedTrackId(track.id);
                        setSelectedTrackIds([track.id]);
                      } else {
                        setSelectedTrackId(track.id);
                      }
                      setContextMenu({
                        type: 'track',
                        x: e.clientX,
                        y: e.clientY,
                        trackId: track.id,
                      });
                    }}
                    style={{
                      position: 'relative',
                      height: isCollapsed ? '36px' : isAutoOpen ? '146px' : '90px',
                      padding: isCollapsed ? '4px 8px' : '7px 10px',
                      borderBottom: '1px solid #1a1a1a',
                      borderLeft: isSel ? `4px solid ${isSilenced ? '#71717a' : trackColor}` : `3px solid ${isSilenced ? '#52525b' : hexToRgba(trackColor, 0.55)}`,
                      boxShadow: isMultiTrackSel
                        ? 'inset 0 0 0 1px rgba(36,207,95,0.5)'
                        : isSel
                        ? 'inset 0 0 0 1px rgba(255,255,255,0.2)'
                        : 'none',
                      background: isMultiTrackSel
                        ? 'rgba(36,207,95,0.1)'
                        : isSel
                        ? '#1c1c1c'
                        : '#0b0b0b',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: isCollapsed ? 'center' : 'space-between',
                      cursor: draggingTrackId ? 'grabbing' : 'grab',
                      flexShrink: 0,
                      opacity: isBeingDragged ? 0.45 : isSilenced ? 0.72 : 1,
                      transition: 'background-color 0.12s ease, opacity 0.12s ease',
                    }}
                  >
                    {showDropTop && (
                      <div style={{ position: 'absolute', top: '-1.5px', left: 0, right: 0, height: '3px', background: '#3b82f6', boxShadow: '0 0 12px rgba(59,130,246,0.95)', zIndex: 60, pointerEvents: 'none' }}>
                        <div style={{ position: 'absolute', left: '-1px', top: '-3px', width: '9px', height: '9px', borderRadius: '50%', background: '#3b82f6' }} />
                      </div>
                    )}
                    {showDropBottom && (
                      <div style={{ position: 'absolute', bottom: '-1.5px', left: 0, right: 0, height: '3px', background: '#3b82f6', boxShadow: '0 0 12px rgba(59,130,246,0.95)', zIndex: 60, pointerEvents: 'none' }}>
                        <div style={{ position: 'absolute', left: '-1px', top: '-3px', width: '9px', height: '9px', borderRadius: '50%', background: '#3b82f6' }} />
                      </div>
                    )}
                    {isCollapsed ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleTrackCollapsed(track.id);
                          }}
                          title="Expand track"
                          style={{ background: 'none', border: 'none', color: '#888', cursor: 'pointer', fontSize: '11px', padding: '0 2px', lineHeight: 1 }}
                        >
                          ›
                        </button>
                        {renamingTrackId === track.id ? (
                          <input
                            ref={(el) => {
                              if (el) trackNameInputRefs.current.set(track.id, el);
                              else trackNameInputRefs.current.delete(track.id);
                            }}
                            autoFocus
                            value={renameTrackDraft}
                            onMouseDown={(e) => e.stopPropagation()}
                            onChange={(e) => setRenameTrackDraft(e.target.value)}
                            onBlur={() => {
                              const clean = renameTrackDraft.trim();
                              setRenamingTrackId(null);
                              if (clean && clean !== track.name) void patchTrack(track.id, { name: clean });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                const clean = renameTrackDraft.trim();
                                setRenamingTrackId(null);
                                if (clean && clean !== track.name) void patchTrack(track.id, { name: clean });
                              } else if (e.key === 'Escape') {
                                setRenamingTrackId(null);
                              }
                            }}
                            style={{
                              flex: 1,
                              minWidth: 0,
                              background: '#080808',
                              border: '1px solid #3b82f6',
                              borderRadius: '5px',
                              color: '#fff',
                              fontSize: '11px',
                              fontWeight: '600',
                              padding: '1px 4px',
                              outline: 'none',
                            }}
                          />
                        ) : (
                          <span
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              setRenamingTrackId(track.id);
                              setRenameTrackDraft(track.name);
                            }}
                            title="Drag to reorder · Double-click to rename"
                            style={{
                              flex: 1,
                              minWidth: 0,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              color: isSilenced ? '#9ca3af' : isSel ? '#fff' : '#d4d4d8',
                              fontSize: '11px',
                              fontWeight: '600',
                            }}
                          >
                            {track.name}
                          </span>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTrackId(track.id);
                            const rect = e.currentTarget.getBoundingClientRect();
                            setContextMenu({ type: 'track', x: rect.right + 4, y: rect.top, trackId: track.id });
                          }}
                          title="Track actions"
                          style={{ background: 'none', border: 'none', color: '#71717a', cursor: 'pointer', padding: '2px', display: 'flex', alignItems: 'center' }}
                        >
                          <MoreIcon size={13} />
                        </button>
                        <button onClick={() => void handleBatchTrackMute(track)} style={{ width: '21px', height: '20px', borderRadius: '6.5px', border: 'none', background: track.muted ? '#eab308' : '#1e1e1e', color: track.muted ? '#000' : '#a1a1aa', fontSize: '9px', fontWeight: '700', cursor: 'pointer' }}>M</button>
                        <button onClick={() => void handleBatchTrackSolo(track)} style={{ width: '21px', height: '20px', borderRadius: '6.5px', border: 'none', background: track.solo ? '#24CF5F' : '#1e1e1e', color: track.solo ? '#000' : '#a1a1aa', fontSize: '9px', fontWeight: '700', cursor: 'pointer' }}>S</button>
                        <RotaryKnob
                          value={track.pan}
                          min={-100}
                          max={100}
                          step={1}
                          defaultValue={0}
                          bipolar
                          size={22}
                          accentColor={trackColor}
                          title={`Pan: ${track.pan === 0 ? 'Center' : track.pan < 0 ? `L${Math.abs(track.pan)}` : `R${track.pan}`} (Double-click resets)`}
                          onChange={(val) => patchTrack(track.id, { pan: Math.round(val) }, true)}
                        />
                      </div>
                    ) : (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleTrackCollapsed(track.id);
                            }}
                            title="Collapse track"
                            style={{ background: 'none', border: 'none', color: '#888', cursor: 'pointer', fontSize: '12px', padding: '0 2px', lineHeight: 1 }}
                          >
                            ⌄
                          </button>
                          {renamingTrackId === track.id ? (
                            <input
                              ref={(el) => {
                                if (el) trackNameInputRefs.current.set(track.id, el);
                                else trackNameInputRefs.current.delete(track.id);
                              }}
                              autoFocus
                              value={renameTrackDraft}
                              onMouseDown={(e) => e.stopPropagation()}
                              onChange={(e) => setRenameTrackDraft(e.target.value)}
                              onBlur={() => {
                                const clean = renameTrackDraft.trim();
                                setRenamingTrackId(null);
                                if (clean && clean !== track.name) void patchTrack(track.id, { name: clean });
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const clean = renameTrackDraft.trim();
                                  setRenamingTrackId(null);
                                  if (clean && clean !== track.name) void patchTrack(track.id, { name: clean });
                                } else if (e.key === 'Escape') {
                                  setRenamingTrackId(null);
                                }
                              }}
                              style={{
                                flex: 1,
                                minWidth: 0,
                                background: '#080808',
                                border: '1px solid #3b82f6',
                                borderRadius: '5px',
                                color: '#fff',
                                fontSize: '12px',
                                fontWeight: '600',
                                padding: '1px 5px',
                                outline: 'none',
                              }}
                            />
                          ) : (
                            <span
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                setRenamingTrackId(track.id);
                                setRenameTrackDraft(track.name);
                              }}
                              title="Drag to reorder · Double-click to rename"
                              style={{
                                flex: 1,
                                minWidth: 0,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                color: isSilenced ? '#9ca3af' : isSel ? '#fff' : '#d4d4d8',
                                fontSize: '12px',
                                fontWeight: isSel ? '700' : '600',
                              }}
                            >
                              {track.name}
                            </span>
                          )}
                          {isFrozen ? (
                            <span style={{ fontSize: '9px', fontWeight: '700', color: '#38bdf8', background: 'rgba(56,189,248,0.14)', border: '1px solid rgba(56,189,248,0.35)', padding: '1px 6px', borderRadius: '6px' }}>
                              FROZEN
                            </span>
                          ) : (
                            <span style={{ fontSize: '10px', color: track.fxPresetName !== 'None' ? '#24CF5F' : '#666', maxWidth: '72px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {track.fxPresetName}
                            </span>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTrackId(track.id);
                              const rect = e.currentTarget.getBoundingClientRect();
                              setContextMenu({ type: 'track', x: rect.right + 4, y: rect.top, trackId: track.id });
                            }}
                            title="Track actions menu"
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#888',
                              cursor: 'pointer',
                              padding: '2px',
                              borderRadius: '7px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = '#232323';
                              e.currentTarget.style.color = '#fff';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'transparent';
                              e.currentTarget.style.color = '#888';
                            }}
                          >
                            <MoreIcon size={14} />
                          </button>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }} onClick={(e) => e.stopPropagation()}>
                          <button onClick={() => void handleBatchTrackMute(track)} style={{ width: '23px', height: '22px', borderRadius: '7.5px', border: 'none', background: track.muted ? '#eab308' : '#1e1e1e', color: track.muted ? '#000' : '#a1a1aa', fontSize: '10px', fontWeight: '700', cursor: 'pointer' }}>M</button>
                          <button onClick={() => void handleBatchTrackSolo(track)} style={{ width: '23px', height: '22px', borderRadius: '7.5px', border: 'none', background: track.solo ? '#24CF5F' : '#1e1e1e', color: track.solo ? '#000' : '#a1a1aa', fontSize: '10px', fontWeight: '700', cursor: 'pointer' }}>S</button>
                          <button
                            onClick={async () => {
                              const nextArm = !track.armed;
                              for (const t of project.tracks) {
                                if (t.id !== track.id && t.armed) await patchTrack(t.id, { armed: false }, true);
                              }
                              await patchTrack(track.id, { armed: nextArm }, true);
                            }}
                            style={{ width: '23px', height: '22px', borderRadius: '7.5px', border: 'none', background: track.armed ? '#ef4444' : '#1e1e1e', color: '#fff', fontSize: '10px', fontWeight: '700', cursor: 'pointer' }}
                          >
                            R
                          </button>
                          <button
                            onClick={() => patchTrack(track.id, { monitoring: !track.monitoring })}
                            style={{ padding: '0 7px', height: '22px', borderRadius: '7.5px', border: 'none', background: track.monitoring ? '#24CF5F' : '#1e1e1e', color: track.monitoring ? '#000' : '#a1a1aa', fontSize: '10px', fontWeight: '700', cursor: 'pointer' }}
                          >
                            MON
                          </button>
                          <button
                            onClick={() => {
                              setAutomationTrackIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(track.id)) next.delete(track.id);
                                else next.add(track.id);
                                return next;
                              });
                            }}
                            title="Toggle Volume Automation Lane"
                            style={{
                              padding: '0 7px',
                              height: '22px',
                              borderRadius: '7.5px',
                              border: 'none',
                              background: automationTrackIds.has(track.id) ? 'rgba(56,189,248,0.2)' : '#1e1e1e',
                              color: automationTrackIds.has(track.id) ? '#38bdf8' : '#71717a',
                              fontSize: '9px',
                              fontWeight: '700',
                              cursor: 'pointer',
                            }}
                          >
                            AUTO
                          </button>
                          {track.trackType === 'beat' && (
                            <button
                              onClick={() => patchTrack(track.id, { sidechainDucking: !track.sidechainDucking })}
                              title="Dynamic Beat Ducking when Vocals Sing"
                              style={{
                                padding: '0 7px',
                                height: '22px',
                                borderRadius: '7.5px',
                                border: 'none',
                                background: track.sidechainDucking ? 'rgba(234,179,8,0.2)' : '#1e1e1e',
                                color: track.sidechainDucking ? '#eab308' : '#71717a',
                                fontSize: '9px',
                                fontWeight: '700',
                                cursor: 'pointer',
                              }}
                            >
                              DUCK
                            </button>
                          )}
                          <div style={{ flex: 1 }} />
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10px', color: '#777' }} onClick={(e) => e.stopPropagation()}>
                          <span>Vol</span>
                          <input type="range" min={-36} max={6} step={0.5} value={track.volumeDb} onChange={(e) => patchTrack(track.id, { volumeDb: Number(e.target.value) }, true)} style={{ flex: 1 }} />
                          <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                            <span style={{ fontSize: '9px', color: '#666' }}>L</span>
                            <RotaryKnob
                              value={track.pan}
                              min={-100}
                              max={100}
                              step={1}
                              defaultValue={0}
                              bipolar
                              size={26}
                              accentColor={isSilenced ? '#71717a' : trackColor}
                              title={`Pan: ${track.pan === 0 ? 'Center' : track.pan < 0 ? `L${Math.abs(track.pan)}` : `R${track.pan}`} (Double-click resets)`}
                              onChange={(val) => patchTrack(track.id, { pan: Math.round(val) }, true)}
                            />
                            <span style={{ fontSize: '9px', color: '#666' }}>R</span>
                          </div>
                        </div>

                        {isAutoOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              marginTop: '6px',
                              paddingTop: '6px',
                              borderTop: '1px solid #222222',
                              height: '50px',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                              {AUTO_PARAM_ORDER.map((pk) => {
                                const meta = AUTO_PARAM_META[pk];
                                const active = activeAutoParam === pk;
                                const hasPts = trackAutoPts.some((pt) => getPointParam(pt) === pk);
                                return (
                                  <button
                                    key={pk}
                                    onClick={() => setAutomationParamByTrack((prev) => ({ ...prev, [track.id]: pk }))}
                                    title={`${meta.label} Automation Lane`}
                                    style={{
                                      flex: 1,
                                      height: '20px',
                                      padding: '0 4px',
                                      borderRadius: '4px',
                                      border: active ? `1px solid ${meta.color}` : '1px solid #272727',
                                      background: active ? `${meta.color}22` : '#0f0f0f',
                                      color: active ? meta.color : hasPts ? '#d4d4d8' : '#71717a',
                                      fontSize: '9px',
                                      fontWeight: '700',
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      gap: '3px',
                                    }}
                                  >
                                    <span>{meta.shortLabel}</span>
                                    {hasPts && (
                                      <span style={{ width: '4px', height: '4px', borderRadius: '50%', background: meta.color }} />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                              <button
                                onClick={(e) => {
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  setAutoPresetMenu({
                                    trackId: track.id,
                                    left: rect.left,
                                    top: rect.bottom + 4,
                                    anchorTopY: rect.top - 4,
                                  });
                                }}
                                style={{
                                  flex: 1,
                                  height: '22px',
                                  padding: '0 8px',
                                  borderRadius: '7px',
                                  border: 'none',
                                  background: '#1c1c1c',
                                  color: '#e4e4e7',
                                  fontSize: '10px',
                                  fontWeight: '600',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                }}
                              >
                                <span>Presets</span>
                                <span style={{ fontSize: '9px', color: '#a1a1aa' }}>▾</span>
                              </button>
                              <button
                                onClick={() => {
                                  const remaining = trackAutoPts.filter((pt) => getPointParam(pt) !== activeAutoParam);
                                  patchTrack(track.id, { automation: remaining });
                                  flashBanner(`Cleared ${AUTO_PARAM_META[activeAutoParam].label} automation`);
                                }}
                                title={`Clear ${AUTO_PARAM_META[activeAutoParam].label} curve`}
                                style={{
                                  height: '22px',
                                  padding: '0 8px',
                                  borderRadius: '7px',
                                  border: 'none',
                                  background: '#1c1c1c',
                                  color: '#a1a1aa',
                                  fontSize: '10px',
                                  fontWeight: '600',
                                  cursor: 'pointer',
                                }}
                              >
                                Clear
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
              {/* Match right timeline's 7px horizontal scrollbar bottom clearance so max scrollTop aligns 1:1 */}
              <div style={{ height: '7px', flexShrink: 0 }} />
            </div>

            {/* Right Timeline Grid (CSS repeating-linear-gradient = zero DOM bloat) */}
            <div
              ref={timelineScrollRef}
              onScroll={(e) => {
                if (
                  followPlayheadRef.current &&
                  !followSuspendedRef.current &&
                  pendingZoomScrollRef.current === null &&
                  performance.now() - lastZoomChangeAtRef.current > 150 &&
                  (isPlayingRef.current || isRecordingRef.current)
                ) {
                  if (Math.abs(e.currentTarget.scrollLeft - lastAutoScrollLeftRef.current) > 8) {
                    followSuspendedRef.current = true;
                    setFollowSuspended(true);
                  }
                }
                if (scrollSyncLockRef.current === 'tracks') return;
                const hEl = trackHeadersColRef.current;
                if (!hEl) return;
                const top = e.currentTarget.scrollTop;
                if (Math.abs(hEl.scrollTop - top) >= 0.5) {
                  scrollSyncLockRef.current = 'timeline';
                  hEl.scrollTop = top;
                  requestAnimationFrame(() => {
                    if (scrollSyncLockRef.current === 'timeline') scrollSyncLockRef.current = null;
                  });
                }
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropIndicator(null);
              }}
              style={{ flex: 1, overflow: 'auto', position: 'relative', background: '#070707' }}
            >
              <div ref={timelineInnerRef} style={{ width: `${timelineWidthPx}px`, position: 'relative', minHeight: '100%' }}>
                {timelineMarqueeBox && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${timelineMarqueeBox.left}px`,
                      top: `${timelineMarqueeBox.top}px`,
                      width: `${timelineMarqueeBox.width}px`,
                      height: `${timelineMarqueeBox.height}px`,
                      border: '1.5px solid #24CF5F',
                      background: 'rgba(36, 207, 95, 0.14)',
                      borderRadius: '6px',
                      pointerEvents: 'none',
                      zIndex: 45,
                    }}
                  />
                )}
                {/* Ruler */}
                <div
                  onMouseDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const rawSec = Math.max(0, (e.clientX - rect.left) / pxPerSec);
                    const clickSec = project.snapToGrid
                      ? Number(snapSecondsToGrid(rawSec, gridMetrics, true).toFixed(3))
                      : rawSec;
                    followSuspendedRef.current = false;
                    setFollowSuspended(false);
                    syncPlayheadDom(clickSec);
                    setPlayheadSec(clickSec);
                    if (isPlaying && !isRecording) {
                      engineRef.current.startPlayback(project, clickSec);
                      playStartWallRef.current = performance.now();
                      playStartOffsetRef.current = clickSec;
                    }
                  }}
                  style={{
                    height: '28px',
                    borderBottom: '1px solid rgba(255,255,255,0.06)',
                    backgroundColor: '#111111',
                    backgroundImage: rulerTickBg,
                    backgroundPosition: 'left bottom',
                    backgroundRepeat: 'repeat-x',
                    backgroundSize: '100% 7px',
                    position: 'sticky',
                    top: 0,
                    zIndex: 20,
                    cursor: 'pointer',
                  }}
                >
                  {project.loopEnabled && (
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        loopDragRef.current = {
                          mode: 'loop-move',
                          startX: e.clientX,
                          origStartBar: project.loopStartBar,
                          origEndBar: project.loopEndBar,
                          preDragSnapshot: JSON.parse(JSON.stringify(project)),
                        };
                      }}
                      title="Drag to move Loop Region · Drag edges to resize"
                      style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: `${Math.max(0, (project.loopStartBar - 1) * secondsPerBar) * pxPerSec}px`,
                        width: `${Math.max(18, (project.loopEndBar - project.loopStartBar) * secondsPerBar * pxPerSec)}px`,
                        background: 'rgba(234,179,8,0.28)',
                        borderTop: '3px solid #eab308',
                        borderBottom: '2px solid #eab308',
                        cursor: 'grab',
                        zIndex: 15,
                      }}
                    >
                      <div
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          loopDragRef.current = {
                            mode: 'loop-start',
                            startX: e.clientX,
                            origStartBar: project.loopStartBar,
                            origEndBar: project.loopEndBar,
                            preDragSnapshot: JSON.parse(JSON.stringify(project)),
                          };
                        }}
                        style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '7px', cursor: 'ew-resize', background: '#eab308' }}
                      />
                      <div
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          loopDragRef.current = {
                            mode: 'loop-end',
                            startX: e.clientX,
                            origStartBar: project.loopStartBar,
                            origEndBar: project.loopEndBar,
                            preDragSnapshot: JSON.parse(JSON.stringify(project)),
                          };
                        }}
                        style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '7px', cursor: 'ew-resize', background: '#eab308' }}
                      />
                    </div>
                  )}
                  {Array.from({ length: totalBars }).map((_, barIdx) => (
                    <div
                      key={barIdx}
                      style={{
                        position: 'absolute',
                        left: `${barIdx * barWidthPx}px`,
                        top: 0,
                        bottom: 0,
                        borderLeft: '1px solid #2b2b2b',
                        paddingLeft: '4px',
                        fontSize: '10px',
                        color: barIdx % barLabelStride === 0 ? '#888' : 'transparent',
                        lineHeight: '22px',
                        userSelect: 'none',
                        pointerEvents: 'none',
                      }}
                    >
                      {barIdx % barLabelStride === 0 ? barIdx + 1 : ''}
                    </div>
                  ))}
                </div>

                {/* Track Lanes with pure CSS Bar Gridlines */}
                {project.tracks.map((track, trackIdx) => {
                  const trackClips = project.clips.filter((c) => c.trackId === track.id);
                  const isDropTarget = dropIndicator?.trackId === track.id;
                  const isTrackCollapsed = collapsedTrackIds.has(track.id);
                  const isTrackAutoOpen = !isTrackCollapsed && automationTrackIds.has(track.id);
                  const isLaneActive = selectedTrack?.id === track.id || selectedTrackIdsSet.has(track.id);
                  const isTrackDragging = draggingTrackId === track.id;
                  const showBlueLineTop = trackDropLine !== null && trackDropLine.insertIdx === trackIdx;
                  const showBlueLineBottom =
                    trackDropLine !== null &&
                    trackIdx === project.tracks.length - 1 &&
                    trackDropLine.insertIdx === project.tracks.length;
                  const anySolo = project.tracks.some((t) => t.solo);
                  const trackSilenced = track.muted || (anySolo && !track.solo);

                  return (
                    <div
                      key={track.id}
                      onMouseDown={(e) => {
                        if (e.button !== 0 || !timelineInnerRef.current) return;
                        const tgt = e.target as HTMLElement;
                        if (tgt.closest('[data-clip-box="1"], button, input, svg')) return;
                        window.getSelection()?.removeAllRanges();
                        const innerRect = timelineInnerRef.current.getBoundingClientRect();
                        timelineMarqueeRef.current = {
                          startX: Math.max(0, e.clientX - innerRect.left),
                          startY: Math.max(28, e.clientY - innerRect.top),
                          additive: e.metaKey || e.ctrlKey || e.shiftKey,
                          baseClipIds: [...selectedClipIds],
                          moved: false,
                          clickedTrackId: track.id,
                        };
                        setContextMenu(null);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelectedTrackId(track.id);
                        setSelectedTrackIds([track.id]);
                        setContextMenu({
                          type: 'lane',
                          x: e.clientX,
                          y: e.clientY,
                          trackId: track.id,
                          cursorSec: computeDropSeconds(e.clientX),
                        });
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'copy';
                        setDropIndicator({ trackId: track.id, seconds: computeDropSeconds(e.clientX) });
                      }}
                      onDrop={(e) => handleLaneDrop(e, track.id)}
                      style={{
                        height: isTrackCollapsed ? '36px' : isTrackAutoOpen ? '146px' : '90px',
                        borderBottom: '1px solid #181818',
                        position: 'relative',
                        backgroundImage: laneGridBg,
                        backgroundColor: isDropTarget
                          ? 'rgba(36,207,95,0.1)'
                          : isLaneActive
                          ? 'rgba(255,255,255,0.032)'
                          : 'transparent',
                        outline: isDropTarget ? '1px dashed #24CF5F' : 'none',
                        opacity: isTrackDragging ? 0.55 : 1,
                      }}
                    >
                      {showBlueLineTop && (
                        <div
                          style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            top: '-2px',
                            height: '3px',
                            background: '#3b82f6',
                            boxShadow: '0 0 8px rgba(59,130,246,0.9)',
                            zIndex: 60,
                            pointerEvents: 'none',
                          }}
                        />
                      )}
                      {showBlueLineBottom && (
                        <div
                          style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            bottom: '-2px',
                            height: '3px',
                            background: '#3b82f6',
                            boxShadow: '0 0 8px rgba(59,130,246,0.9)',
                            zIndex: 60,
                            pointerEvents: 'none',
                          }}
                        />
                      )}
                      {!isTrackCollapsed && track.position === 0 && trackClips.length === 0 && !isDropTarget && (
                        <div style={{
                          position: 'absolute',
                          left: '16px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          fontSize: '12px',
                          color: '#505050',
                          pointerEvents: 'none',
                        }}>
                          Open Packs or drag an audio file from Finder directly onto this track
                        </div>
                      )}

                      {isDropTarget && dropIndicator && (
                        <div
                          style={{
                            position: 'absolute',
                            left: `${dropIndicator.seconds * pxPerSec}px`,
                            top: 0,
                            bottom: 0,
                            width: '2px',
                            background: '#24CF5F',
                            zIndex: 25,
                            pointerEvents: 'none',
                          }}
                        >
                          <div style={{
                            position: 'absolute',
                            top: '4px',
                            left: '6px',
                            background: '#24CF5F',
                            color: '#000',
                            fontSize: '10px',
                            fontWeight: '700',
                            padding: '1px 6px',
                            borderRadius: '4px',
                            whiteSpace: 'nowrap',
                          }}>
                            Drop @ Bar {(dropIndicator.seconds / secondsPerBar + 1).toFixed(1)}
                          </div>
                        </div>
                      )}

                      {trackClips.map((clip) => {
                        const leftPx = clip.startSeconds * pxPerSec;
                        const widthPx = Math.max(14, clip.durationSeconds * pxPerSec);
                        const isClipSel = selectedClipIdsSet.has(clip.id);
                        const peaks = clip.peaks && clip.peaks.length > 0 ? clip.peaks : [0.4, 0.7, 0.5, 0.8];
                        const isClipCollapsed = isTrackCollapsed || collapsedClipIds.has(clip.id);
                        const mutedLook = Boolean(clip.muted || trackSilenced);
                        // Clips always match their parent track color
                        const clipColor = resolveTrackColor(track.color, track.trackType);
                        const activeColor = mutedLook ? '#71717a' : clipColor;
                        const cachedBuffer = engineRef.current.getCachedBuffer(clip.filePath);

                        return (
                          <div
                            key={clip.id}
                            data-clip-box="1"
                            onContextMenu={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              if (!selectedClipIdsSet.has(clip.id)) {
                                setSelectedClipId(clip.id);
                              } else {
                                setPrimaryClipId(clip.id);
                              }
                              setSelectedTrackId(track.id);
                              setContextMenu({
                                type: 'clip',
                                x: e.clientX,
                                y: e.clientY,
                                clipId: clip.id,
                                trackId: track.id,
                                cursorSec: computeDropSeconds(e.clientX),
                              });
                            }}
                            onMouseDown={(e) => {
                              if (e.button !== 0) return;
                              e.stopPropagation();
                              setContextMenu(null);
                              window.getSelection()?.removeAllRanges();
                              if (renamingClipId === clip.id) return;

                              if (e.metaKey || e.ctrlKey || e.shiftKey) {
                                selectClipWithModifiers(clip.id, track.id, e);
                                return;
                              }

                              document.body.classList.add('is-dragging');
                              setSelectedTrackId(track.id);

                              const inGroup = selectedClipIdsSet.has(clip.id) && selectedClipIds.length > 1;
                              const activeIds = inGroup ? selectedClipIds : [clip.id];
                              if (!inGroup) {
                                setSelectedClipId(clip.id);
                              } else {
                                setPrimaryClipId(clip.id);
                              }

                              const multiOrigins =
                                activeIds.length > 1
                                  ? project.clips
                                      .filter((c) => activeIds.includes(c.id))
                                      .map((c) => ({ id: c.id, startSeconds: c.startSeconds, trackId: c.trackId }))
                                  : undefined;

                              dragStateRef.current = {
                                mode: 'move',
                                clip,
                                startX: e.clientX,
                                startY: e.clientY,
                                origStart: clip.startSeconds,
                                origOffset: clip.offsetSeconds,
                                origDuration: clip.durationSeconds,
                                origFadeIn: clip.fadeInSeconds,
                                origFadeOut: clip.fadeOutSeconds,
                                origTrackId: track.id,
                                preDragSnapshot: JSON.parse(JSON.stringify(project)),
                                multiOrigins,
                                narrowToClipIdOnNoDrag: inGroup ? clip.id : null,
                              };
                            }}
                            style={{
                              position: 'absolute',
                              left: `${leftPx}px`,
                              top: isTrackCollapsed ? '5px' : '6px',
                              height: isClipCollapsed ? (isTrackCollapsed ? '26px' : '24px') : undefined,
                              bottom: isClipCollapsed ? undefined : '6px',
                              width: `${widthPx}px`,
                              borderRadius: '9px',
                              background: mutedLook ? 'rgba(63, 63, 63, 0.24)' : hexToRgba(activeColor, 0.14),
                              border: isClipSel
                                ? '1.5px solid #ffffff'
                                : mutedLook
                                ? '1px solid #52525b'
                                : `1px solid ${hexToRgba(activeColor, 0.65)}`,
                              overflow: 'hidden',
                              cursor: 'grab',
                              userSelect: 'none',
                            }}
                          >
                            <div
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                setRenamingClipId(clip.id);
                                setRenameClipDraft(clip.name);
                              }}
                              style={{
                                height: isClipCollapsed ? '100%' : '19px',
                                background: mutedLook ? 'rgba(82, 82, 91, 0.55)' : hexToRgba(activeColor, 0.34),
                                borderBottom: isClipCollapsed ? 'none' : `1px solid ${mutedLook ? 'rgba(113,113,122,0.35)' : hexToRgba(activeColor, 0.35)}`,
                                padding: '0 7px',
                                fontSize: '10px',
                                fontWeight: '700',
                                color: mutedLook ? '#a1a1aa' : '#f4f4f5',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '4px',
                              }}
                            >
                              {renamingClipId === clip.id ? (
                                <input
                                  autoFocus
                                  value={renameClipDraft}
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onChange={(e) => setRenameClipDraft(e.target.value)}
                                  onBlur={async () => {
                                    const clean = renameClipDraft.trim();
                                    setRenamingClipId(null);
                                    if (clean && clean !== clip.name) {
                                      await patchClip(clip.id, { name: clean });
                                    }
                                  }}
                                  onKeyDown={async (e) => {
                                    if (e.key === 'Enter') {
                                      const clean = renameClipDraft.trim();
                                      setRenamingClipId(null);
                                      if (clean && clean !== clip.name) {
                                        await patchClip(clip.id, { name: clean });
                                      }
                                    } else if (e.key === 'Escape') {
                                      setRenamingClipId(null);
                                    }
                                  }}
                                  style={{
                                    width: '100%',
                                    background: '#0a0a0a',
                                    border: '1px solid #24CF5F',
                                    borderRadius: '3px',
                                    color: '#fff',
                                    fontSize: '10px',
                                    padding: '0 4px',
                                    outline: 'none',
                                  }}
                                />
                              ) : (
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {clip.name}
                                </span>
                              )}

                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                                {clip.muted && (
                                  <span style={{ fontSize: '9px', background: 'rgba(0,0,0,0.45)', padding: '0 4px', borderRadius: '3px', color: '#a1a1aa' }}>
                                    MUTE
                                  </span>
                                )}
                                {clip.reversed && (
                                  <span style={{ fontSize: '9px', opacity: 0.9 }}>REV</span>
                                )}
                                {!isTrackCollapsed && widthPx > 56 && (
                                  <button
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleClipCollapsed(clip.id);
                                    }}
                                    title={collapsedClipIds.has(clip.id) ? 'Expand clip' : 'Collapse clip'}
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      color: mutedLook ? '#a1a1aa' : '#ffffffcc',
                                      cursor: 'pointer',
                                      fontSize: '10px',
                                      padding: 0,
                                      lineHeight: 1,
                                    }}
                                  >
                                    {collapsedClipIds.has(clip.id) ? '›' : '⌄'}
                                  </button>
                                )}
                              </div>
                            </div>

                            {!isClipCollapsed && (
                              <ClipWaveformCanvas
                                audioBuffer={cachedBuffer}
                                peaks={peaks}
                                widthPx={widthPx}
                                heightPx={58}
                                offsetSeconds={clip.offsetSeconds}
                                durationSeconds={clip.durationSeconds}
                                playbackRate={clip.playbackRate}
                                gainDb={clip.gainDb}
                                fadeInSeconds={clip.fadeInSeconds}
                                fadeOutSeconds={clip.fadeOutSeconds}
                                reversed={clip.reversed}
                                color={activeColor}
                                mutedLook={mutedLook}
                                buffersVersion={buffersVersion}
                              />
                            )}

                            {!isClipCollapsed && clip.fadeInSeconds > 0 && (
                              <div style={{ position: 'absolute', top: '18px', left: 0, bottom: 0, width: `${Math.min(widthPx * 0.5, clip.fadeInSeconds * pxPerSec)}px`, background: 'linear-gradient(135deg, rgba(0,0,0,0.65) 50%, transparent 50%)', pointerEvents: 'none' }} />
                            )}
                            {!isClipCollapsed && clip.fadeOutSeconds > 0 && (
                              <div style={{ position: 'absolute', top: '18px', right: 0, bottom: 0, width: `${Math.min(widthPx * 0.5, clip.fadeOutSeconds * pxPerSec)}px`, background: 'linear-gradient(225deg, rgba(0,0,0,0.65) 50%, transparent 50%)', pointerEvents: 'none' }} />
                            )}

                            <div
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                setSelectedClipId(clip.id);
                                dragStateRef.current = {
                                  mode: 'trim-left',
                                  clip,
                                  startX: e.clientX,
                                  startY: e.clientY,
                                  origStart: clip.startSeconds,
                                  origOffset: clip.offsetSeconds,
                                  origDuration: clip.durationSeconds,
                                  origFadeIn: clip.fadeInSeconds,
                                  origFadeOut: clip.fadeOutSeconds,
                                  origTrackId: track.id,
                                  preDragSnapshot: JSON.parse(JSON.stringify(project)),
                                };
                              }}
                              style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '6px', cursor: 'ew-resize' }}
                            />
                            <div
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                setSelectedClipId(clip.id);
                                dragStateRef.current = {
                                  mode: 'trim-right',
                                  clip,
                                  startX: e.clientX,
                                  startY: e.clientY,
                                  origStart: clip.startSeconds,
                                  origOffset: clip.offsetSeconds,
                                  origDuration: clip.durationSeconds,
                                  origFadeIn: clip.fadeInSeconds,
                                  origFadeOut: clip.fadeOutSeconds,
                                  origTrackId: track.id,
                                  preDragSnapshot: JSON.parse(JSON.stringify(project)),
                                };
                              }}
                              style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '6px', cursor: 'ew-resize' }}
                            />

                            {isClipSel && !isClipCollapsed && (
                              <>
                                <div
                                  onMouseDown={(e) => {
                                    e.stopPropagation();
                                    dragStateRef.current = {
                                      mode: 'fade-in',
                                      clip,
                                      startX: e.clientX,
                                      startY: e.clientY,
                                      origStart: clip.startSeconds,
                                      origOffset: clip.offsetSeconds,
                                      origDuration: clip.durationSeconds,
                                      origFadeIn: clip.fadeInSeconds,
                                      origFadeOut: clip.fadeOutSeconds,
                                      origTrackId: track.id,
                                      preDragSnapshot: JSON.parse(JSON.stringify(project)),
                                    };
                                  }}
                                  style={{ position: 'absolute', top: '18px', left: `${Math.min(widthPx * 0.45, clip.fadeInSeconds * pxPerSec)}px`, width: '10px', height: '10px', borderRadius: '50%', background: '#fff', cursor: 'ew-resize' }}
                                />
                                <div
                                  onMouseDown={(e) => {
                                    e.stopPropagation();
                                    dragStateRef.current = {
                                      mode: 'fade-out',
                                      clip,
                                      startX: e.clientX,
                                      startY: e.clientY,
                                      origStart: clip.startSeconds,
                                      origOffset: clip.offsetSeconds,
                                      origDuration: clip.durationSeconds,
                                      origFadeIn: clip.fadeInSeconds,
                                      origFadeOut: clip.fadeOutSeconds,
                                      origTrackId: track.id,
                                      preDragSnapshot: JSON.parse(JSON.stringify(project)),
                                    };
                                  }}
                                  style={{ position: 'absolute', top: '18px', right: `${Math.min(widthPx * 0.45, clip.fadeOutSeconds * pxPerSec)}px`, width: '10px', height: '10px', borderRadius: '50%', background: '#fff', cursor: 'ew-resize' }}
                                />
                              </>
                            )}
                          </div>
                        );
                      })}

                      {isRecording && track.armed && (
                        <div
                          ref={liveRecBoxRef}
                          style={{
                            position: 'absolute',
                            left: `${liveRecStartSec * pxPerSec}px`,
                            top: '6px',
                            bottom: '6px',
                            width: '4px',
                            background: 'rgba(239,68,68,0.25)',
                            border: '1px solid #ef4444',
                            borderRadius: '9px',
                            overflow: 'hidden',
                            pointerEvents: 'none',
                          }}
                        >
                          <div style={{ background: '#ef4444', fontSize: '10px', fontWeight: '700', padding: '2px 6px' }}>REC</div>
                          <canvas ref={liveRecCanvasRef} style={{ width: '100%', height: 'calc(100% - 16px)', display: 'block' }} />
                        </div>
                      )}

                      {/* Dedicated Multi-Parameter Automation Sub-Lane below clips (Click to add, Drag to move, Double-click to remove) */}
                      {isTrackAutoOpen && (() => {
                        const subH = 56;
                        const activeParam: AutomationParam = automationParamByTrack[track.id] || 'volume';
                        const meta = AUTO_PARAM_META[activeParam];
                        const allPts = track.automation || [];
                        const buildPath = (pKey: AutomationParam, ptsList: AutomationPoint[]) => {
                          const baseV = AUTO_PARAM_META[pKey].defaultFromTrack(track);
                          if (ptsList.length === 0) {
                            const y = valueToLaneY(pKey, baseV, subH).toFixed(1);
                            return `M 0 ${y} L ${timelineWidthPx} ${y}`;
                          }
                          return (
                            `M 0 ${valueToLaneY(pKey, getPointValue(ptsList[0]), subH).toFixed(1)} ` +
                            ptsList
                              .map((pt) => `L ${(pt.timeSec * pxPerSec).toFixed(1)} ${valueToLaneY(pKey, getPointValue(pt), subH).toFixed(1)}`)
                              .join(' ') +
                            ` L ${timelineWidthPx} ${valueToLaneY(pKey, getPointValue(ptsList[ptsList.length - 1]), subH).toFixed(1)}`
                          );
                        };
                        const activePtsIndexed = allPts
                          .map((pt, rawIdx) => ({ pt, rawIdx }))
                          .filter(({ pt }) => getPointParam(pt) === activeParam)
                          .sort((a, b) => a.pt.timeSec - b.pt.timeSec);

                        return (
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              const rect = e.currentTarget.getBoundingClientRect();
                              const clickX = Math.max(0, e.clientX - rect.left);
                              const clickY = e.clientY - rect.top;
                              const rawSec = clickX / pxPerSec;
                              const timeSec = Number(snapSecondsToGrid(rawSec, gridMetrics, project.snapToGrid).toFixed(3));
                              const val = laneYToValue(activeParam, clickY, subH);
                              const nextPts = [...allPts, makeAutomationPoint(activeParam, timeSec, val)].sort((a, b) => a.timeSec - b.timeSec);
                              patchTrack(track.id, { automation: nextPts });
                            }}
                            style={{
                              position: 'absolute',
                              left: 0,
                              right: 0,
                              top: '90px',
                              height: `${subH}px`,
                              borderTop: '1px solid #222222',
                              background: 'rgba(12,12,16,0.92)',
                              zIndex: 22,
                              cursor: 'crosshair',
                            }}
                          >
                            <svg width={timelineWidthPx} height={subH} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                              {/* Faint ghost lines for inactive automated params */}
                              {AUTO_PARAM_ORDER.filter((pk) => pk !== activeParam).map((pk) => {
                                const ghostPts = allPts
                                  .filter((pt) => getPointParam(pt) === pk)
                                  .sort((a, b) => a.timeSec - b.timeSec);
                                if (ghostPts.length === 0) return null;
                                return (
                                  <path
                                    key={pk}
                                    d={buildPath(pk, ghostPts)}
                                    fill="none"
                                    stroke={AUTO_PARAM_META[pk].color}
                                    strokeOpacity="0.28"
                                    strokeDasharray="3 3"
                                    strokeWidth="1.2"
                                  />
                                );
                              })}
                              {/* Active curve */}
                              <path
                                d={buildPath(activeParam, activePtsIndexed.map((x) => x.pt))}
                                fill="none"
                                stroke={meta.color}
                                strokeWidth="2"
                              />
                            </svg>

                            <div style={{
                              position: 'sticky',
                              left: '8px',
                              top: '4px',
                              display: 'inline-block',
                              padding: '1px 6px',
                              borderRadius: '4px',
                              background: 'rgba(10,10,14,0.82)',
                              border: `1px solid ${meta.color}44`,
                              fontSize: '9px',
                              fontWeight: '700',
                              color: meta.color,
                              pointerEvents: 'none',
                              zIndex: 25,
                            }}>
                              {meta.label}{autoHoverReadout?.trackId === track.id ? ` · ${autoHoverReadout.text}` : ''}
                            </div>

                            {activePtsIndexed.map(({ pt, rawIdx }) => {
                              const val = getPointValue(pt);
                              return (
                                <div
                                  key={`${activeParam}-${pt.timeSec}-${rawIdx}`}
                                  title={`${pt.timeSec.toFixed(2)}s · ${meta.formatValue(val)} (Drag to move · Double-click to delete)`}
                                  onMouseDown={(e) => {
                                    e.stopPropagation();
                                    const parentEl = e.currentTarget.parentElement;
                                    if (!parentEl) return;
                                    autoPointDragRef.current = {
                                      trackId: track.id,
                                      param: activeParam,
                                      laneRect: parentEl.getBoundingClientRect(),
                                      pointIndex: rawIdx,
                                      laneHeight: subH,
                                      preDragSnapshot: JSON.parse(JSON.stringify(project)),
                                    };
                                  }}
                                  onDoubleClick={(e) => {
                                    e.stopPropagation();
                                    const nextPts = allPts.filter((_, i) => i !== rawIdx);
                                    patchTrack(track.id, { automation: nextPts });
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                  style={{
                                    position: 'absolute',
                                    left: `${pt.timeSec * pxPerSec - 5}px`,
                                    top: `${valueToLaneY(activeParam, val, subH) - 5}px`,
                                    width: '10px',
                                    height: '10px',
                                    borderRadius: '50%',
                                    background: meta.color,
                                    border: '2px solid #070707',
                                    cursor: 'grab',
                                    zIndex: 26,
                                    boxShadow: `0 0 6px ${meta.color}66`,
                                  }}
                                />
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}

                {/* Playhead Needle driven via transform */}
                <div
                  ref={playheadNeedleRef}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: '2px',
                    transform: `translateX(${playheadSec * pxPerSec}px)`,
                    background: isRecording ? '#ef4444' : '#24CF5F',
                    pointerEvents: 'none',
                    zIndex: 30,
                    willChange: 'transform',
                  }}
                />
              </div>
            </div>
          </div>
          </div>

          {/* INTERACTIVE RESIZE HANDLE FOR BOTTOM FX RACK / CLIP / MIC DOCK */}
          <div
            onMouseDown={(e) => {
              if (e.button !== 0) return;
              e.preventDefault();
              window.getSelection()?.removeAllRanges();
              if (dockCollapsed) setDockCollapsed(false);
              dockResizeRef.current = { startY: e.clientY, startH: dockCollapsed ? 256 : dockHeight };
              setIsResizingDock(true);
            }}
            onDoubleClick={() => {
              setDockCollapsed(false);
              setDockHeight(256);
            }}
            title="Drag to resize FX Rack · Double-click to reset height"
            style={{
              height: '10px',
              flexShrink: 0,
              cursor: 'ns-resize',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              userSelect: 'none',
            }}
          >
            <div
              style={{
                width: isResizingDock ? '72px' : '46px',
                height: '3.5px',
                borderRadius: '999px',
                background: isResizingDock ? '#24CF5F' : '#2a2a2a',
                transition: 'width 0.15s ease, background-color 0.15s ease',
              }}
            />
          </div>

          {/* BOTTOM DOCK BENTO CARD: RESIZABLE FX RACK / CLIP EDITOR / MIC & AUTOPITCH */}
          <div className="vibba-squircle" style={{
            height: dockCollapsed ? '44px' : `${dockHeight}px`,
            flexShrink: 0,
            background: '#0f0f0f',
            border: '1px solid rgba(255,255,255,0.055)',
            borderRadius: '18px',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            transition: isResizingDock ? 'none' : 'height 0.16s cubic-bezier(0.16, 1, 0.3, 1)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 14px', background: '#131313', borderBottom: dockCollapsed ? 'none' : '1px solid rgba(255,255,255,0.05)', flexShrink: 0 }}>
              <div style={{ display: 'flex', gap: '4px', padding: '3px', background: '#070707', borderRadius: '12px' }}>
                {[
                  { id: 'fx', label: 'FX Rack' },
                  { id: 'clip', label: 'Pitch & Clip Editor' },
                  { id: 'input', label: 'Audio, Mic & Pitch' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setDockTab(t.id as any);
                      if (dockCollapsed) setDockCollapsed(false);
                    }}
                    style={{
                      padding: '5px 13px',
                      background: dockTab === t.id ? '#222222' : 'transparent',
                      border: 'none',
                      borderRadius: '9px',
                      color: dockTab === t.id ? '#fff' : '#a1a1aa',
                      fontSize: '12px',
                      fontWeight: dockTab === t.id ? '700' : '600',
                      cursor: 'pointer',
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {project.loopEnabled && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#eab308' }}>
                    <span>Loop Bars:</span>
                    <input type="number" min={1} value={project.loopStartBar} onChange={(e) => patchProject({ loopStartBar: Math.max(1, Number(e.target.value) || 1) }, true)} style={{ width: '44px', background: '#070707', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', color: '#fff', padding: '3px 5px', textAlign: 'center' }} />
                    <span>→</span>
                    <input type="number" min={2} value={project.loopEndBar} onChange={(e) => patchProject({ loopEndBar: Math.max(project.loopStartBar + 1, Number(e.target.value) || 5) }, true)} style={{ width: '44px', background: '#070707', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', color: '#fff', padding: '3px 5px', textAlign: 'center' }} />
                  </div>
                )}
                <button
                  onClick={() => setDockCollapsed((c) => !c)}
                  title={dockCollapsed ? 'Expand FX Rack' : 'Collapse FX Rack'}
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '8px',
                    background: '#1b1b1b',
                    border: 'none',
                    color: '#a1a1aa',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {dockCollapsed ? '⌃' : '⌄'}
                </button>
              </div>
            </div>

            {!dockCollapsed && (
            <div style={{ flex: 1, overflow: 'auto', padding: '10px 14px' }}>
              {dockTab === 'fx' && selectedTrack && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', height: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                    <select
                      value={selectedTrack.fxPresetName}
                      onChange={(e) => handleApplyPresetToTrack(selectedTrack, e.target.value)}
                      style={{ height: '32px', padding: '0 11px', background: '#1b1b1b', border: 'none', borderRadius: '10px', color: '#24CF5F', fontSize: '12px', fontWeight: '700' }}
                    >
                      <option value="None">Preset: None (Clean)</option>
                      {presets.map((p) => (
                        <option key={p.id} value={p.name}>{p.name} {p.author ? `(${p.author})` : ''}</option>
                      ))}
                    </select>

                    <button
                      onClick={() => {
                        setPresetNameInput(selectedTrack.fxPresetName !== 'None' ? `${selectedTrack.fxPresetName} Custom` : 'My Preset');
                        setShowSavePresetModal(true);
                      }}
                      style={{ height: '32px', padding: '0 13px', background: '#1b1b1b', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
                    >
                      Save Preset
                    </button>

                    <button
                      onClick={() => patchTrack(selectedTrack.id, { fxBypass: !selectedTrack.fxBypass })}
                      style={{
                        height: '32px',
                        padding: '0 13px',
                        background: selectedTrack.fxBypass ? '#ef4444' : '#1b1b1b',
                        border: 'none',
                        borderRadius: '10px',
                        color: '#fff',
                        fontSize: '12px',
                        fontWeight: '700',
                        cursor: 'pointer',
                      }}
                    >
                      {selectedTrack.fxBypass ? 'Bypassed' : 'FX Active'}
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#aaa' }}>
                      <span>Blend</span>
                      <RotaryKnob
                        value={selectedTrack.fxBlend}
                        min={0}
                        max={100}
                        step={1}
                        defaultValue={100}
                        size={26}
                        accentColor="#24CF5F"
                        title={`FX Blend: ${selectedTrack.fxBlend}%`}
                        onChange={(val) => patchTrack(selectedTrack.id, { fxBlend: Math.round(val) }, true)}
                      />
                      <span style={{ minWidth: '30px', fontVariantNumeric: 'tabular-nums' }}>{selectedTrack.fxBlend}%</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#aaa' }}>
                      <span>Reverb</span>
                      <RotaryKnob
                        value={selectedTrack.reverbSend}
                        min={0}
                        max={100}
                        step={1}
                        defaultValue={0}
                        size={26}
                        accentColor="#14b8a6"
                        title={`Reverb Send: ${selectedTrack.reverbSend}%`}
                        onChange={(val) => patchTrack(selectedTrack.id, { reverbSend: Math.round(val) }, true)}
                      />
                      <span style={{ minWidth: '30px', fontVariantNumeric: 'tabular-nums' }}>{selectedTrack.reverbSend}%</span>
                    </div>

                    <div style={{ position: 'relative' }}>
                      <button
                        onClick={(e) => {
                          if (addFxMenuPos) {
                            setAddFxMenuPos(null);
                          } else {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setAddFxMenuPos({
                              left: Math.min(rect.left, window.innerWidth - 220),
                              bottom: window.innerHeight - rect.top + 6,
                            });
                          }
                        }}
                        style={{ height: '32px', padding: '0 14px', background: '#1b1b1b', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
                      >
                        + Add Effect
                      </button>
                    </div>
                  </div>

                  {/* FX Trays: crisp borders ONLY, transparent background (no opaque card fill) */}
                  <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', flex: 1, paddingBottom: '4px' }}>
                    {selectedTrack.fxChain.length === 0 ? (
                      <div style={{ color: '#666', fontSize: '13px', display: 'flex', alignItems: 'center', padding: '0 16px' }}>
                        Empty FX chain — select a preset or click <strong style={{ color: '#fff', marginLeft: '4px' }}>+ Add Effect</strong>.
                      </div>
                    ) : (
                      selectedTrack.fxChain.map((mod, idx) => (
                        <div
                          key={mod.id}
                          className="vibba-squircle"
                          style={{
                            minWidth: mod.type === 'graphic-eq' ? '300px' : '226px',
                            background: 'transparent',
                            border: mod.enabled ? '1px solid rgba(255,255,255,0.12)' : '1px solid rgba(255,255,255,0.05)',
                            borderRadius: '16px',
                            padding: '10px 13px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '7px',
                            opacity: mod.enabled ? 1 : 0.45,
                            flexShrink: 0,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', borderBottom: '1px solid #222', paddingBottom: '5px' }}>
                            <button
                              onClick={() => {
                                const next = selectedTrack.fxChain.map((m) => (m.id === mod.id ? { ...m, enabled: !m.enabled } : m));
                                patchTrack(selectedTrack.id, { fxChain: next });
                              }}
                              style={{ width: '9px', height: '9px', borderRadius: '50%', border: 'none', background: mod.enabled ? '#24CF5F' : '#444', cursor: 'pointer', flexShrink: 0 }}
                            />
                            <span style={{ fontSize: '11px', fontWeight: '700', flex: 1, whiteSpace: 'nowrap' }}>{mod.label}</span>
                            <button disabled={idx === 0} onClick={() => { const copy = [...selectedTrack.fxChain]; [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]]; patchTrack(selectedTrack.id, { fxChain: copy }); }} style={{ background: 'none', border: 'none', color: idx === 0 ? '#333' : '#888', cursor: 'pointer', fontSize: '12px' }}>‹</button>
                            <button disabled={idx === selectedTrack.fxChain.length - 1} onClick={() => { const copy = [...selectedTrack.fxChain]; [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]]; patchTrack(selectedTrack.id, { fxChain: copy }); }} style={{ background: 'none', border: 'none', color: idx === selectedTrack.fxChain.length - 1 ? '#333' : '#888', cursor: 'pointer', fontSize: '12px' }}>›</button>
                            <button onClick={() => { const next = selectedTrack.fxChain.filter((m) => m.id !== mod.id); patchTrack(selectedTrack.id, { fxChain: next }); }} style={{ background: 'none', border: 'none', color: '#666', cursor: 'pointer', fontSize: '13px' }}>×</button>
                          </div>

                          {mod.type === 'graphic-eq' ? (
                            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '6px', flex: 1, paddingTop: '2px' }}>
                              {GRAPHIC_EQ_BANDS.map((band) => {
                                const val = Number(mod.params[band.key] ?? 0);
                                return (
                                  <div key={band.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px', flex: 1 }}>
                                    <span style={{ fontSize: '9px', color: val > 0 ? '#24CF5F' : '#999', fontVariantNumeric: 'tabular-nums' }}>
                                      {val > 0 ? `+${val.toFixed(0)}` : val.toFixed(0)}
                                    </span>
                                    <input
                                      type="range"
                                      className="vibba-vslider"
                                      min={-15}
                                      max={15}
                                      step={0.5}
                                      value={val}
                                      onChange={(e) => {
                                        const nextVal = Number(e.target.value);
                                        const nextChain = selectedTrack.fxChain.map((m) =>
                                          m.id === mod.id ? { ...m, params: { ...m.params, [band.key]: nextVal } } : m
                                        );
                                        patchTrack(selectedTrack.id, { fxChain: nextChain }, true, {
                                          modId: mod.id,
                                          paramKey: band.key,
                                          value: nextVal,
                                        });
                                      }}
                                    />
                                    <span style={{ fontSize: '9px', color: '#777' }}>{band.label}</span>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div style={{
                              display: 'grid',
                              gridTemplateColumns: Object.keys(mod.params).length <= 3 ? 'repeat(3, 1fr)' : 'repeat(3, minmax(56px, 1fr))',
                              gap: '8px 6px',
                              alignItems: 'center',
                              justifyItems: 'center',
                              overflowY: 'auto',
                              paddingTop: '2px',
                            }}>
                              {Object.entries(mod.params).map(([key, val]) => {
                                const meta = PARAM_RANGES[key] || { label: key, min: -24, max: 24, step: 0.5, unit: '' };
                                const isBipolar = meta.min < 0 && meta.max > 0;
                                return (
                                  <div key={key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                                    <RotaryKnob
                                      value={Number(val)}
                                      min={meta.min}
                                      max={meta.max}
                                      step={meta.step}
                                      defaultValue={0}
                                      bipolar={isBipolar}
                                      size={34}
                                      accentColor={resolveTrackColor(selectedTrack.color, selectedTrack.trackType)}
                                      title={`${meta.label}: ${formatParamValue(val, meta.unit)}`}
                                      onChange={(nextVal) => {
                                        const nextChain = selectedTrack.fxChain.map((m) =>
                                          m.id === mod.id ? { ...m, params: { ...m.params, [key]: nextVal } } : m
                                        );
                                        patchTrack(selectedTrack.id, { fxChain: nextChain }, true, {
                                          modId: mod.id,
                                          paramKey: key,
                                          value: nextVal,
                                        });
                                      }}
                                    />
                                    <span style={{ fontSize: '9px', color: '#888', lineHeight: 1.1 }}>{meta.label}</span>
                                    <span style={{ fontSize: '9px', color: '#e4e4e7', fontVariantNumeric: 'tabular-nums', lineHeight: 1.1 }}>
                                      {formatParamValue(val, meta.unit)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {dockTab === 'clip' && (
                selectedClip ? (() => {
                  const clipTrack = project.tracks.find((t) => t.id === selectedClip.trackId);
                  const accent = resolveTrackColor(clipTrack?.color, clipTrack?.trackType);
                  const pitchLabel =
                    selectedClip.pitchSemitones === 0
                      ? '0 st'
                      : `${selectedClip.pitchSemitones > 0 ? '+' : ''}${selectedClip.pitchSemitones} st`;
                  return (
                    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(250px, 1.15fr) minmax(260px, 1.25fr) minmax(220px, 1fr)', gap: '12px', alignItems: 'stretch' }}>
                      {/* Col 1: Pitch Shift & Time Stretch */}
                      <div className="vibba-squircle" style={{ border: '1px solid rgba(255,255,255,0.09)', background: '#111111', padding: '11px 14px', borderRadius: '14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '11px', fontWeight: '700', color: '#e4e4e7', letterSpacing: '0.04em' }}>PITCH & TIME ENGINE</span>
                          <span style={{ fontSize: '10px', color: accent, fontWeight: '700' }}>
                            {clipTrack?.name || 'Clip'}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', gap: '14px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <button
                                onClick={() => patchClip(selectedClip.id, { pitchSemitones: Math.max(-12, selectedClip.pitchSemitones - 1) })}
                                style={{ width: '26px', height: '26px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: '#181818', color: '#fff', fontSize: '13px', fontWeight: '700', cursor: 'pointer' }}
                              >
                                −
                              </button>
                              <RotaryKnob
                                value={selectedClip.pitchSemitones}
                                min={-12}
                                max={12}
                                step={1}
                                defaultValue={0}
                                bipolar
                                size={44}
                                accentColor={accent}
                                title={`Pitch Shift: ${pitchLabel} (Double-click resets)`}
                                onChange={(v) => patchClip(selectedClip.id, { pitchSemitones: Math.round(v) }, true)}
                              />
                              <button
                                onClick={() => patchClip(selectedClip.id, { pitchSemitones: Math.min(12, selectedClip.pitchSemitones + 1) })}
                                style={{ width: '26px', height: '26px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: '#181818', color: '#fff', fontSize: '13px', fontWeight: '700', cursor: 'pointer' }}
                              >
                                +
                              </button>
                            </div>
                            <span style={{ fontSize: '10px', color: '#888' }}>Pitch ({pitchLabel})</span>
                            <div style={{ display: 'flex', gap: '4px' }}>
                              {[-12, 0, 12].map((st) => (
                                <button
                                  key={st}
                                  onClick={() => patchClip(selectedClip.id, { pitchSemitones: st })}
                                  style={{
                                    padding: '3px 7px',
                                    borderRadius: '7px',
                                    border: selectedClip.pitchSemitones === st ? `1px solid ${accent}` : '1px solid rgba(255,255,255,0.09)',
                                    background: selectedClip.pitchSemitones === st ? `${accent}22` : '#181818',
                                    color: selectedClip.pitchSemitones === st ? accent : '#a1a1aa',
                                    fontSize: '9px',
                                    fontWeight: '700',
                                    cursor: 'pointer',
                                  }}
                                >
                                  {st === 0 ? 'Reset' : `${st > 0 ? '+' : ''}${st}`}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div style={{ width: '1px', height: '72px', background: 'rgba(255,255,255,0.07)' }} />

                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                            <RotaryKnob
                              value={selectedClip.playbackRate}
                              min={0.5}
                              max={2.0}
                              step={0.05}
                              defaultValue={1.0}
                              size={44}
                              accentColor={accent}
                              title={`Playback Speed: ${selectedClip.playbackRate.toFixed(2)}x (Double-click resets)`}
                              onChange={(v) => patchClip(selectedClip.id, { playbackRate: Number(v.toFixed(2)) }, true)}
                            />
                            <span style={{ fontSize: '10px', color: '#888' }}>Speed ({selectedClip.playbackRate.toFixed(2)}x)</span>
                            <div style={{ display: 'flex', gap: '4px' }}>
                              {[0.5, 1.0, 1.5, 2.0].map((spd) => (
                                <button
                                  key={spd}
                                  onClick={() => patchClip(selectedClip.id, { playbackRate: spd })}
                                  style={{
                                    padding: '3px 7px',
                                    borderRadius: '7px',
                                    border: Math.abs(selectedClip.playbackRate - spd) < 0.02 ? `1px solid ${accent}` : '1px solid rgba(255,255,255,0.09)',
                                    background: Math.abs(selectedClip.playbackRate - spd) < 0.02 ? `${accent}22` : '#181818',
                                    color: Math.abs(selectedClip.playbackRate - spd) < 0.02 ? accent : '#a1a1aa',
                                    fontSize: '9px',
                                    fontWeight: '700',
                                    cursor: 'pointer',
                                  }}
                                >
                                  {spd}x
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Col 2: Gain & Fade Envelope */}
                      <div className="vibba-squircle" style={{ border: '1px solid rgba(255,255,255,0.09)', background: '#111111', padding: '11px 14px', borderRadius: '14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '11px', fontWeight: '700', color: '#e4e4e7', letterSpacing: '0.04em' }}>GAIN & FADE ENVELOPE</span>
                          <span style={{ fontSize: '10px', color: '#71717a', fontVariantNumeric: 'tabular-nums' }}>
                            {selectedClip.startSeconds.toFixed(1)}s → {(selectedClip.startSeconds + selectedClip.durationSeconds).toFixed(1)}s
                          </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                            <RotaryKnob
                              value={selectedClip.gainDb}
                              min={-24}
                              max={12}
                              step={0.5}
                              defaultValue={0}
                              bipolar
                              size={42}
                              accentColor={accent}
                              onChange={(v) => patchClip(selectedClip.id, { gainDb: v }, true)}
                            />
                            <span style={{ fontSize: '10px', color: '#888' }}>Gain</span>
                            <span style={{ fontSize: '11px', fontWeight: '700', fontVariantNumeric: 'tabular-nums' }}>
                              {selectedClip.gainDb >= 0 ? `+${selectedClip.gainDb}` : selectedClip.gainDb} dB
                            </span>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                            <RotaryKnob
                              value={selectedClip.fadeInSeconds}
                              min={0}
                              max={5}
                              step={0.1}
                              defaultValue={0}
                              size={42}
                              accentColor={accent}
                              onChange={(v) => patchClip(selectedClip.id, { fadeInSeconds: Number(v.toFixed(1)) }, true)}
                            />
                            <span style={{ fontSize: '10px', color: '#888' }}>Fade In</span>
                            <span style={{ fontSize: '11px', fontWeight: '700', fontVariantNumeric: 'tabular-nums' }}>{selectedClip.fadeInSeconds.toFixed(1)}s</span>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                            <RotaryKnob
                              value={selectedClip.fadeOutSeconds}
                              min={0}
                              max={5}
                              step={0.1}
                              defaultValue={0}
                              size={42}
                              accentColor={accent}
                              onChange={(v) => patchClip(selectedClip.id, { fadeOutSeconds: Number(v.toFixed(1)) }, true)}
                            />
                            <span style={{ fontSize: '10px', color: '#888' }}>Fade Out</span>
                            <span style={{ fontSize: '11px', fontWeight: '700', fontVariantNumeric: 'tabular-nums' }}>{selectedClip.fadeOutSeconds.toFixed(1)}s</span>
                          </div>
                        </div>
                      </div>

                      {/* Col 3: Clip DSP Actions */}
                      <div className="vibba-squircle" style={{ border: '1px solid rgba(255,255,255,0.09)', background: '#111111', padding: '11px 12px', borderRadius: '14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ fontSize: '11px', fontWeight: '700', color: '#e4e4e7', letterSpacing: '0.04em' }}>REGION DSP & ACTIONS</span>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                          <button onClick={() => handleNormalizeClip(selectedClip)} style={{ padding: '7px 6px', background: '#181818', color: '#fff', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '9px', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}>Normalize</button>
                          <button onClick={() => handleDenoiseClip(selectedClip)} style={{ padding: '7px 6px', background: '#181818', color: '#fff', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '9px', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}>Denoise</button>
                          <button onClick={() => handleAnalyzeClip(selectedClip)} style={{ padding: '7px 6px', background: 'rgba(36,207,95,0.1)', color: '#24CF5F', border: '1px solid rgba(36,207,95,0.35)', borderRadius: '9px', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>Analyze</button>
                          <button onClick={() => patchClip(selectedClip.id, { reversed: !selectedClip.reversed })} style={{ padding: '7px 6px', background: selectedClip.reversed ? '#262626' : '#181818', color: selectedClip.reversed ? '#24CF5F' : '#fff', border: selectedClip.reversed ? '1px solid rgba(36,207,95,0.45)' : '1px solid rgba(255,255,255,0.09)', borderRadius: '9px', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>Reverse</button>
                          <button onClick={() => patchClip(selectedClip.id, { muted: !selectedClip.muted })} style={{ padding: '7px 6px', background: selectedClip.muted ? '#eab308' : '#181818', color: selectedClip.muted ? '#000' : '#fff', border: selectedClip.muted ? '1px solid #eab308' : '1px solid rgba(255,255,255,0.09)', borderRadius: '9px', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>{selectedClip.muted ? 'Unmute' : 'Mute'}</button>
                          <button onClick={() => handleExportClipWav(selectedClip)} style={{ padding: '7px 6px', background: '#181818', color: '#fff', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '9px', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}>Export WAV</button>
                          <button onClick={handleSplitSelectedClip} style={{ padding: '7px 6px', background: '#181818', color: '#fff', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '9px', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}>Slice</button>
                          <button onClick={() => handleDuplicateSelectedClip()} style={{ padding: '7px 6px', background: '#181818', color: '#fff', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '9px', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}>Duplicate</button>
                          <button onClick={() => handleDeleteSelectedClip()} style={{ padding: '7px 6px', background: 'rgba(248,113,113,0.1)', color: '#f87171', border: '1px solid rgba(248,113,113,0.35)', borderRadius: '9px', fontSize: '11px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><TrashIcon size={13} color="#f87171" /></button>
                          <button onClick={() => handleGlitchChopClip(selectedClip, 'repeat-2x')} style={{ padding: '7px 4px', background: 'rgba(192,132,252,0.12)', color: '#c084fc', border: '1px solid rgba(192,132,252,0.35)', borderRadius: '9px', fontSize: '10px', fontWeight: '700', cursor: 'pointer' }}>Fimi 2x Rpt</button>
                          <button onClick={() => handleGlitchChopClip(selectedClip, 'reverse-glitch')} style={{ padding: '7px 4px', background: 'rgba(192,132,252,0.12)', color: '#c084fc', border: '1px solid rgba(192,132,252,0.35)', borderRadius: '9px', fontSize: '10px', fontWeight: '700', cursor: 'pointer' }}>Rev Glitch</button>
                          <button onClick={() => handleGlitchChopClip(selectedClip, 'stutter-16th')} style={{ padding: '7px 4px', background: 'rgba(192,132,252,0.12)', color: '#c084fc', border: '1px solid rgba(192,132,252,0.35)', borderRadius: '9px', fontSize: '10px', fontWeight: '700', cursor: 'pointer' }}>1/16 Stutter</button>
                        </div>
                      </div>
                    </div>
                  );
                })() : (
                  <div style={{ color: '#666', fontSize: '13px', textAlign: 'center', paddingTop: '48px' }}>
                    Click any audio clip on the timeline to edit Pitch Shift, Speed, Gain, Fades, Denoise, or Reverse.
                  </div>
                )
              )}

              {dockTab === 'input' && selectedTrack && (() => {
                const activeScale = getScaleNotes(project.musicalKey);
                const ctxInfo = micCtxInfo;
                const routingTrack =
                  selectedTrack.trackType === 'beat' && armedTrack ? armedTrack : selectedTrack;
                const statusBadge =
                  micStatus === 'denied' || micStatus === 'error'
                    ? { label: 'BLOCKED', color: '#ef4444', bg: 'rgba(239,68,68,0.14)' }
                    : micStatus === 'suspended'
                    ? { label: 'CLICK TO WAKE AUDIO', color: '#eab308', bg: 'rgba(234,179,8,0.14)' }
                    : micStatus === 'live' && ctxInfo.micOpen
                    ? ctxInfo.wrapDetected
                      ? { label: 'OVERFLOW GUARDED', color: '#f59e0b', bg: 'rgba(245,158,11,0.14)' }
                      : { label: ctxInfo.micMuted ? 'HW MUTED' : 'LIVE', color: ctxInfo.micMuted ? '#eab308' : '#24CF5F', bg: ctxInfo.micMuted ? 'rgba(234,179,8,0.14)' : 'rgba(36,207,95,0.14)' }
                    : micStatus === 'opening'
                    ? { label: 'CONNECTING…', color: '#38bdf8', bg: 'rgba(56,189,248,0.14)' }
                    : { label: 'STANDBY', color: '#71717a', bg: '#181818' };

                return (
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(270px, 1.15fr) minmax(260px, 1.1fr) minmax(240px, 1fr)', gap: '12px', alignItems: 'stretch' }}>
                    {/* Col 1: Hardware Audio Input & Output Routing */}
                    <div className="vibba-squircle" style={{ border: '1px solid rgba(255,255,255,0.09)', background: '#111111', padding: '11px 14px', borderRadius: '14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '11px', fontWeight: '700', color: '#e4e4e7', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <MicIcon size={13} color="#ef4444" />
                          AUDIO I/O ROUTING
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <button
                            onClick={() => void openAndSyncMic(selectedDeviceId || undefined, activeMonitorTrack)}
                            title={ctxInfo.micLabel || 'Click to activate/refresh microphone routing'}
                            style={{
                              fontSize: '9px',
                              fontWeight: '800',
                              padding: '3px 8px',
                              borderRadius: '7px',
                              border: `1px solid ${statusBadge.color}55`,
                              background: statusBadge.bg,
                              color: statusBadge.color,
                              cursor: 'pointer',
                            }}
                          >
                            {statusBadge.label}
                          </button>
                          <span style={{ fontSize: '10px', color: '#71717a', fontVariantNumeric: 'tabular-nums' }}>
                            {(ctxInfo.sampleRate / 1000).toFixed(1)} kHz{ctxInfo.baseLatencyMs > 0 ? ` · ${ctxInfo.baseLatencyMs}ms` : ''}
                          </span>
                          <button onClick={() => { void refreshDevices(); void openAndSyncMic(selectedDeviceId || undefined, activeMonitorTrack); }} style={{ background: '#181818', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '7px', color: '#d4d4d8', fontSize: '10px', fontWeight: '600', padding: '3px 8px', cursor: 'pointer' }}>Refresh</button>
                        </div>
                      </div>

                      {micError && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '6px 9px', borderRadius: '9px', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', fontSize: '10px', color: '#fca5a5' }}>
                          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={micError}>{micError}</span>
                          {micStatus === 'denied' && window.vibba?.studioOpenMicPrivacySettings && (
                            <button
                              onClick={() => void window.vibba.studioOpenMicPrivacySettings()}
                              style={{ padding: '3px 8px', borderRadius: '7px', border: 'none', background: '#ef4444', color: '#fff', fontSize: '9px', fontWeight: '700', cursor: 'pointer', flexShrink: 0 }}
                            >
                              System Mic Settings
                            </button>
                          )}
                        </div>
                      )}

                      <div style={{ display: 'grid', gridTemplateColumns: '52px 1fr', gap: '6px 8px', alignItems: 'center' }}>
                        <span style={{ fontSize: '10px', color: '#888', fontWeight: '600' }}>Input</span>
                        <select
                          value={selectedDeviceId}
                          onChange={async (e) => {
                            const nextIn = e.target.value;
                            await engineRef.current.resumeContext();
                            localStorage.setItem('vibba_studio_input_id', nextIn);
                            setSelectedDeviceId(nextIn);
                          }}
                          style={{ padding: '6px 8px', background: '#090909', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '9px', color: '#fff', fontSize: '11px' }}
                        >
                          {audioDevices.length === 0 && <option value="">Default System Microphone</option>}
                          {audioDevices.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Input ${i + 1}`}</option>)}
                        </select>

                        <span style={{ fontSize: '10px', color: '#888', fontWeight: '600' }}>Output</span>
                        <select
                          value={selectedOutputId}
                          onChange={async (e) => {
                            const nextOut = e.target.value;
                            setSelectedOutputId(nextOut);
                            if (nextOut) localStorage.setItem('vibba_studio_output_id', nextOut);
                            else localStorage.removeItem('vibba_studio_output_id');
                            try {
                              await engineRef.current.setOutputDevice(nextOut);
                              const label = outputDevices.find((o) => o.deviceId === nextOut)?.label || 'Default Output';
                              flashBanner(`Output routed to ${label}`);
                            } catch (err: any) {
                              flashBanner(`Output switch error: ${err.message}`);
                            }
                          }}
                          style={{ padding: '6px 8px', background: '#090909', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '9px', color: '#fff', fontSize: '11px' }}
                        >
                          <option value="">Default System Output</option>
                          {outputDevices.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Output ${i + 1}`}</option>)}
                        </select>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '10px', color: '#888', width: '44px' }}>Level</span>
                        <div style={{ flex: 1, height: '8px', background: '#090909', borderRadius: '5px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.08)' }}>
                          <div ref={inputMeterFillRef} style={{ width: '0%', height: '100%', backgroundColor: '#24CF5F' }} />
                        </div>
                        <span ref={inputDbRef} style={{ fontSize: '10px', color: '#a1a1aa', minWidth: '46px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>-∞ dB</span>
                        <span ref={inputClipLedRef} style={{ fontSize: '9px', fontWeight: '800', padding: '2px 6px', borderRadius: '5px', background: '#1e1e1e', color: '#52525b' }}>CLIP</span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10px', color: '#888' }}>
                        <span style={{ width: '58px' }}>In Gain</span>
                        <input
                          type="range"
                          min={-18}
                          max={6}
                          step={0.5}
                          value={inputGainDb}
                          onChange={(e) => {
                            const next = Number(e.target.value);
                            setInputGainDb(next);
                            localStorage.setItem('vibba_studio_input_gain_db', String(next));
                            engineRef.current.setInputGainDb(next);
                          }}
                          style={{ flex: 1 }}
                        />
                        <span style={{ minWidth: '42px', textAlign: 'right', color: inputGainDb < 0 ? '#24CF5F' : '#ccc', fontVariantNumeric: 'tabular-nums' }}>
                          {inputGainDb > 0 ? `+${inputGainDb}` : inputGainDb} dB
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10px', color: '#888' }}>
                        <span style={{ width: '58px' }}>Rec Trim</span>
                        <input
                          type="range"
                          min={0}
                          max={200}
                          step={5}
                          value={project.inputLatencyMs || 0}
                          onChange={(e) => patchProject({ inputLatencyMs: Number(e.target.value) }, true)}
                          style={{ flex: 1 }}
                        />
                        <span style={{ minWidth: '38px', textAlign: 'right', color: '#ccc', fontVariantNumeric: 'tabular-nums' }}>{project.inputLatencyMs || 0} ms</span>
                      </div>

                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          onClick={async () => {
                            await engineRef.current.resumeContext();
                            const nextArm = !routingTrack.armed;
                            for (const t of project.tracks) {
                              if (t.id !== routingTrack.id && t.armed) await patchTrack(t.id, { armed: false }, true);
                            }
                            await patchTrack(routingTrack.id, { armed: nextArm }, true);
                          }}
                          style={{ flex: 1, padding: '8px', background: routingTrack.armed ? '#ef4444' : '#181818', border: routingTrack.armed ? '1px solid #ef4444' : '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', fontSize: '11px', fontWeight: '700', cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                          title={`Arm ${routingTrack.name} for recording`}
                        >
                          {routingTrack.armed ? `Armed: ${routingTrack.name}` : `Arm ${routingTrack.name}`}
                        </button>
                        <button
                          onClick={async () => {
                            await engineRef.current.resumeContext();
                            await patchTrack(routingTrack.id, { monitoring: !routingTrack.monitoring }, true);
                          }}
                          style={{ flex: 1, padding: '8px', background: routingTrack.monitoring ? '#262626' : '#181818', border: routingTrack.monitoring ? '1px solid rgba(36,207,95,0.45)' : '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: routingTrack.monitoring ? '#24CF5F' : '#fff', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}
                          title={`Toggle live input monitoring on ${routingTrack.name}`}
                        >
                          {routingTrack.monitoring ? 'Monitoring ON' : 'Monitoring OFF'}
                        </button>
                      </div>
                    </div>

                    {/* Col 2: Strobe Chromatic Tuner & Musical Scale Map */}
                    <div className="vibba-squircle" style={{ border: '1px solid rgba(255,255,255,0.09)', background: '#111111', padding: '11px 14px', borderRadius: '14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '11px', fontWeight: '700', color: '#e4e4e7', letterSpacing: '0.04em' }}>CHROMATIC TUNER</span>
                        <span ref={tunerKeyBadgeRef} style={{ fontSize: '9px', fontWeight: '800', padding: '2px 7px', borderRadius: '999px', border: '1px solid #272727', color: '#71717a' }}>
                          LISTENING
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                        <div ref={tunerNoteRef} style={{ fontSize: '30px', fontWeight: '800', color: '#52525b', minWidth: '58px', lineHeight: 1 }}>--</div>
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <div style={{ position: 'relative', height: '14px', background: '#131313', borderRadius: '7px', border: '1px solid #272727', overflow: 'hidden' }}>
                            {/* Center green in-tune window */}
                            <div style={{ position: 'absolute', left: '42%', width: '16%', top: 0, bottom: 0, background: 'rgba(36,207,95,0.16)', borderLeft: '1px solid rgba(36,207,95,0.35)', borderRight: '1px solid rgba(36,207,95,0.35)' }} />
                            <div ref={tunerNeedleRef} style={{ position: 'absolute', left: '50%', top: '2px', bottom: '2px', width: '4px', marginLeft: '-2px', borderRadius: '2px', background: '#3f3f3f', transition: 'left 60ms linear' }} />
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', color: '#71717a', fontVariantNumeric: 'tabular-nums' }}>
                            <span>-50¢</span>
                            <span ref={tunerCentsRef} style={{ color: '#e4e4e7', fontWeight: '700' }}>0¢</span>
                            <span ref={tunerHzRef}>-- Hz</span>
                            <span>+50¢</span>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', color: '#71717a' }}>
                          <span>Scale Notes ({project.musicalKey})</span>
                          <span>Diatonic</span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '2px' }}>
                          {CHROMATIC_NOTES.map((n) => {
                            const inScale = activeScale.has(n);
                            return (
                              <div
                                key={n}
                                style={{
                                  textAlign: 'center',
                                  padding: '4px 0',
                                  borderRadius: '3px',
                                  fontSize: '9px',
                                  fontWeight: inScale ? '700' : '500',
                                  background: inScale ? 'rgba(36,207,95,0.16)' : '#131313',
                                  border: inScale ? '1px solid rgba(36,207,95,0.45)' : '1px solid #222222',
                                  color: inScale ? '#24CF5F' : '#52525b',
                                }}
                              >
                                {n}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Col 3: Scale-Locked AutoTune, Formant & Doubler Style Engine */}
                    {(() => {
                      const atCfg = resolveAutoTuneStyleConfig(selectedTrack);
                      return (
                        <div className="vibba-squircle" style={{ border: '1px solid rgba(255,255,255,0.09)', background: '#111111', padding: '11px 14px', borderRadius: '14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '7px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ fontSize: '11px', fontWeight: '700', color: '#e4e4e7', letterSpacing: '0.04em' }}>AUTOTUNE</span>
                              <span style={{ fontSize: '9px', color: '#24CF5F', fontWeight: '700', background: 'rgba(36,207,95,0.12)', border: '1px solid rgba(36,207,95,0.35)', padding: '1px 6px', borderRadius: '6px' }}>
                                {project.musicalKey}
                              </span>
                            </div>
                            <button
                              onClick={() => patchTrack(selectedTrack.id, { autopitchEnabled: !selectedTrack.autopitchEnabled })}
                              style={{ padding: '4px 10px', background: selectedTrack.autopitchEnabled ? '#262626' : '#181818', border: selectedTrack.autopitchEnabled ? '1px solid rgba(36,207,95,0.45)' : '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: selectedTrack.autopitchEnabled ? '#24CF5F' : '#fff', fontSize: '10px', fontWeight: '700', cursor: 'pointer' }}
                            >
                              {selectedTrack.autopitchEnabled ? 'Active' : 'Bypassed'}
                            </button>
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                            {AUTOTUNE_STYLES.map((st) => {
                              const active = atCfg.preset.id === st.id;
                              return (
                                <button
                                  key={st.id}
                                  title={st.desc}
                                  onClick={() =>
                                    patchTrack(selectedTrack.id, {
                                      autopitchEnabled: true,
                                      autopitchStyle: st.id,
                                      autopitchRetuneMs: st.retuneMs,
                                      autopitchFormant: st.formantSt,
                                      autopitchHumanize: st.humanizePct,
                                      autopitchAmount: st.amountPct,
                                    })
                                  }
                                  style={{
                                    padding: '5px 5px',
                                    borderRadius: '8px',
                                    border: active ? '1px solid #24CF5F' : '1px solid rgba(255,255,255,0.09)',
                                    background: active ? 'rgba(36,207,95,0.16)' : '#181818',
                                    color: active ? '#24CF5F' : '#a1a1aa',
                                    fontSize: '9.5px',
                                    fontWeight: active ? '700' : '500',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                  }}
                                >
                                  {st.label}
                                </button>
                              );
                            })}
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', gap: '6px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                              <RotaryKnob
                                value={atCfg.retuneMs}
                                min={0}
                                max={60}
                                step={1}
                                defaultValue={atCfg.preset.retuneMs}
                                size={32}
                                accentColor="#24CF5F"
                                title="Retune Speed (0ms = hard Carti snap)"
                                onChange={(val) => patchTrack(selectedTrack.id, { autopitchRetuneMs: Math.round(val) }, true)}
                              />
                              <span style={{ fontSize: '9px', color: '#888' }}>Retune {Math.round(atCfg.retuneMs)}ms</span>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                              <RotaryKnob
                                value={atCfg.formantSt}
                                min={-4}
                                max={4}
                                step={0.5}
                                defaultValue={0}
                                bipolar
                                size={32}
                                accentColor="#38bdf8"
                                title="Formant Throat Shift (-4 Deep Carti / +4 Baby Voice)"
                                onChange={(val) => patchTrack(selectedTrack.id, { autopitchFormant: Number(val.toFixed(1)) }, true)}
                              />
                              <span style={{ fontSize: '9px', color: '#888' }}>
                                Throat {atCfg.formantSt >= 0 ? `+${atCfg.formantSt}` : atCfg.formantSt}
                              </span>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                              <RotaryKnob
                                value={atCfg.amountPct}
                                min={0}
                                max={100}
                                step={1}
                                defaultValue={90}
                                size={32}
                                accentColor="#eab308"
                                title="AutoTune Blend + Stereo Doubler Amount"
                                onChange={(val) => patchTrack(selectedTrack.id, { autopitchAmount: Math.round(val) }, true)}
                              />
                              <span style={{ fontSize: '9px', color: '#888' }}>Tune {Math.round(atCfg.amountPct)}%</span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })()}
            </div>
            )}
          </div>
        </div>

        {/* RIGHT BANDLAB-STYLE DRAWER BENTO CARD: FULL-HEIGHT LYRICS TELEPROMPTER */}
        {showLyricsDrawer && (
          <div className="vibba-squircle" style={{
            width: '356px',
            flexShrink: 0,
            background: '#0f0f0f',
            border: '1px solid rgba(255,255,255,0.055)',
            borderRadius: '18px',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            overflow: 'hidden',
          }}>
            <div style={{ padding: '11px 12px', borderBottom: '1px solid rgba(255,255,255,0.05)', background: '#131313', display: 'flex', flexDirection: 'column', gap: '9px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '13px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px', color: '#fff' }}>
                  <MicIcon size={14} color="#24CF5F" />
                  Lyrics
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <button onClick={() => setLyricsFontSize((s) => Math.max(13, s - 2))} style={{ padding: '4px 9px', background: '#1b1b1b', border: 'none', borderRadius: '8px', color: '#d4d4d8', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}>A-</button>
                  <button onClick={() => setLyricsFontSize((s) => Math.min(28, s + 2))} style={{ padding: '4px 9px', background: '#1b1b1b', border: 'none', borderRadius: '8px', color: '#d4d4d8', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}>A+</button>
                  <button onClick={() => setShowLyricsDrawer(false)} style={{ padding: '2px 7px', background: 'transparent', border: 'none', color: '#777', fontSize: '15px', cursor: 'pointer' }}>×</button>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '4px', background: '#070707', border: 'none', borderRadius: '12px', padding: '3px' }}>
                {[
                  { id: 'teleprompter', label: 'Lyrics' },
                  { id: 'suggest', label: 'Match Beat' },
                  { id: 'vault', label: 'Vault' },
                  { id: 'dict', label: 'Dict' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setLyricsTab(t.id as any);
                      if (t.id === 'suggest' && beatSuggestions.length === 0) handleAnalyzeSessionBeat();
                    }}
                    style={{
                      flex: 1,
                      padding: '6px 4px',
                      background: lyricsTab === t.id ? '#222222' : 'transparent',
                      border: 'none',
                      borderRadius: '9px',
                      color: lyricsTab === t.id ? '#fff' : '#a1a1aa',
                      fontSize: '11px',
                      fontWeight: lyricsTab === t.id ? '700' : '600',
                      cursor: 'pointer',
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {lyricsTab === 'teleprompter' && (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', minHeight: 0 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 116px', gap: '6px' }}>
                  <select value={lyricLane} onChange={(e) => setLyricLane(e.target.value)} style={{ height: '34px', padding: '0 10px', background: '#191919', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '12px', fontWeight: '600' }}>
                    {LYRIC_LANES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
                  </select>
                  <select value={lyricStructure} onChange={(e) => setLyricStructure(e.target.value as any)} style={{ height: '34px', padding: '0 10px', background: '#191919', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '12px', fontWeight: '600' }}>
                    <option value="hook-verse">Hook + Verse</option>
                    <option value="full-song">Full Song</option>
                    <option value="hook-only">Hook Only</option>
                    <option value="verse-only">Verse Only</option>
                  </select>
                </div>

                <input
                  type="text"
                  value={lyricSeedWords}
                  onChange={(e) => setLyricSeedWords(e.target.value)}
                  placeholder="Keywords (e.g. black roves, chrome, storm)..."
                  style={{ padding: '9px 12px', background: '#070707', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '11px', color: '#fff', fontSize: '12px', outline: 'none' }}
                />

                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    onClick={async () => {
                      const gen = await window.vibba.generateLyrics({ lane: lyricLane, structure: lyricStructure, bpm: project.bpm, musicalKey: project.musicalKey, seedWords: lyricSeedWords });
                      setLyricId(undefined);
                      setLyricTitle(gen.title);
                      setLyricContent(gen.content);
                      flashBanner('Randomized from style dictionary');
                    }}
                    style={{ flex: 1, height: '36px', padding: '0 12px', background: '#1b1b1b', border: 'none', borderRadius: '11px', color: '#fff', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
                  >
                    <SparklesIcon size={13} color="#fff" />
                    Randomize
                  </button>
                  <button
                    onClick={async () => {
                      const gen = await window.vibba.generateLyrics({ lane: lyricLane, structure: 'hook-only', seedWords: lyricSeedWords });
                      const hook = gen.content.trim();
                      setLyricContent((prev) => prev.includes('[HOOK]') ? prev.replace(/\[HOOK\][\s\S]*?(?=\n\[|$)/, hook) : `${hook}\n\n${prev}`);
                    }}
                    style={{ height: '36px', padding: '0 12px', background: '#1b1b1b', border: 'none', borderRadius: '11px', color: '#fff', fontSize: '11.5px', fontWeight: '600', cursor: 'pointer' }}
                  >
                    Hook
                  </button>
                  <button
                    onClick={async () => {
                      const gen = await window.vibba.generateLyrics({ lane: lyricLane, structure: 'verse-only', seedWords: lyricSeedWords });
                      const verse = gen.content.trim();
                      setLyricContent((prev) => prev.includes('[VERSE]') ? prev.replace(/\[VERSE\][\s\S]*?(?=\n\[|$)/, verse) : `${prev}\n\n${verse}`);
                    }}
                    style={{ height: '36px', padding: '0 12px', background: '#1b1b1b', border: 'none', borderRadius: '11px', color: '#fff', fontSize: '11.5px', fontWeight: '600', cursor: 'pointer' }}
                  >
                    Verse
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '5px' }}>
                  <button
                    disabled={aiExpanding}
                    onClick={() => handleRunLyricsAi('expand-draft')}
                    title="Keep your current draft lines and expand into a full song"
                    style={{ flex: 1, height: '32px', padding: '0 8px', background: 'rgba(36,207,95,0.16)', border: 'none', borderRadius: '10px', color: '#24CF5F', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}
                  >
                    {aiExpanding ? 'Working...' : 'Expand Draft'}
                  </button>
                  <button
                    disabled={aiExpanding}
                    onClick={() => handleRunLyricsAi('remix-vault')}
                    title="Cross-remix hooks & verses from your saved Vault songs"
                    style={{ flex: 1, height: '32px', padding: '0 8px', background: 'rgba(56,189,248,0.14)', border: 'none', borderRadius: '10px', color: '#38bdf8', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}
                  >
                    Remix Vault
                  </button>
                  <button
                    onClick={() => setShowAiConfig((v) => !v)}
                    title="Configure Local Vault Engine or connect Gemini / OpenAI / Ollama"
                    style={{ height: '32px', padding: '0 11px', background: showAiConfig ? '#282828' : '#1b1b1b', border: 'none', borderRadius: '10px', color: aiProvider === 'local' ? '#d4d4d8' : '#eab308', fontSize: '10.5px', fontWeight: '700', cursor: 'pointer' }}
                  >
                    {aiProvider === 'local' ? 'AI' : aiProvider.toUpperCase()}
                  </button>
                </div>

                {showAiConfig && (
                  <div className="vibba-squircle" style={{ padding: '10px', borderRadius: '11px', border: '1px solid rgba(255,255,255,0.09)', background: '#111111', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10px', color: '#a1a1aa' }}>
                      <span>AI Co-Writer Engine</span>
                      <span>Zero-key local default</span>
                    </div>
                    <select
                      value={aiProvider}
                      onChange={(e) => {
                        const v = e.target.value as any;
                        setAiProvider(v);
                        localStorage.setItem('vibba_ai_provider', v);
                      }}
                      style={{ padding: '6px 8px', background: '#080808', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '8px', color: '#fff', fontSize: '11px' }}
                    >
                      <option value="local">Local Vault &amp; Dictionary Engine (Offline)</option>
                      <option value="gemini">Google Gemini (BYO API Key)</option>
                      <option value="openai">OpenAI / Compatible (BYO API Key)</option>
                      <option value="ollama">Local Ollama (127.0.0.1:11434)</option>
                    </select>
                    {(aiProvider === 'gemini' || aiProvider === 'openai') && (
                      <input
                        type="password"
                        value={aiApiKey}
                        onChange={(e) => {
                          setAiApiKey(e.target.value);
                          localStorage.setItem('vibba_ai_key', e.target.value);
                        }}
                        placeholder={`Paste ${aiProvider === 'gemini' ? 'Gemini' : 'OpenAI'} API key...`}
                        style={{ padding: '6px 9px', background: '#080808', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '8px', color: '#fff', fontSize: '11px', outline: 'none' }}
                      />
                    )}
                    {(aiProvider === 'ollama' || aiProvider === 'openai') && (
                      <input
                        type="text"
                        value={aiEndpointUrl}
                        onChange={(e) => {
                          setAiEndpointUrl(e.target.value);
                          localStorage.setItem('vibba_ai_endpoint', e.target.value);
                        }}
                        placeholder={aiProvider === 'ollama' ? 'http://127.0.0.1:11434' : 'Optional custom base URL'}
                        style={{ padding: '6px 9px', background: '#080808', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '8px', color: '#fff', fontSize: '11px', outline: 'none' }}
                      />
                    )}
                  </div>
                )}

                <input
                  type="text"
                  value={lyricTitle}
                  onChange={(e) => setLyricTitle(e.target.value)}
                  placeholder="Song / Hook Title..."
                  style={{ padding: '8px 11px', background: '#080808', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '9px', color: '#fff', fontSize: '13px', fontWeight: '600', outline: 'none' }}
                />

                {/* Native App Typography + Proper Font Scaling (Zero Monospace!) */}
                <textarea
                  value={lyricContent}
                  onChange={(e) => setLyricContent(e.target.value)}
                  placeholder={'[HOOK]\nCup stay purple and pink\nStay in my Bentley, I\'m rich (what)...'}
                  style={{
                    flex: 1,
                    width: '100%',
                    padding: '14px',
                    background: '#080808',
                    border: '1px solid rgba(255,255,255,0.08)',
                    borderRadius: '12px',
                    color: '#f5f5f5',
                    fontSize: `${lyricsFontSize}px`,
                    fontWeight: '500',
                    lineHeight: '1.6',
                    fontFamily: 'inherit',
                    outline: 'none',
                    resize: 'none',
                  }}
                />

                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    onClick={async () => {
                      if (!lyricContent.trim()) return;
                      const beatTrackIds = new Set(project.tracks.filter((t) => t.trackType === 'beat').map((t) => t.id));
                      const beatClip = project.clips.find((c) => beatTrackIds.has(c.trackId));
                      const attachedSong = beatClip ? songs.find((s) => s.filePath === beatClip.filePath) : null;

                      const saved = await window.vibba.saveLyric({
                        id: lyricId,
                        title: lyricTitle.trim() || project.title,
                        content: lyricContent,
                        lane: lyricLane === 'all' ? 'dark-carti' : lyricLane,
                        bpm: project.bpm,
                        musicalKey: project.musicalKey,
                        songId: attachedSong?.id || null,
                      });
                      setLyricId(saved.id);
                      await patchProject({ lyricsId: saved.id }, true);
                      setAllLyrics(await window.vibba.getLyrics());
                      onLyricsChanged?.();
                      flashBanner('Saved lyrics to session');
                    }}
                    style={{ flex: 1, height: '38px', padding: '0 14px', background: '#1b1b1b', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer' }}
                  >
                    Save to Session
                  </button>
                  <button
                    onClick={() => {
                      if (lyricContent.trim()) {
                        navigator.clipboard.writeText(lyricContent);
                        flashBanner('Copied lyrics');
                      }
                    }}
                    style={{ width: '38px', height: '38px', background: '#1b1b1b', border: 'none', borderRadius: '12px', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <CopyIcon size={14} />
                  </button>
                </div>
              </div>
            )}

            {lyricsTab === 'suggest' && (
              <div style={{ flex: 1, overflowY: 'auto', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button onClick={handleAnalyzeSessionBeat} disabled={loadingSuggestions} style={{ padding: '9px 12px', background: '#1b1b1b', border: 'none', borderRadius: '10px', color: '#fff', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}>
                  {loadingSuggestions ? 'Analyzing Session Beat...' : 'Suggest Lyrics for Current Beat'}
                </button>
                {beatSuggestions.map((sug, i) => (
                  <div key={i} className="vibba-squircle" style={{ background: '#111111', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '13px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    <div style={{ fontSize: '13px', fontWeight: '700', color: '#fff' }}>{sug.title}</div>
                    <div style={{ fontSize: '11px', color: '#24CF5F' }}>{sug.lane}</div>
                    <div style={{ fontSize: '11px', color: '#888' }}>{sug.reason}</div>
                    <div style={{ padding: '9px 11px', background: '#080808', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '9px', fontSize: '14px', lineHeight: '1.55', color: '#eee', whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>
                      {sug.content}
                    </div>
                    <button
                      onClick={() => {
                        setLyricId(undefined);
                        setLyricTitle(sug.title);
                        setLyricContent(sug.content);
                        setLyricLane(sug.lane);
                        setLyricsTab('teleprompter');
                      }}
                      style={{ padding: '7px 10px', background: '#1b1b1b', border: 'none', borderRadius: '9px', color: '#fff', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}
                    >
                      Load into Teleprompter
                    </button>
                  </div>
                ))}
              </div>
            )}

            {lyricsTab === 'vault' && (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', minHeight: 0 }}>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input type="text" value={vaultSearch} onChange={(e) => setVaultSearch(e.target.value)} placeholder="Search saved lyrics..." style={{ flex: 1, padding: '8px 10px', background: '#080808', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '9px', color: '#fff', fontSize: '12px', outline: 'none' }} />
                  <button
                    disabled={remixingVocals}
                    onClick={handleRemixVaultVocals}
                    title="Chop, pitch-shift & remix vocal stems from your Studio sessions onto this beat"
                    style={{ padding: '7px 10px', background: 'rgba(192,132,252,0.14)', border: '1px solid rgba(192,132,252,0.38)', borderRadius: '9px', color: '#c084fc', fontSize: '10.5px', fontWeight: '700', cursor: 'pointer', whiteSpace: 'nowrap' }}
                  >
                    {remixingVocals ? 'Mixing...' : 'Remix Vocals'}
                  </button>
                </div>
                <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {allLyrics
                    .filter((l) => !vaultSearch.trim() || l.title.toLowerCase().includes(vaultSearch.toLowerCase()) || l.content.toLowerCase().includes(vaultSearch.toLowerCase()))
                    .map((item) => (
                      <div
                        key={item.id}
                        className="vibba-squircle"
                        onClick={() => {
                          setLyricId(item.id);
                          setLyricTitle(item.title);
                          setLyricContent(item.content);
                          setLyricLane(item.lane || 'dark-carti');
                          setLyricsTab('teleprompter');
                        }}
                        style={{ padding: '10px 11px', background: '#111111', border: lyricId === item.id ? '1px solid #24CF5F' : '1px solid rgba(255,255,255,0.07)', borderRadius: '11px', cursor: 'pointer' }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '13px', fontWeight: '600', color: '#fff' }}>{item.title}</span>
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              await window.vibba.deleteLyric(item.id);
                              setAllLyrics(await window.vibba.getLyrics());
                              onLyricsChanged?.();
                            }}
                            style={{ background: 'none', border: 'none', color: '#666', cursor: 'pointer' }}
                          >
                            <TrashIcon size={12} />
                          </button>
                        </div>
                        <div style={{ fontSize: '11px', color: '#777', marginTop: '2px' }}>{item.lane}{item.bpm ? ` · ${item.bpm} BPM` : ''}</div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {lyricsTab === 'dict' && (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', minHeight: 0 }}>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!dictText.trim()) return;
                    await window.vibba.addStyleDictionaryEntry({
                      category: dictCategory,
                      lane: dictLane,
                      text: dictText.trim(),
                      rhymeGroup: dictRhyme.trim() || 'custom',
                    });
                    setDictText('');
                    setDictionary(await window.vibba.getStyleDictionary());
                    flashBanner('Added to style dictionary');
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '10px', borderRadius: '12px', background: '#111111', border: '1px solid rgba(255,255,255,0.08)' }}
                >
                  <input type="text" value={dictText} onChange={(e) => setDictText(e.target.value)} placeholder="Add hook bar, flex, or ad-lib..." style={{ padding: '8px 10px', background: '#080808', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '9px', color: '#fff', fontSize: '12px', outline: 'none' }} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 70px auto', gap: '5px' }}>
                    <select value={dictCategory} onChange={(e) => setDictCategory(e.target.value as any)} style={{ padding: '6px', background: '#080808', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '8px', color: '#fff', fontSize: '11px' }}>
                      <option value="hook_line">Hook</option>
                      <option value="verse_line">Verse</option>
                      <option value="adlib">Adlib</option>
                      <option value="echo_word">Echo</option>
                    </select>
                    <select value={dictLane} onChange={(e) => setDictLane(e.target.value)} style={{ padding: '6px', background: '#080808', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '8px', color: '#fff', fontSize: '11px' }}>
                      {LYRIC_LANES.filter((l) => l.id !== 'all').map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
                    </select>
                    <input type="text" value={dictRhyme} onChange={(e) => setDictRhyme(e.target.value)} placeholder="rhyme" style={{ padding: '6px', background: '#080808', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '8px', color: '#fff', fontSize: '11px' }} />
                    <button type="submit" style={{ padding: '6px 11px', background: '#1b1b1b', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>Add</button>
                  </div>
                </form>

                <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  {dictionary.map((entry) => (
                    <div key={entry.id} style={{ padding: '9px 10px', background: '#111111', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', opacity: entry.isActive ? 1 : 0.45 }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '12px', color: '#fff' }}>{entry.text}</div>
                        <div style={{ fontSize: '10px', color: '#777' }}>{entry.lane} · -{entry.rhymeGroup}</div>
                      </div>
                      <button
                        onClick={async () => {
                          await window.vibba.toggleStyleDictionaryEntry(entry.id);
                          setDictionary(await window.vibba.getStyleDictionary());
                        }}
                        style={{ padding: '4px 8px', background: '#181818', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '7px', color: '#ccc', fontSize: '10px', fontWeight: '600', cursor: 'pointer' }}
                      >
                        {entry.isActive ? 'On' : 'Off'}
                      </button>
                      <button
                        onClick={async () => {
                          await window.vibba.deleteStyleDictionaryEntry(entry.id);
                          setDictionary(await window.vibba.getStyleDictionary());
                        }}
                        style={{ background: 'none', border: 'none', color: '#666', cursor: 'pointer' }}
                      >
                        <TrashIcon size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* NEW SESSION MODAL */}
      {showNewModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000 }} onClick={() => setShowNewModal(false)}>
          <div className="vibba-squircle" style={{ background: '#111111', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '18px', boxShadow: '0 24px 64px rgba(0,0,0,0.82)', padding: '24px', width: '460px', maxWidth: '92vw', display: 'flex', flexDirection: 'column', gap: '14px' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: '18px', fontWeight: '700', margin: 0 }}>New Studio Session</h2>
            <input type="text" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Session Title..." style={{ padding: '10px 12px', background: '#090909', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', fontSize: '14px' }} />
            <div style={{ display: 'flex', gap: '8px' }}>
              {[
                { id: 'bigtrouper-stack', label: 'BIGTROUPER Stack (6 Tracks)' },
                { id: 'blank', label: 'Blank (Beat + Lead)' },
              ].map((tpl) => (
                <button
                  key={tpl.id}
                  onClick={() => setNewTemplate(tpl.id as any)}
                  style={{
                    flex: 1,
                    padding: '10px',
                    background: newTemplate === tpl.id ? 'rgba(36,207,95,0.16)' : '#090909',
                    border: newTemplate === tpl.id ? '1px solid #24CF5F' : '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: newTemplate === tpl.id ? '#24CF5F' : '#ccc',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
            <select
              value={newBeatSongId}
              onChange={(e) => {
                setNewBeatSongId(e.target.value);
                const s = songs.find((x) => x.id === e.target.value);
                if (s) {
                  setNewTitle(`${s.title} — Session`);
                  if (s.bpm) setNewBpm(s.bpm);
                  if (s.musicalKey) setNewKey(s.musicalKey);
                }
              }}
              style={{ padding: '10px 12px', background: '#090909', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', fontSize: '13px' }}
            >
              <option value="">Start without Beat (drag or drop later)</option>
              {songs.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <input type="number" value={newBpm} onChange={(e) => setNewBpm(Number(e.target.value) || 140)} placeholder="BPM" style={{ padding: '10px 12px', background: '#090909', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', fontSize: '13px' }} />
              <select value={newKey} onChange={(e) => setNewKey(e.target.value)} style={{ padding: '10px 12px', background: '#090909', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', fontSize: '13px' }}>
                {MUSICAL_KEYS.map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button onClick={() => setShowNewModal(false)} style={{ padding: '9px 16px', background: '#181818', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', cursor: 'pointer' }}>Cancel</button>
              <button
                onClick={async () => {
                  setIsStudioLoading(true);
                  const created = await window.vibba.studioCreateProject({
                    title: newTitle,
                    bpm: newBpm,
                    musicalKey: newKey,
                    template: newTemplate,
                    beatSongId: newBeatSongId || null,
                  });
                  setProjects(await window.vibba.studioListProjects());
                  setShowNewModal(false);
                  if (created) await loadProjectById(created.id);
                  setIsStudioLoading(false);
                }}
                style={{ padding: '9px 18px', background: '#24CF5F', border: 'none', borderRadius: '10px', color: '#000', fontWeight: '700', cursor: 'pointer' }}
              >
                Create Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SAVE PRESET MODAL */}
      {showSavePresetModal && selectedTrack && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000 }} onClick={() => setShowSavePresetModal(false)}>
          <div className="vibba-squircle" style={{ background: '#111111', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '18px', boxShadow: '0 24px 64px rgba(0,0,0,0.82)', padding: '24px', width: '380px', display: 'flex', flexDirection: 'column', gap: '12px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0, fontSize: '16px' }}>Save FX Chain Preset</h3>
            <input type="text" value={presetNameInput} onChange={(e) => setPresetNameInput(e.target.value)} placeholder="Preset Name..." style={{ padding: '10px 12px', background: '#090909', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', fontSize: '13px' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button onClick={() => setShowSavePresetModal(false)} style={{ padding: '8px 14px', background: '#181818', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', cursor: 'pointer' }}>Cancel</button>
              <button
                onClick={async () => {
                  if (!presetNameInput.trim()) return;
                  await window.vibba.studioSavePreset({ name: presetNameInput.trim(), fxChain: selectedTrack.fxChain });
                  await patchTrack(selectedTrack.id, { fxPresetName: presetNameInput.trim() }, true);
                  setPresets(await window.vibba.studioListPresets());
                  setShowSavePresetModal(false);
                  flashBanner(`Saved preset "${presetNameInput.trim()}"`);
                }}
                style={{ padding: '8px 16px', background: '#24CF5F', border: 'none', borderRadius: '10px', color: '#000', fontWeight: '700', cursor: 'pointer' }}
              >
                Save Preset
              </button>
            </div>
          </div>
        </div>
      )}
      {/* CLIP / LANE / TRACK RIGHT-CLICK CONTEXT MENU */}
      {contextMenu && project && (() => {
        const ctxClip = contextMenu.type === 'clip' ? project.clips.find((c) => c.id === contextMenu.clipId) || null : null;
        const ctxTrack = project.tracks.find((t) => t.id === contextMenu.trackId) || null;
        const ctxTrackIdx = ctxTrack ? project.tracks.findIndex((t) => t.id === ctxTrack.id) : -1;
        const itemBtnStyle: React.CSSProperties = {
          width: '100%',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '7px 11px',
          background: 'transparent',
          border: 'none',
          color: '#e4e4e7',
          fontSize: '12px',
          textAlign: 'left',
          cursor: 'pointer',
          borderRadius: '8px',
        };

        return (
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 11000 }}
            onClick={() => setContextMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu(null);
            }}
          >
            <AdaptiveMenuBox
              anchorX={contextMenu.x}
              anchorY={contextMenu.y}
              width={242}
              desiredMaxHeight={580}
              onClick={(e) => e.stopPropagation()}
              style={{
                background: '#131313',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '13px',
                boxShadow: '0 16px 42px rgba(0,0,0,0.78)',
              }}
            >
              <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', padding: '6px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {contextMenu.type === 'track' && ctxTrack ? (() => {
                const batchTracks =
                  selectedTrackIds.length > 1 && selectedTrackIdsSet.has(ctxTrack.id)
                    ? project.tracks.filter((t) => selectedTrackIdsSet.has(t.id))
                    : [ctxTrack];
                const isBatchTracks = batchTracks.length > 1;
                return (
                <>
                  {isBatchTracks && (
                    <div style={{ padding: '4px 10px', fontSize: '10px', fontWeight: '700', color: '#24CF5F', borderBottom: '1px solid #262626', marginBottom: '2px' }}>
                      {batchTracks.length} Tracks Selected
                    </div>
                  )}
                  <button
                    style={itemBtnStyle}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={() => {
                      const btIds = new Set(batchTracks.map((t) => t.id));
                      const matching = project.clips.filter((c) => btIds.has(c.trackId)).map((c) => c.id);
                      setSelectedClipIds(matching);
                      setPrimaryClipId(matching[0] || null);
                      setContextMenu(null);
                      flashBanner(`Selected ${matching.length} clips across ${batchTracks.length} track(s)`);
                    }}
                  >
                    <span>Select Clips on Track{isBatchTracks ? `s (${batchTracks.length})` : ''}</span>
                  </button>
                  <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => { setContextMenu(null); focusRenameTrack(ctxTrack.id); }}>
                    <span>Rename</span>
                  </button>
                  <button
                    disabled={freezingTrackId === ctxTrack.id}
                    style={{ ...itemBtnStyle, color: frozenTracks[ctxTrack.id] ? '#38bdf8' : '#e4e4e7' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={() => {
                      setContextMenu(null);
                      handleFreezeToggleTrack(ctxTrack);
                    }}
                  >
                    <span>{frozenTracks[ctxTrack.id] ? 'Unfreeze Track' : freezingTrackId === ctxTrack.id ? 'Freezing...' : 'Freeze Track'}</span>
                    {frozenTracks[ctxTrack.id] && <span style={{ fontSize: '10px', color: '#38bdf8' }}>ON</span>}
                  </button>

                  <div style={{ height: '1px', background: '#262626', margin: '4px 6px' }} />
                  <div style={{ padding: '4px 10px 6px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span style={{ fontSize: '11px', color: '#a1a1aa' }}>Change Color{isBatchTracks ? ` (${batchTracks.length})` : ''}</span>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '5px' }}>
                      {VIBBA_BRAND_SWATCHES.map((sw) => {
                        const currColor = resolveTrackColor(ctxTrack.color, ctxTrack.trackType);
                        const isCurr = currColor.toLowerCase() === sw.toLowerCase();
                        return (
                          <button
                            key={sw}
                            onClick={async () => {
                              pushUndo(project, `Color ${batchTracks.length} track(s)`, true);
                              for (const bt of batchTracks) {
                                await patchTrack(bt.id, { color: sw }, 'silent');
                                for (const cl of project.clips.filter((c) => c.trackId === bt.id)) {
                                  await patchClip(cl.id, { color: sw }, 'silent');
                                }
                              }
                              setContextMenu(null);
                            }}
                            style={{
                              width: '20px',
                              height: '20px',
                              borderRadius: '50%',
                              background: sw,
                              border: isCurr ? '2px solid #fff' : '1px solid rgba(255,255,255,0.16)',
                              cursor: 'pointer',
                              padding: 0,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#070707',
                              fontSize: '11px',
                              fontWeight: '800',
                            }}
                          >
                            {isCurr ? '✓' : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div style={{ height: '1px', background: '#262626', margin: '3px 6px' }} />

                  <button
                    style={itemBtnStyle}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={async () => {
                      const nextArm = !ctxTrack.armed;
                      for (const t of project.tracks) {
                        if (t.id !== ctxTrack.id && t.armed) await patchTrack(t.id, { armed: false }, true);
                      }
                      await patchTrack(ctxTrack.id, { armed: nextArm }, true);
                      setContextMenu(null);
                    }}
                  >
                    <span>{ctxTrack.armed ? 'Disable Recording (R)' : 'Arm for Recording (R)'}</span>
                    <span style={{ fontSize: '10px', color: ctxTrack.armed ? '#ef4444' : '#71717a' }}>{ctxTrack.armed ? 'ON' : ''}</span>
                  </button>
                  <button
                    style={itemBtnStyle}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={() => {
                      patchTrack(ctxTrack.id, { monitoring: !ctxTrack.monitoring });
                      setContextMenu(null);
                    }}
                  >
                    <span>Live Monitoring (MON)</span>
                    <span style={{ fontSize: '10px', color: ctxTrack.monitoring ? '#24CF5F' : '#71717a' }}>{ctxTrack.monitoring ? 'ON' : ''}</span>
                  </button>
                  <button
                    style={itemBtnStyle}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={async () => {
                      setContextMenu(null);
                      await handleBatchTrackMute(ctxTrack);
                    }}
                  >
                    <span>{ctxTrack.muted ? 'Unmute' : 'Mute'} Track{isBatchTracks ? `s (${batchTracks.length})` : ''}</span>
                    <span style={{ fontSize: '10px', color: ctxTrack.muted ? '#eab308' : '#71717a' }}>{ctxTrack.muted ? 'ON' : ''}</span>
                  </button>
                  <button
                    style={itemBtnStyle}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={async () => {
                      setContextMenu(null);
                      await handleBatchTrackSolo(ctxTrack);
                    }}
                  >
                    <span>{ctxTrack.solo ? 'Unsolo' : 'Solo'} Track{isBatchTracks ? `s (${batchTracks.length})` : ''}</span>
                    <span style={{ fontSize: '10px', color: ctxTrack.solo ? '#24CF5F' : '#71717a' }}>{ctxTrack.solo ? 'ON' : ''}</span>
                  </button>
                  {ctxTrack.trackType === 'beat' && (
                    <button
                      style={itemBtnStyle}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                      onClick={() => {
                        patchTrack(ctxTrack.id, { sidechainDucking: !ctxTrack.sidechainDucking });
                        setContextMenu(null);
                      }}
                    >
                      <span>Beat Pocket Ducking</span>
                      <span style={{ fontSize: '10px', color: ctxTrack.sidechainDucking ? '#eab308' : '#71717a' }}>{ctxTrack.sidechainDucking ? 'ON' : ''}</span>
                    </button>
                  )}
                  <button
                    style={itemBtnStyle}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={() => {
                      const xPos = contextMenu.x + 12;
                      const yPos = contextMenu.y;
                      setContextMenu(null);
                      setAutoPresetMenu({ trackId: ctxTrack.id, left: xPos, top: yPos });
                    }}
                  >
                    <span>Automation &amp; Presets...</span>
                  </button>
                  <button
                    style={itemBtnStyle}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={() => {
                      setSelectedTrackId(ctxTrack.id);
                      setDockTab('fx');
                      setContextMenu(null);
                    }}
                  >
                    <span>Edit FX Chain / Reset Blend</span>
                  </button>

                  <div style={{ height: '1px', background: '#262626', margin: '3px 6px' }} />

                  <button
                    disabled={ctxTrackIdx <= 0}
                    style={{ ...itemBtnStyle, color: ctxTrackIdx <= 0 ? '#52525b' : '#e4e4e7', cursor: ctxTrackIdx <= 0 ? 'default' : 'pointer' }}
                    onMouseEnter={(e) => ctxTrackIdx > 0 && (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={() => {
                      if (ctxTrackIdx <= 0) return;
                      setContextMenu(null);
                      handleMoveTrack(ctxTrack.id, -1);
                    }}
                  >
                    <span>Move Up</span>
                  </button>
                  <button
                    disabled={ctxTrackIdx < 0 || ctxTrackIdx >= project.tracks.length - 1}
                    style={{ ...itemBtnStyle, color: ctxTrackIdx < 0 || ctxTrackIdx >= project.tracks.length - 1 ? '#52525b' : '#e4e4e7', cursor: ctxTrackIdx < 0 || ctxTrackIdx >= project.tracks.length - 1 ? 'default' : 'pointer' }}
                    onMouseEnter={(e) => ctxTrackIdx >= 0 && ctxTrackIdx < project.tracks.length - 1 && (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={() => {
                      if (ctxTrackIdx < 0 || ctxTrackIdx >= project.tracks.length - 1) return;
                      setContextMenu(null);
                      handleMoveTrack(ctxTrack.id, 1);
                    }}
                  >
                    <span>Move Down</span>
                  </button>
                  <button
                    style={itemBtnStyle}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={() => {
                      setContextMenu(null);
                      toggleTrackCollapsed(ctxTrack.id);
                    }}
                  >
                    <span>{collapsedTrackIds.has(ctxTrack.id) ? 'Expand Track' : 'Collapse Track'}</span>
                  </button>

                  <div style={{ height: '1px', background: '#262626', margin: '3px 6px' }} />

                  <button
                    style={itemBtnStyle}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={async () => {
                      setContextMenu(null);
                      const paths = await window.vibba.studioImportAudioDialog();
                      for (const fp of paths) {
                        await dropAudioOntoTrack({ filePath: fp }, ctxTrack.id, 0);
                      }
                    }}
                  >
                    <span>Import from Disk</span>
                  </button>
                  <button
                    style={itemBtnStyle}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={() => {
                      setContextMenu(null);
                      handleExportTrackAudio(ctxTrack);
                    }}
                  >
                    <span>Export as Audio</span>
                  </button>

                  <div style={{ height: '1px', background: '#262626', margin: '3px 6px' }} />

                  <button
                    style={itemBtnStyle}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={async () => {
                      setContextMenu(null);
                      for (const bt of batchTracks) {
                        await handleDuplicateTrack(bt);
                      }
                    }}
                  >
                    <span>Duplicate{isBatchTracks ? ` (${batchTracks.length})` : ''}</span><span style={{ fontSize: '10px', color: '#71717a' }}>⇧D</span>
                  </button>
                  <button
                    disabled={project.tracks.length <= 1}
                    style={{ ...itemBtnStyle, color: project.tracks.length <= 1 ? '#52525b' : '#f87171', cursor: project.tracks.length <= 1 ? 'default' : 'pointer' }}
                    onMouseEnter={(e) => project.tracks.length > 1 && (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={async () => {
                      if (project.tracks.length <= 1) return;
                      setContextMenu(null);
                      const maxDeletable = project.tracks.length - 1;
                      const toDel = batchTracks.slice(0, maxDeletable);
                      if (toDel.length > 1) {
                        pushUndo(project, `Delete ${toDel.length} tracks`, true);
                        for (const bt of toDel) {
                          await window.vibba.studioDeleteTrack(bt.id);
                        }
                        const delSet = new Set(toDel.map((t) => t.id));
                        const remTracks = project.tracks.filter((t) => !delSet.has(t.id));
                        const nextProj = {
                          ...project,
                          tracks: remTracks,
                          clips: project.clips.filter((c) => !delSet.has(c.trackId)),
                        };
                        projectRef.current = nextProj;
                        setProject(nextProj);
                        setSelectedTrackId(remTracks[0]?.id || null);
                        setSelectedTrackIds(remTracks[0]?.id ? [remTracks[0].id] : []);
                        hotReschedulePlayback(nextProj);
                        flashBanner(`Deleted ${toDel.length} tracks`);
                      } else if (toDel[0]) {
                        await handleDeleteTrack(toDel[0]);
                      }
                    }}
                  >
                    <span>Delete{isBatchTracks ? ` (${Math.min(batchTracks.length, project.tracks.length - 1)})` : ''}</span><span style={{ fontSize: '10px', color: '#71717a' }}>⇧⌫</span>
                  </button>
                </>
                );
              })() : ctxClip ? (() => {
                const batchClips =
                  selectedClipIds.length > 1 && selectedClipIdsSet.has(ctxClip.id)
                    ? project.clips.filter((c) => selectedClipIdsSet.has(c.id))
                    : [ctxClip];
                const isBatchClips = batchClips.length > 1;
                return (
                <>
                  {isBatchClips && (
                    <div style={{ padding: '4px 10px', fontSize: '10px', fontWeight: '700', color: '#24CF5F', borderBottom: '1px solid #262626', marginBottom: '2px' }}>
                      {batchClips.length} Regions Selected
                    </div>
                  )}
                  <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => { setContextMenu(null); void handleCutClip(batchClips); }}>
                    <span>Cut{isBatchClips ? ` (${batchClips.length})` : ''}</span><span style={{ fontSize: '10px', color: '#71717a' }}>⌘X</span>
                  </button>
                  <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => { setContextMenu(null); handleCopyClip(batchClips); }}>
                    <span>Copy{isBatchClips ? ` (${batchClips.length})` : ''}</span><span style={{ fontSize: '10px', color: '#71717a' }}>⌘C</span>
                  </button>
                  <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                    setContextMenu(null);
                    void handleDuplicateSelectedClip(batchClips);
                  }}>
                    <span>Duplicate{isBatchClips ? ` (${batchClips.length})` : ''}</span><span style={{ fontSize: '10px', color: '#71717a' }}>⌘D</span>
                  </button>
                  <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                    setContextMenu(null);
                    const splitPoint =
                      playheadSecRef.current > ctxClip.startSeconds + 0.05 &&
                      playheadSecRef.current < ctxClip.startSeconds + ctxClip.durationSeconds - 0.05
                        ? playheadSecRef.current
                        : ('cursorSec' in contextMenu ? contextMenu.cursorSec : ctxClip.startSeconds);
                    handleSliceClipAt(ctxClip, splitPoint);
                  }}>
                    <span>Slice</span><span style={{ fontSize: '10px', color: '#71717a' }}>S</span>
                  </button>
                  <button style={{ ...itemBtnStyle, color: '#f87171' }} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                    setContextMenu(null);
                    void handleDeleteSelectedClip(batchClips);
                  }}>
                    <span>Delete{isBatchClips ? ` (${batchClips.length})` : ''}</span><span style={{ fontSize: '10px', color: '#71717a' }}>⌫</span>
                  </button>

                  <div style={{ height: '1px', background: '#262626', margin: '4px 6px' }} />

                  <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                    setContextMenu(null);
                    setRenamingClipId(ctxClip.id);
                    setRenameClipDraft(ctxClip.name);
                  }}>
                    <span>Rename Region</span>
                  </button>
                  <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                    setContextMenu(null);
                    if (isBatchClips) {
                      const spb = (60 / project.bpm) * (project.timeSigNum || 4);
                      const minS = Math.min(...batchClips.map((c) => c.startSeconds));
                      const maxE = Math.max(...batchClips.map((c) => c.startSeconds + c.durationSeconds));
                      const sBar = Math.max(1, Number((minS / spb + 1).toFixed(2)));
                      const eBar = Math.max(sBar + 0.25, Number((maxE / spb + 1).toFixed(2)));
                      void patchProject({ loopEnabled: true, loopStartBar: sBar, loopEndBar: eBar });
                      flashBanner(`Cycle locked to ${batchClips.length} regions`);
                    } else {
                      void handleSetCycleToClip(ctxClip);
                    }
                  }}>
                    <span>Set Cycle to Selection{isBatchClips ? ` (${batchClips.length})` : ''}</span>
                  </button>
                  <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                    setContextMenu(null);
                    handleExportClipWav(ctxClip);
                  }}>
                    <span>Export Region as WAV</span>
                  </button>

                  <div style={{ height: '1px', background: '#262626', margin: '4px 6px' }} />

                  <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={async () => {
                    setContextMenu(null);
                    const nextMuted = !ctxClip.muted;
                    if (isBatchClips) {
                      pushUndo(project, `${nextMuted ? 'Mute' : 'Unmute'} ${batchClips.length} clips`, true);
                      for (const bc of batchClips) {
                        await patchClip(bc.id, { muted: nextMuted }, 'silent');
                      }
                    } else {
                      await patchClip(ctxClip.id, { muted: nextMuted });
                    }
                  }}>
                    <span>{ctxClip.muted ? 'Unmute' : 'Mute'} Region{isBatchClips ? `s (${batchClips.length})` : ''}</span>
                  </button>
                  <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                    setContextMenu(null);
                    toggleClipCollapsed(ctxClip.id);
                  }}>
                    <span>{collapsedClipIds.has(ctxClip.id) ? 'Expand Clip' : 'Collapse Clip'}</span>
                  </button>
                  <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                    setContextMenu(null);
                    handleAnalyzeClip(ctxClip);
                  }}>
                    <span>Analyze Region (BPM / Key)</span>
                  </button>
                  <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                    setContextMenu(null);
                    handleDenoiseClip(ctxClip);
                  }}>
                    <span>Denoise</span>
                  </button>
                  <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                    setContextMenu(null);
                    patchClip(ctxClip.id, { reversed: !ctxClip.reversed });
                  }}>
                    <span>Reverse Region</span>
                  </button>
                  <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                    setContextMenu(null);
                    handleNormalizeClip(ctxClip);
                  }}>
                    <span>Normalize (-0.5 dB)</span>
                  </button>
                  <div style={{ height: '1px', background: '#262626', margin: '3px 6px' }} />
                  <button style={{ ...itemBtnStyle, color: '#c084fc' }} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                    setContextMenu(null);
                    handleGlitchChopClip(ctxClip, 'repeat-2x');
                  }}>
                    <span>Glitch Chop: Fimi 2x Repeat</span>
                  </button>
                  <button style={{ ...itemBtnStyle, color: '#c084fc' }} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                    setContextMenu(null);
                    handleGlitchChopClip(ctxClip, 'reverse-glitch');
                  }}>
                    <span>Glitch Chop: Rev-Pull &amp; Repeat</span>
                  </button>
                  <button style={{ ...itemBtnStyle, color: '#c084fc' }} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                    setContextMenu(null);
                    handleGlitchChopClip(ctxClip, 'stutter-16th');
                  }}>
                    <span>Glitch Chop: 1/16 Stutter</span>
                  </button>
                  {ctxTrack && (
                    <button style={itemBtnStyle} onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')} onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')} onClick={() => {
                      const xPos = contextMenu.x;
                      const yPos = contextMenu.y;
                      setContextMenu(null);
                      setAutoPresetMenu({
                        trackId: ctxTrack.id,
                        left: xPos,
                        top: yPos,
                        sectionOverride: {
                          startSec: ctxClip.startSeconds,
                          endSec: ctxClip.startSeconds + ctxClip.durationSeconds,
                          label: `Clip "${ctxClip.name}"`,
                        },
                      });
                    }}>
                      <span>Automation Presets (This Clip)...</span>
                    </button>
                  )}

                  <div style={{ height: '1px', background: '#262626', margin: '4px 6px' }} />
                  <div style={{ padding: '5px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <span style={{ fontSize: '10px', color: '#71717a' }}>Track Color</span>
                    <div style={{ display: 'flex', gap: '5px' }}>
                      {VIBBA_BRAND_SWATCHES.map((sw) => {
                        const currColor = resolveTrackColor(ctxTrack?.color, ctxTrack?.trackType);
                        return (
                          <button
                            key={sw}
                            onClick={async () => {
                              if (ctxTrack) {
                                await patchTrack(ctxTrack.id, { color: sw });
                                for (const cl of project.clips.filter((c) => c.trackId === ctxTrack.id)) {
                                  await patchClip(cl.id, { color: sw }, true);
                                }
                              }
                              setContextMenu(null);
                            }}
                            style={{
                              width: '14px',
                              height: '14px',
                              borderRadius: '50%',
                              background: sw,
                              border: currColor === sw ? '2px solid #fff' : '1px solid #333',
                              cursor: 'pointer',
                              padding: 0,
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </>
                );
              })() : (
                <>
                  <button
                    disabled={clipClipboard.length === 0}
                    style={{ ...itemBtnStyle, color: clipClipboard.length > 0 ? '#fff' : '#52525b', cursor: clipClipboard.length > 0 ? 'pointer' : 'default' }}
                    onMouseEnter={(e) => clipClipboard.length > 0 && (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={() => {
                      if (clipClipboard.length === 0) return;
                      const pasteSec = 'cursorSec' in contextMenu ? contextMenu.cursorSec : playheadSecRef.current;
                      setContextMenu(null);
                      void handlePasteClip(contextMenu.trackId, pasteSec);
                    }}
                  >
                    <span>Paste Region{clipClipboard.length > 1 ? `s (${clipClipboard.length})` : ''} Here</span><span style={{ fontSize: '10px', color: '#71717a' }}>⌘V</span>
                  </button>
                  <button
                    style={itemBtnStyle}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={async () => {
                      const dropSec = 'cursorSec' in contextMenu ? contextMenu.cursorSec : 0;
                      setContextMenu(null);
                      const paths = await window.vibba.studioImportAudioDialog();
                      for (const fp of paths) {
                        await dropAudioOntoTrack({ filePath: fp }, contextMenu.trackId, dropSec);
                      }
                    }}
                  >
                    <span>Import Audio Here...</span>
                  </button>
                  {ctxTrack && (
                    <>
                      <button
                        style={itemBtnStyle}
                        onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                        onClick={() => {
                          setContextMenu(null);
                          toggleTrackCollapsed(ctxTrack.id);
                        }}
                      >
                        <span>{collapsedTrackIds.has(ctxTrack.id) ? 'Expand Track' : 'Collapse Track'}</span>
                      </button>
                      <button
                        style={itemBtnStyle}
                        onMouseEnter={(e) => (e.currentTarget.style.background = '#222222')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                        onClick={() => {
                          const xPos = contextMenu.x;
                          const yPos = contextMenu.y;
                          setContextMenu(null);
                          setAutoPresetMenu({ trackId: ctxTrack.id, left: xPos, top: yPos });
                        }}
                      >
                        <span>Automation Presets...</span>
                      </button>
                    </>
                  )}
                </>
              )}
                </div>
              </div>
            </AdaptiveMenuBox>
          </div>
        );
      })()}
      {/* FLOATING AUTOMATION PRESETS MENU */}
      {autoPresetMenu && project && (() => {
        const targetTrack = project.tracks.find((t) => t.id === autoPresetMenu.trackId);
        if (!targetTrack) return null;
        const categories = ['Glitch & Cadence', 'Drops & Beat', 'Vocals & Hooks', 'Ad-Libs & Stereo', 'Fades & Pocket'] as const;

        return (
          <div style={{ position: 'fixed', inset: 0, zIndex: 12000 }} onClick={() => setAutoPresetMenu(null)}>
            <AdaptiveMenuBox
              anchorX={autoPresetMenu.left}
              anchorY={autoPresetMenu.top}
              anchorTopY={autoPresetMenu.anchorTopY}
              width={308}
              desiredMaxHeight={390}
              onClick={(e) => e.stopPropagation()}
              style={{
                background: '#111111',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '14px',
                boxShadow: '0 16px 42px rgba(0,0,0,0.84)',
              }}
            >
              <div style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column', gap: '6px', flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '12px', fontWeight: '700', color: '#fff' }}>Automation Presets</span>
                  <button
                    type="button"
                    aria-label="Close Automation Presets"
                    onClick={() => setAutoPresetMenu(null)}
                    style={{ background: 'none', border: 'none', color: '#71717a', cursor: 'pointer', fontSize: '14px', lineHeight: 1, padding: '0 2px' }}
                  >
                    ×
                  </button>
                </div>
                {!autoPresetMenu.sectionOverride && (
                  <div style={{ display: 'flex', gap: '3px', background: '#080808', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '9px', padding: '3px' }}>
                    {([
                      ['auto', 'Smart'],
                      ['loop', 'Loop'],
                      ['clip', 'Clip'],
                      ['bars4', '4 Bars'],
                      ['full', 'Full'],
                    ] as const).map(([key, label]) => (
                      <button
                        key={key}
                        onClick={() => setAutoPresetScope(key)}
                        style={{
                          flex: 1,
                          padding: '4px 4px',
                          borderRadius: '7px',
                          border: 'none',
                          background: autoPresetScope === key ? 'rgba(36,207,95,0.2)' : 'transparent',
                          color: autoPresetScope === key ? '#24CF5F' : '#a1a1aa',
                          fontSize: '10px',
                          fontWeight: '600',
                          cursor: 'pointer',
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', padding: '6px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {categories.map((cat) => {
                    const items = AUTOMATION_PRESETS.filter((p) => p.category === cat);
                    return (
                      <div key={cat}>
                        <div style={{ fontSize: '9px', fontWeight: '700', color: '#71717a', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '2px 6px 4px' }}>
                          {cat}
                        </div>
                        {items.map((preset) => {
                          const pMeta = AUTO_PARAM_META[preset.primaryParam];
                          return (
                            <button
                              key={preset.id}
                              onClick={() => applyAutomationPreset(targetTrack, preset, autoPresetMenu.sectionOverride)}
                              onMouseEnter={(e) => (e.currentTarget.style.background = '#202020')}
                              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                              style={{
                                width: '100%',
                                textAlign: 'left',
                                padding: '7px 9px',
                                background: 'transparent',
                                border: 'none',
                                borderRadius: '9px',
                                cursor: 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '2px',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                                <span style={{ fontSize: '11.5px', fontWeight: '600', color: '#f4f4f5' }}>{preset.name}</span>
                                <span style={{
                                  fontSize: '9px',
                                  fontWeight: '700',
                                  padding: '2px 6px',
                                  borderRadius: '6px',
                                  background: `${pMeta.color}22`,
                                  color: pMeta.color,
                                }}>
                                  {pMeta.shortLabel}
                                </span>
                              </div>
                              <span style={{ fontSize: '10px', color: '#71717a', lineHeight: '1.25' }}>{preset.description}</span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </AdaptiveMenuBox>
          </div>
        );
      })()}

      {/* FLOATING + ADD EFFECT MENU (PORTAL-STYLE FIXED SO IT NEVER CLIPS) */}
      {addFxMenuPos && selectedTrack && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 12000 }}
          onClick={() => setAddFxMenuPos(null)}
        >
          <div
            className="vibba-squircle"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: `${Math.max(8, Math.min(addFxMenuPos.left, window.innerWidth - 220))}px`,
              bottom: `${Math.max(8, addFxMenuPos.bottom)}px`,
              background: '#141414',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '13px',
              padding: '6px',
              width: '210px',
              maxHeight: `${Math.max(140, Math.min(300, window.innerHeight - addFxMenuPos.bottom - 12))}px`,
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              boxShadow: '0 16px 40px rgba(0,0,0,0.78)',
            }}
          >
            {ADDABLE_EFFECTS.map((ef) => (
              <button
                key={ef.type}
                onClick={async () => {
                  const nextMod = createModuleFromType(ef.type);
                  await patchTrack(selectedTrack.id, { fxChain: [...selectedTrack.fxChain, nextMod] });
                  setAddFxMenuPos(null);
                }}
                style={{ width: '100%', textAlign: 'left', padding: '7px 10px', background: 'transparent', border: 'none', color: '#fff', fontSize: '12px', cursor: 'pointer', borderRadius: '8px' }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#242424')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                {ef.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* EXPORTING SNAKE PROGRESS OVERLAY */}
      {isBouncing && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(10,10,10,0.88)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px',
          zIndex: 13000,
        }}>
          <div style={{ fontSize: '20px', fontWeight: '700', color: '#fff' }}>
            Exporting {bounceFormat.toUpperCase()} Mixdown
          </div>
          <SnakeProgressSvg />
          <div style={{ fontSize: '12px', color: '#71717a' }}>
            {project.title} → Studio Exports
          </div>
        </div>
      )}

      {/* RELEASE & COMMERCIAL DELIVERY MODAL */}
      {showDeliveryModal && (
        <StudioDeliveryModal
          project={project}
          engine={engineRef.current}
          lyricContent={lyricContent}
          onPatchProject={patchProject}
          onRefreshProject={() => loadProjectById(project.id)}
          onLibraryChanged={onLibraryChanged}
          onFlashBanner={flashBanner}
          onClose={() => setShowDeliveryModal(false)}
        />
      )}

      {/* CUSTOMIZABLE KEYBOARD SHORTCUTS MODAL */}
      <StudioKeybindsModal
        open={showKeybindsModal}
        keybinds={keybinds}
        onAssign={handleAssignKeybind}
        onResetAll={handleResetAllKeybinds}
        onClose={() => setShowKeybindsModal(false)}
      />
    </div>
  );
};

export default RecordingStudio;
