import * as fs from 'fs';
import * as path from 'path';
import {
  type Database,
  studioProjects,
  studioTracks,
  studioClips,
  studioPresets,
  studioSnapshots,
  songs,
  lyrics,
  eq,
  desc,
  asc,
  sql,
} from '@vibba/db';
import { generateId } from './utils';

export type AutomationParam = 'volume' | 'pan' | 'reverb' | 'delay' | 'filter' | 'glitch';

export interface AutomationPoint {
  timeSec: number;
  volumeDb: number;
  param?: AutomationParam;
  value?: number;
}

export type FxModuleType =
  | 'digi-comp'
  | 'fbk-comp'
  | 'noise-gate'
  | 'deesser'
  | 'eq3-m'
  | 'graphic-eq'
  | 'studio-reverb'
  | 'd-delay'
  | 'space-maker'
  | 'clean-limiter'
  | 'warm-saturation'
  | 'pumper'
  | 'gain'
  | 'bitcrusher'
  | 'hyper-chorus'
  | 'reverse-wash'
  | 'telephone'
  | 'glitch-stutter';

export interface FxModule {
  id: string;
  type: FxModuleType;
  label: string;
  enabled: boolean;
  collapsed?: boolean;
  params: Record<string, number | string>;
}

export interface PresetSeed {
  name: string;
  description: string;
  author: string;
  category: string;
  fxChain: Omit<FxModule, 'id'>[];
}

export const VIBBA_TRACK_PALETTE = [
  '#24CF5F', // Vibba Signature Emerald (Lead)
  '#2dd4bf', // Studio Teal (Ad-Libs)
  '#eab308', // Warm Gold Amber (Glow Layer)
  '#38bdf8', // Ice Blue (Center Stack)
  '#fb7185', // Rose Coral (Harmony/R)
  '#94a3b8', // Obsidian Steel (Beat)
  '#a3e635', // Acid Moss
];

const LEGACY_RAINBOW_TO_BRAND: Record<string, string> = {
  '#1db954': '#24CF5F', // legacy Vibba green -> #24CF5F
  '#f97316': '#94a3b8', // old orange -> Obsidian Steel (Beat)
  '#788496': '#94a3b8', // old muted slate -> Obsidian Steel
  '#a855f7': '#24CF5F', // old purple -> Vibba Emerald
  '#8b5cf6': '#24CF5F', // old violet -> Vibba Emerald
  '#06b6d4': '#2dd4bf', // old cyan -> Studio Teal
  '#059669': '#2dd4bf', // old pine -> Studio Teal
  '#ec4899': '#eab308', // old hot pink -> Warm Gold Amber
  '#14b8a6': '#eab308', // old dark teal -> Warm Gold Amber
  '#3b82f6': '#38bdf8', // old blue -> Ice Blue
  '#34d399': '#38bdf8', // old mint -> Ice Blue
  '#22c55e': '#fb7185', // old bright green -> Rose Coral
  '#10b981': '#fb7185', // old jade -> Rose Coral
};

function normalizeBrandColor(color: string | undefined, trackType?: string): string {
  if (!color) return trackType === 'beat' ? '#94a3b8' : '#24CF5F';
  const mapped = LEGACY_RAINBOW_TO_BRAND[color.toLowerCase()];
  return mapped || color;
}

export const DEFAULT_FX_PRESETS: PresetSeed[] = [
  {
    name: 'BIGTROUPER',
    description: 'Exact BandLab Track 02 FL-style punchy dark lead + unlocked Clean Limiter',
    author: '@vp_dawens / BIGTROUPER',
    category: 'Lead Vocal',
    fxChain: [
      {
        type: 'digi-comp',
        label: 'DIGI Comp',
        enabled: true,
        params: { attackMs: 1, releaseMs: 66, thresholdDb: -17.5, ratio: 4.0, kneeDb: 6.0 },
      },
      {
        type: 'noise-gate',
        label: 'Noise Gate',
        enabled: true,
        params: { thresholdDb: -29.4, attackMs: 5, releaseMs: 200 },
      },
      {
        type: 'deesser',
        label: 'DeEsser',
        enabled: true,
        params: { thresholdDb: -19.4, frequencyHz: 13997 },
      },
      {
        type: 'eq3-m',
        label: 'EQ3-M',
        enabled: true,
        params: { lowDb: 0.0, midDb: 0.0, highDb: 5.6, midSweepHz: 2000 },
      },
      {
        type: 'graphic-eq',
        label: 'Graphic EQ',
        enabled: true,
        params: { b100: -6.1, b200: 0.0, b400: 0.0, b800: -4.6, b1600: 6.8, b3200: 3.3, b6400: 1.3, levelDb: 0.0 },
      },
      {
        type: 'studio-reverb',
        label: 'Studio Reverb',
        enabled: true,
        params: { mixPct: 18, sizePct: 16, tonePct: 22 },
      },
      {
        type: 'deesser',
        label: 'DeEsser (Low)',
        enabled: true,
        params: { thresholdDb: -12.0, frequencyHz: 6500 },
      },
      {
        type: 'd-delay',
        label: 'D-Delay',
        enabled: true,
        params: { timeHz: 0.38, feedbackPct: 20, hpHz: 500, lpHz: 2200, dryPct: 100, wetPct: 8, volumeDb: -4 },
      },
      {
        type: 'clean-limiter',
        label: 'Clean Limiter',
        enabled: true,
        params: { ceilingDb: -1.0, gainDb: 3.0, releaseMs: 80 },
      },
      {
        type: 'pumper',
        label: 'Pumper',
        enabled: false,
        params: { amountPct: 12, phaseDeg: 18.0, rateDiv: 4 },
      },
    ],
  },
  {
    name: 'Problems New Glow Sound',
    description: 'Bright airy FL-transfer vocal glow (+19.6 dB air shelf & 50% D-Delay)',
    author: '@vp_dawens',
    category: 'Melodic / Glow',
    fxChain: [
      {
        type: 'digi-comp',
        label: 'DIGI Comp',
        enabled: true,
        params: { attackMs: 1, releaseMs: 66, thresholdDb: -19.2, ratio: 4.0, kneeDb: 6.0 },
      },
      {
        type: 'noise-gate',
        label: 'Noise Gate',
        enabled: true,
        params: { thresholdDb: -29.4, attackMs: 5, releaseMs: 200 },
      },
      {
        type: 'deesser',
        label: 'DeEsser',
        enabled: true,
        params: { thresholdDb: -19.4, frequencyHz: 13997 },
      },
      {
        type: 'eq3-m',
        label: 'EQ3-M',
        enabled: true,
        params: { lowDb: 0.0, midDb: 0.0, highDb: 12.5, midSweepHz: 2000 },
      },
      {
        type: 'graphic-eq',
        label: 'Graphic EQ',
        enabled: true,
        params: { b100: -6.1, b200: 0.0, b400: 0.0, b800: -4.6, b1600: 6.8, b3200: 3.3, b6400: 1.3, levelDb: 0.0 },
      },
      {
        type: 'studio-reverb',
        label: 'Studio Reverb',
        enabled: true,
        params: { mixPct: 22, sizePct: 18, tonePct: 28 },
      },
      {
        type: 'deesser',
        label: 'DeEsser (Low)',
        enabled: true,
        params: { thresholdDb: -12.0, frequencyHz: 6500 },
      },
      {
        type: 'd-delay',
        label: 'D-Delay',
        enabled: true,
        params: { timeHz: 0.38, feedbackPct: 24, hpHz: 500, lpHz: 2400, dryPct: 100, wetPct: 14, volumeDb: -4 },
      },
    ],
  },
  {
    name: 'Angelic Tay',
    description: 'Soaring Weeknd-style falsetto stack — tight 65ms stereo slap + lush dual cathedral reverb',
    author: '@touchtheruins',
    category: 'Chorus / Angelic',
    fxChain: [
      {
        type: 'noise-gate',
        label: 'Noise Gate',
        enabled: true,
        params: { thresholdDb: -35.3, attackMs: 25, releaseMs: 260 },
      },
      {
        type: 'graphic-eq',
        label: 'Graphic EQ',
        enabled: true,
        params: { b100: -12.0, b200: 3.5, b400: 0.0, b800: 3.0, b1600: 5.5, b3200: 4.5, b6400: 2.0, levelDb: 0.0 },
      },
      {
        type: 'fbk-comp',
        label: 'FBK Compressor',
        enabled: true,
        params: { attackMs: 18, releaseMs: 280, thresholdDb: -16.0, ratio: 6.0, gainDb: 3.5 },
      },
      {
        type: 'deesser',
        label: 'DeEsser',
        enabled: true,
        params: { thresholdDb: -24.0, frequencyHz: 10500 },
      },
      {
        type: 'studio-reverb',
        label: 'Studio Reverb 1',
        enabled: true,
        params: { mixPct: 36, sizePct: 32, tonePct: 48 },
      },
      {
        type: 'd-delay',
        label: 'D-Delay',
        enabled: true,
        params: { timeHz: 0.065, feedbackPct: 6, hpHz: 550, lpHz: 2400, dryPct: 100, wetPct: 12, volumeDb: -8 },
      },
      {
        type: 'studio-reverb',
        label: 'Studio Reverb 2',
        enabled: true,
        params: { mixPct: 42, sizePct: 48, tonePct: 36 },
      },
    ],
  },
  {
    name: 'Angelic Tay *',
    description: 'Tighter center Angelic Tay variant (controlled reverb & subtle 65ms thicken slap)',
    author: '@iatrouper',
    category: 'Chorus / Angelic',
    fxChain: [
      {
        type: 'noise-gate',
        label: 'Noise Gate',
        enabled: true,
        params: { thresholdDb: -35.3, attackMs: 25, releaseMs: 260 },
      },
      {
        type: 'graphic-eq',
        label: 'Graphic EQ',
        enabled: true,
        params: { b100: -12.0, b200: 3.5, b400: 0.0, b800: 3.0, b1600: 5.5, b3200: 4.5, b6400: 2.0, levelDb: 0.0 },
      },
      {
        type: 'fbk-comp',
        label: 'FBK Compressor',
        enabled: true,
        params: { attackMs: 18, releaseMs: 280, thresholdDb: -16.0, ratio: 6.0, gainDb: 3.5 },
      },
      {
        type: 'deesser',
        label: 'DeEsser',
        enabled: true,
        params: { thresholdDb: -24.0, frequencyHz: 10500 },
      },
      {
        type: 'studio-reverb',
        label: 'Studio Reverb 1',
        enabled: true,
        params: { mixPct: 20, sizePct: 28, tonePct: 45 },
      },
      {
        type: 'd-delay',
        label: 'D-Delay',
        enabled: true,
        params: { timeHz: 0.065, feedbackPct: 6, hpHz: 550, lpHz: 2400, dryPct: 100, wetPct: 10, volumeDb: -9 },
      },
      {
        type: 'studio-reverb',
        label: 'Studio Reverb 2',
        enabled: true,
        params: { mixPct: 34, sizePct: 40, tonePct: 34 },
      },
    ],
  },
  {
    name: 'Ambient Wind',
    description: 'Long wide stereo ambience tail with deep compression for ad-libs & swells',
    author: '@iatrouper',
    category: 'Ad-libs / Space',
    fxChain: [
      {
        type: 'space-maker',
        label: 'Space Maker',
        enabled: true,
        params: { mixPct: 25, width: 4.1, size: 1.9, dampeningHz: 7500 },
      },
      {
        type: 'digi-comp',
        label: 'DIGI Comp',
        enabled: true,
        params: { attackMs: 18, releaseMs: 222, thresholdDb: -42.7, ratio: 6.7, kneeDb: 6.0 },
      },
      {
        type: 'gain',
        label: 'Gain',
        enabled: true,
        params: { gainDb: 0.0 },
      },
    ],
  },
  {
    name: 'Trouper Clear 2',
    description: 'Ultra-clean dry chest voice for sharp Carti/ATL staccato verses',
    author: '@iatrouper',
    category: 'Lead Vocal',
    fxChain: [
      {
        type: 'noise-gate',
        label: 'Noise Gate',
        enabled: true,
        params: { thresholdDb: -32.0, attackMs: 4, releaseMs: 160 },
      },
      {
        type: 'digi-comp',
        label: 'DIGI Comp',
        enabled: true,
        params: { attackMs: 2, releaseMs: 75, thresholdDb: -18.0, ratio: 4.5, kneeDb: 5.0 },
      },
      {
        type: 'deesser',
        label: 'DeEsser',
        enabled: true,
        params: { thresholdDb: -21.0, frequencyHz: 8500 },
      },
      {
        type: 'eq3-m',
        label: 'EQ3-M',
        enabled: true,
        params: { lowDb: -3.5, midDb: 1.2, highDb: 4.2, midSweepHz: 1800 },
      },
      {
        type: 'clean-limiter',
        label: 'Clean Limiter',
        enabled: true,
        params: { ceilingDb: -1.0, gainDb: 2.5, releaseMs: 70 },
      },
    ],
  },
  {
    name: 'Warm Saturation',
    description: 'Punchy, tight, analog-saturated vocal presence',
    author: '@iatrouper',
    category: 'Rage / Grit',
    fxChain: [
      {
        type: 'digi-comp',
        label: 'DIGI Comp',
        enabled: true,
        params: { attackMs: 3, releaseMs: 90, thresholdDb: -16.0, ratio: 5.0, kneeDb: 4.0 },
      },
      {
        type: 'warm-saturation',
        label: 'Warm Saturation',
        enabled: true,
        params: { drivePct: 38, warmthPct: 55, mixPct: 65 },
      },
      {
        type: 'eq3-m',
        label: 'EQ3-M',
        enabled: true,
        params: { lowDb: -2.0, midDb: 2.5, highDb: 3.5, midSweepHz: 1400 },
      },
      {
        type: 'clean-limiter',
        label: 'Clean Limiter',
        enabled: true,
        params: { ceilingDb: -0.8, gainDb: 3.0, releaseMs: 65 },
      },
    ],
  },
  {
    name: 'Grim Turnt',
    description: 'Heavy 2093 / Carti distortion + tight gate + cavernous dark tail',
    author: '@iatrouper',
    category: 'Rage / Grit',
    fxChain: [
      {
        type: 'noise-gate',
        label: 'Noise Gate',
        enabled: true,
        params: { thresholdDb: -28.0, attackMs: 3, releaseMs: 140 },
      },
      {
        type: 'warm-saturation',
        label: 'Warm Saturation',
        enabled: true,
        params: { drivePct: 48, warmthPct: 42, mixPct: 75 },
      },
      {
        type: 'digi-comp',
        label: 'DIGI Comp',
        enabled: true,
        params: { attackMs: 1, releaseMs: 55, thresholdDb: -20.0, ratio: 6.0, kneeDb: 3.0 },
      },
      {
        type: 'graphic-eq',
        label: 'Graphic EQ',
        enabled: true,
        params: { b100: -8.0, b200: 1.5, b400: 0.0, b800: -3.5, b1600: 5.5, b3200: 4.0, b6400: 2.0, levelDb: 0.0 },
      },
      {
        type: 'studio-reverb',
        label: 'Studio Reverb',
        enabled: true,
        params: { mixPct: 24, sizePct: 32, tonePct: 20 },
      },
      {
        type: 'clean-limiter',
        label: 'Clean Limiter',
        enabled: true,
        params: { ceilingDb: -0.6, gainDb: 4.0, releaseMs: 60 },
      },
    ],
  },
  {
    name: 'Fimiguerrero Glitch',
    description: 'UK underground gritty digital bite, wide HyperChorus & lush reverse wash tail',
    author: '@iatrouper',
    category: 'Underground / Glitch',
    fxChain: [
      {
        type: 'noise-gate',
        label: 'Noise Gate',
        enabled: true,
        params: { thresholdDb: -30.0, attackMs: 3, releaseMs: 145 },
      },
      {
        type: 'digi-comp',
        label: 'DIGI Comp',
        enabled: true,
        params: { attackMs: 1, releaseMs: 55, thresholdDb: -18.5, ratio: 5.5, kneeDb: 4.0 },
      },
      {
        type: 'bitcrusher',
        label: 'BitCrusher / Lo-Fi',
        enabled: true,
        params: { bits: 11, downsample: 3, toneHz: 11500, mixPct: 22 },
      },
      {
        type: 'graphic-eq',
        label: 'Graphic EQ',
        enabled: true,
        params: { b100: -8.0, b200: 0.0, b400: -1.5, b800: 2.5, b1600: 5.5, b3200: 4.0, b6400: 2.5, levelDb: 0.0 },
      },
      {
        type: 'hyper-chorus',
        label: 'HyperChorus',
        enabled: true,
        params: { rateHz: 1.4, depthMs: 9, widthPct: 78, mixPct: 28 },
      },
      {
        type: 'reverse-wash',
        label: 'Reverse Wash',
        enabled: true,
        params: { swellPct: 68, preDelayMs: 65, dampHz: 4200, mixPct: 24 },
      },
      {
        type: 'clean-limiter',
        label: 'Clean Limiter',
        enabled: true,
        params: { ceilingDb: -0.8, gainDb: 3.5, releaseMs: 65 },
      },
    ],
  },
  {
    name: 'Opium Rage (Carti)',
    description: 'Razor-sharp WLR/Music aggression with tube crunch, phone layer & Haas width',
    author: '@iatrouper',
    category: 'Opium / Rage',
    fxChain: [
      {
        type: 'noise-gate',
        label: 'Noise Gate',
        enabled: true,
        params: { thresholdDb: -27.5, attackMs: 2, releaseMs: 120 },
      },
      {
        type: 'warm-saturation',
        label: 'Warm Saturation',
        enabled: true,
        params: { drivePct: 54, warmthPct: 38, mixPct: 78 },
      },
      {
        type: 'digi-comp',
        label: 'DIGI Comp',
        enabled: true,
        params: { attackMs: 1, releaseMs: 50, thresholdDb: -21.0, ratio: 6.5, kneeDb: 2.5 },
      },
      {
        type: 'telephone',
        label: 'Telephone / Lo-Fi Box',
        enabled: true,
        params: { lowCutHz: 260, highCutHz: 4200, drivePct: 28, mixPct: 22 },
      },
      {
        type: 'eq3-m',
        label: 'EQ3-M',
        enabled: true,
        params: { lowDb: -4.0, midDb: 2.0, highDb: 6.2, midSweepHz: 2200 },
      },
      {
        type: 'd-delay',
        label: 'D-Delay',
        enabled: true,
        params: { timeHz: 0.055, feedbackPct: 14, hpHz: 600, lpHz: 3200, dryPct: 100, wetPct: 16, volumeDb: -6 },
      },
      {
        type: 'clean-limiter',
        label: 'Clean Limiter',
        enabled: true,
        params: { ceilingDb: -0.6, gainDb: 4.0, releaseMs: 60 },
      },
    ],
  },
  {
    name: 'Yeat Twin Bell',
    description: 'Futuristic alien bell modulation: HyperChorus + quantized bit sizzle + wide hall',
    author: '@iatrouper',
    category: 'Underground / Melodic',
    fxChain: [
      {
        type: 'noise-gate',
        label: 'Noise Gate',
        enabled: true,
        params: { thresholdDb: -31.0, attackMs: 4, releaseMs: 170 },
      },
      {
        type: 'digi-comp',
        label: 'DIGI Comp',
        enabled: true,
        params: { attackMs: 2, releaseMs: 70, thresholdDb: -18.0, ratio: 4.8, kneeDb: 5.0 },
      },
      {
        type: 'bitcrusher',
        label: 'BitCrusher / Lo-Fi',
        enabled: true,
        params: { bits: 10, downsample: 2, toneHz: 13000, mixPct: 18 },
      },
      {
        type: 'hyper-chorus',
        label: 'HyperChorus',
        enabled: true,
        params: { rateHz: 0.9, depthMs: 11, widthPct: 88, mixPct: 42 },
      },
      {
        type: 'studio-reverb',
        label: 'Studio Reverb',
        enabled: true,
        params: { mixPct: 28, sizePct: 42, tonePct: 38 },
      },
      {
        type: 'clean-limiter',
        label: 'Clean Limiter',
        enabled: true,
        params: { ceilingDb: -0.8, gainDb: 3.0, releaseMs: 75 },
      },
    ],
  },
  {
    name: 'Radio Lo-Fi Intro',
    description: 'Tight megaphone/telephone filter + reverse shimmer for hooks, ad-libs & beat intros',
    author: '@iatrouper',
    category: 'Ad-libs / Space',
    fxChain: [
      {
        type: 'telephone',
        label: 'Telephone / Lo-Fi Box',
        enabled: true,
        params: { lowCutHz: 360, highCutHz: 2600, drivePct: 42, mixPct: 82 },
      },
      {
        type: 'reverse-wash',
        label: 'Reverse Wash',
        enabled: true,
        params: { swellPct: 55, preDelayMs: 45, dampHz: 3600, mixPct: 26 },
      },
      {
        type: 'digi-comp',
        label: 'DIGI Comp',
        enabled: true,
        params: { attackMs: 2, releaseMs: 85, thresholdDb: -16.0, ratio: 4.0, kneeDb: 6.0 },
      },
    ],
  },
];

export function instantiatePresetChain(presetName: string): FxModule[] {
  const found = DEFAULT_FX_PRESETS.find((p) => p.name === presetName);
  if (!found) return [];
  return found.fxChain.map((mod) => ({
    ...mod,
    id: generateId(),
    params: { ...mod.params },
  }));
}

export function createDefaultFxModule(type: FxModuleType): FxModule {
  const templates: Record<FxModuleType, Omit<FxModule, 'id'>> = {
    'digi-comp': { type: 'digi-comp', label: 'DIGI Comp', enabled: true, params: { attackMs: 2, releaseMs: 70, thresholdDb: -18, ratio: 4, kneeDb: 6 } },
    'fbk-comp': { type: 'fbk-comp', label: 'FBK Compressor', enabled: true, params: { attackMs: 30, releaseMs: 450, thresholdDb: -12, ratio: 12, gainDb: 6 } },
    'noise-gate': { type: 'noise-gate', label: 'Noise Gate', enabled: true, params: { thresholdDb: -32, attackMs: 5, releaseMs: 180 } },
    'deesser': { type: 'deesser', label: 'DeEsser', enabled: true, params: { thresholdDb: -20, frequencyHz: 9500 } },
    'eq3-m': { type: 'eq3-m', label: 'EQ3-M', enabled: true, params: { lowDb: 0, midDb: 0, highDb: 4, midSweepHz: 2000 } },
    'graphic-eq': { type: 'graphic-eq', label: 'Graphic EQ', enabled: true, params: { b100: -4, b200: 0, b400: 0, b800: -2, b1600: 4, b3200: 3, b6400: 1, levelDb: 0 } },
    'studio-reverb': { type: 'studio-reverb', label: 'Studio Reverb', enabled: true, params: { mixPct: 22, sizePct: 25, tonePct: 30 } },
    'd-delay': { type: 'd-delay', label: 'D-Delay', enabled: true, params: { timeHz: 0.45, feedbackPct: 25, hpHz: 500, lpHz: 2000, dryPct: 100, wetPct: 22, volumeDb: 0 } },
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
  const base = templates[type];
  return { ...base, id: generateId(), params: { ...base.params } };
}

export interface CreateStudioProjectOptions {
  title?: string;
  bpm?: number;
  musicalKey?: string;
  template?: 'bigtrouper-stack' | 'blank';
  beatSongId?: string | null;
  lyricsId?: string | null;
}

export class StudioManager {
  private db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  async ensureSeededPresets(): Promise<void> {
    const now = new Date();
    for (const preset of DEFAULT_FX_PRESETS) {
      const existing = await this.db
        .select()
        .from(studioPresets)
        .where(eq(studioPresets.name, preset.name))
        .get();
      const serialized = JSON.stringify(
        preset.fxChain.map((m) => ({ ...m, id: generateId(), params: { ...m.params } }))
      );
      if (!existing) {
        await this.db.insert(studioPresets).values({
          id: generateId(),
          name: preset.name,
          description: preset.description,
          author: preset.author,
          category: preset.category,
          fxChainJson: serialized,
          isBuiltin: true,
          createdAt: now,
          updatedAt: now,
        });
      } else if (existing.isBuiltin) {
        // Keep built-in presets synced to calibrated DSP defaults without touching custom presets
        await this.db
          .update(studioPresets)
          .set({
            description: preset.description,
            fxChainJson: serialized,
            updatedAt: now,
          })
          .where(eq(studioPresets.id, existing.id));
      }
    }
  }

  async listPresets() {
    await this.ensureSeededPresets();
    const rows = await this.db
      .select()
      .from(studioPresets)
      .orderBy(desc(studioPresets.isBuiltin), asc(studioPresets.name))
      .all();
    return rows.map((r) => ({
      ...r,
      fxChain: JSON.parse(r.fxChainJson) as FxModule[],
    }));
  }

  async savePreset(input: { name: string; description?: string; category?: string; fxChain: FxModule[] }) {
    const cleanName = input.name.trim();
    if (!cleanName) throw new Error('Preset name cannot be empty');
    const now = new Date();
    const existing = await this.db.select().from(studioPresets).where(eq(studioPresets.name, cleanName)).get();
    const serialized = JSON.stringify(input.fxChain);

    if (existing) {
      await this.db
        .update(studioPresets)
        .set({
          description: input.description ?? existing.description,
          category: input.category ?? existing.category,
          fxChainJson: serialized,
          updatedAt: now,
        })
        .where(eq(studioPresets.id, existing.id));
      return await this.db.select().from(studioPresets).where(eq(studioPresets.id, existing.id)).get();
    }

    const row = {
      id: generateId(),
      name: cleanName,
      description: input.description || 'Custom Vibba Vocal Chain',
      author: 'BIGTROUPER',
      category: input.category || 'Custom',
      fxChainJson: serialized,
      isBuiltin: false,
      createdAt: now,
      updatedAt: now,
    };
    await this.db.insert(studioPresets).values(row);
    return row;
  }

  async deletePreset(id: string) {
    await this.db.delete(studioPresets).where(eq(studioPresets.id, id));
  }

  async listProjects() {
    const projects = await this.db.select().from(studioProjects).orderBy(desc(studioProjects.updatedAt)).all();
    const tracks = await this.db.select().from(studioTracks).all();
    const clips = await this.db.select().from(studioClips).all();

    return projects.map((p) => ({
      ...p,
      trackCount: tracks.filter((t) => t.projectId === p.id).length,
      clipCount: clips.filter((c) => c.projectId === p.id).length,
    }));
  }

  async getProject(projectId: string) {
    const project = await this.db.select().from(studioProjects).where(eq(studioProjects.id, projectId)).get();
    if (!project) return null;

    const rawTracks = await this.db
      .select()
      .from(studioTracks)
      .where(eq(studioTracks.projectId, projectId))
      .orderBy(asc(studioTracks.position))
      .all();

    const rawClips = await this.db
      .select()
      .from(studioClips)
      .where(eq(studioClips.projectId, projectId))
      .orderBy(asc(studioClips.startSeconds))
      .all();

    const parsedTracks = rawTracks.map((t) => ({
      ...t,
      color: normalizeBrandColor(t.color, t.trackType),
      fxChain: JSON.parse(t.fxChainJson || '[]') as FxModule[],
      automation: JSON.parse(t.automationJson || '[]') as AutomationPoint[],
    }));

    const parsedClips = rawClips.map((c) => {
      const parentTrack = parsedTracks.find((t) => t.id === c.trackId);
      return {
        ...c,
        color: parentTrack?.color || normalizeBrandColor(c.color, parentTrack?.trackType),
        peaks: JSON.parse(c.peaksJson || '[]') as number[],
      };
    });

    let linkedLyric = null;
    if (project.lyricsId) {
      linkedLyric = await this.db.select().from(lyrics).where(eq(lyrics.id, project.lyricsId)).get();
    }

    return {
      ...project,
      checklist: JSON.parse(project.checklistJson || '{}') as Record<string, boolean>,
      lastMetrics: project.lastMetricsJson ? JSON.parse(project.lastMetricsJson) : null,
      tracks: parsedTracks,
      clips: parsedClips,
      linkedLyric,
    };
  }

  async createProject(options: CreateStudioProjectOptions = {}) {
    await this.ensureSeededPresets();
    const now = new Date();

    let beatSong: any = null;
    if (options.beatSongId) {
      beatSong = await this.db.select().from(songs).where(eq(songs.id, options.beatSongId)).get();
    }

    const projectId = generateId();
    const projectTitle =
      options.title?.trim() || (beatSong ? `${beatSong.title} — Session` : 'Untitled Vibba Session');
    const bpm = options.bpm || beatSong?.bpm || 140;
    const musicalKey = options.musicalKey || beatSong?.musicalKey || 'F# min';

    await this.db.insert(studioProjects).values({
      id: projectId,
      title: projectTitle,
      bpm,
      timeSigNum: 4,
      timeSigDen: 4,
      musicalKey,
      masterVolumeDb: 0,
      masteringPreset: 'none',
      snapToGrid: true,
      metronomeEnabled: false,
      countInBars: 1,
      loopEnabled: false,
      loopStartBar: 1,
      loopEndBar: 9,
      lyricsId: options.lyricsId || null,
      coverArt: beatSong?.coverArt || null,
      createdAt: now,
      updatedAt: now,
    });

    const template = options.template || 'bigtrouper-stack';
    let beatTrackId: string | null = null;

    if (template === 'bigtrouper-stack') {
      const stackTracks = [
        { name: beatSong ? beatSong.title : 'Beat / Instrumental', trackType: 'beat', preset: 'None', volumeDb: 0, pan: 0, armed: false, color: '#94a3b8' },
        { name: 'Lead — BIGTROUPER', trackType: 'vocal', preset: 'BIGTROUPER', volumeDb: 0, pan: 0, armed: true, color: '#24CF5F' },
        { name: 'Ad-Libs — Ambient Wind', trackType: 'vocal', preset: 'Ambient Wind', volumeDb: -2.0, pan: 0, armed: false, color: '#2dd4bf' },
        { name: 'Glow Layer (L)', trackType: 'vocal', preset: 'Problems New Glow Sound', volumeDb: -9.5, pan: -22, armed: false, color: '#eab308' },
        { name: 'Angelic Tay (Center)', trackType: 'vocal', preset: 'Angelic Tay *', volumeDb: -1.5, pan: 0, armed: false, color: '#38bdf8' },
        { name: 'Angelic Tay (R)', trackType: 'vocal', preset: 'Angelic Tay', volumeDb: -5.5, pan: 19, armed: false, color: '#fb7185' },
      ];

      for (let i = 0; i < stackTracks.length; i++) {
        const spec = stackTracks[i];
        const trackId = generateId();
        if (i === 0) beatTrackId = trackId;
        await this.db.insert(studioTracks).values({
          id: trackId,
          projectId,
          name: spec.name,
          position: i,
          trackType: spec.trackType,
          volumeDb: spec.volumeDb,
          pan: spec.pan,
          reverbSend: 0,
          muted: false,
          solo: false,
          armed: spec.armed,
          monitoring: false,
          fxPresetName: spec.preset,
          fxBlend: 100,
          fxBypass: false,
          fxChainJson: JSON.stringify(instantiatePresetChain(spec.preset)),
          autopitchEnabled: false,
          autopitchStyle: 'Dark Carti',
          autopitchAmount: 88,
          autopitchRetuneMs: 3,
          autopitchFormant: 0,
          autopitchHumanize: 10,
          color: spec.color,
          createdAt: now,
          updatedAt: now,
        });
      }
    } else {
      const tBeat = generateId();
      beatTrackId = tBeat;
      await this.db.insert(studioTracks).values({
        id: tBeat,
        projectId,
        name: beatSong ? beatSong.title : 'Beat',
        position: 0,
        trackType: 'beat',
        volumeDb: 0,
        pan: 0,
        reverbSend: 0,
        muted: false,
        solo: false,
        armed: false,
        monitoring: false,
        fxPresetName: 'None',
        fxBlend: 100,
        fxBypass: false,
        fxChainJson: '[]',
        color: '#94a3b8',
        createdAt: now,
        updatedAt: now,
      });

      await this.db.insert(studioTracks).values({
        id: generateId(),
        projectId,
        name: 'Lead Vocal',
        position: 1,
        trackType: 'vocal',
        volumeDb: 0,
        pan: 0,
        reverbSend: 0,
        muted: false,
        solo: false,
        armed: true,
        monitoring: false,
        fxPresetName: 'BIGTROUPER',
        fxBlend: 100,
        fxBypass: false,
        fxChainJson: JSON.stringify(instantiatePresetChain('BIGTROUPER')),
        color: '#24CF5F',
        createdAt: now,
        updatedAt: now,
      });
    }

    // Place the chosen beat clip automatically on Track 01
    if (beatSong && beatTrackId) {
      const dur = beatSong.duration && beatSong.duration > 0 ? beatSong.duration : 180;
      await this.db.insert(studioClips).values({
        id: generateId(),
        projectId,
        trackId: beatTrackId,
        name: beatSong.title,
        filePath: beatSong.filePath,
        startSeconds: 0,
        offsetSeconds: 0,
        durationSeconds: dur,
        sourceDurationSeconds: dur,
        gainDb: 0,
        pitchSemitones: 0,
        playbackRate: 1,
        fadeInSeconds: 0,
        fadeOutSeconds: 0,
        reversed: false,
        muted: false,
        peaksJson: '[]',
        color: '#94a3b8',
        createdAt: now,
        updatedAt: now,
      });
    }

    return await this.getProject(projectId);
  }

  async updateProject(
    projectId: string,
    updates: Partial<{
      title: string;
      bpm: number;
      timeSigNum: number;
      timeSigDen: number;
      musicalKey: string;
      masterVolumeDb: number;
      masteringPreset: string;
      snapToGrid: boolean;
      metronomeEnabled: boolean;
      countInBars: number;
      loopEnabled: boolean;
      loopStartBar: number;
      loopEndBar: number;
      lyricsId: string | null;
      artist: string;
      album: string;
      genre: string;
      producer: string;
      songwriters: string;
      isrc: string;
      upc: string;
      copyright: string;
      explicit: boolean;
      coverArt: string | null;
      sampleRate: number;
      bitDepth: number;
      loudnessTarget: string;
      inputLatencyMs: number;
      referenceSongId: string | null;
      checklist: Record<string, boolean>;
      description: string;
      tags: string;
      recordLabel: string;
      releaseDate: string;
      lastMetrics: Record<string, any> | null;
    }>
  ) {
    const { checklist, lastMetrics, ...rest } = updates;
    const patch: Record<string, any> = { ...rest, updatedAt: new Date() };
    if (checklist !== undefined) {
      patch.checklistJson = JSON.stringify(checklist);
    }
    if (lastMetrics !== undefined) {
      patch.lastMetricsJson = JSON.stringify(lastMetrics);
    }
    await this.db
      .update(studioProjects)
      .set(patch)
      .where(eq(studioProjects.id, projectId));
    const row = await this.db.select().from(studioProjects).where(eq(studioProjects.id, projectId)).get();
    return row
      ? {
          ...row,
          checklist: JSON.parse(row.checklistJson || '{}') as Record<string, boolean>,
          lastMetrics: row.lastMetricsJson ? JSON.parse(row.lastMetricsJson) : null,
        }
      : null;
  }

  async collectAllAndSave(projectId: string, baseDir: string): Promise<{ copiedCount: number; audioDir: string }> {
    const audioDir = path.join(baseDir, 'studio', projectId, 'audio');
    await fs.promises.mkdir(audioDir, { recursive: true });
    const clips = await this.db
      .select()
      .from(studioClips)
      .where(eq(studioClips.projectId, projectId))
      .all();

    let copiedCount = 0;
    const copiedMap = new Map<string, string>();

    for (const clip of clips) {
      if (!clip.filePath || !fs.existsSync(clip.filePath)) continue;
      if (clip.filePath.startsWith(audioDir)) continue;

      let dest = copiedMap.get(clip.filePath);
      if (!dest) {
        const baseName = path.basename(clip.filePath).replace(/[/\\?%*:|"<>]/g, '-');
        dest = path.join(audioDir, baseName);
        if (fs.existsSync(dest) && path.resolve(dest) !== path.resolve(clip.filePath)) {
          const ext = path.extname(baseName);
          const stem = path.basename(baseName, ext);
          dest = path.join(audioDir, `${stem}-${clip.id.slice(0, 6)}${ext}`);
        }
        await fs.promises.copyFile(clip.filePath, dest);
        copiedMap.set(clip.filePath, dest);
        copiedCount++;
      }

      await this.db
        .update(studioClips)
        .set({ filePath: dest, updatedAt: new Date() })
        .where(eq(studioClips.id, clip.id));
    }

    await this.db
      .update(studioProjects)
      .set({ collectedAt: new Date(), updatedAt: new Date() })
      .where(eq(studioProjects.id, projectId));

    return { copiedCount, audioDir };
  }

  async deleteProject(projectId: string) {
    await this.db.delete(studioProjects).where(eq(studioProjects.id, projectId));
  }

  async addTrack(
    projectId: string,
    options: { name?: string; trackType?: 'beat' | 'vocal'; presetName?: string; color?: string } = {}
  ) {
    const existing = await this.db
      .select()
      .from(studioTracks)
      .where(eq(studioTracks.projectId, projectId))
      .all();
    const position = existing.length;
    const presetName = options.presetName || (options.trackType === 'beat' ? 'None' : 'BIGTROUPER');
    const now = new Date();
    const track = {
      id: generateId(),
      projectId,
      name: options.name || `Vocal ${position + 1}`,
      position,
      trackType: options.trackType || 'vocal',
      volumeDb: 0,
      pan: 0,
      reverbSend: 0,
      muted: false,
      solo: false,
      armed: false,
      monitoring: false,
      fxPresetName: presetName,
      fxBlend: 100,
      fxBypass: false,
      fxChainJson: JSON.stringify(instantiatePresetChain(presetName)),
      autopitchEnabled: false,
      autopitchStyle: 'Dark Carti',
      autopitchAmount: 88,
      autopitchRetuneMs: 3,
      autopitchFormant: 0,
      autopitchHumanize: 10,
      busGroup: 'master',
      sidechainDucking: false,
      automationJson: '[]',
      color: options.color || VIBBA_TRACK_PALETTE[position % VIBBA_TRACK_PALETTE.length],
      createdAt: now,
      updatedAt: now,
    };

    await this.db.insert(studioTracks).values(track);
    await this.db.update(studioProjects).set({ updatedAt: now }).where(eq(studioProjects.id, projectId));
    return {
      ...track,
      fxChain: JSON.parse(track.fxChainJson) as FxModule[],
      automation: [] as AutomationPoint[],
    };
  }

  async updateTrack(
    trackId: string,
    updates: Partial<{
      name: string;
      position: number;
      volumeDb: number;
      pan: number;
      reverbSend: number;
      muted: boolean;
      solo: boolean;
      armed: boolean;
      monitoring: boolean;
      fxPresetName: string;
      fxBlend: number;
      fxBypass: boolean;
      fxChain: FxModule[];
      autopitchEnabled: boolean;
      autopitchStyle: string;
      autopitchAmount: number;
      autopitchRetuneMs: number;
      autopitchFormant: number;
      autopitchHumanize: number;
      busGroup: string;
      sidechainDucking: boolean;
      automation: AutomationPoint[];
      color: string;
    }>
  ) {
    const { fxChain, automation, ...rest } = updates;
    const patch: Record<string, any> = { ...rest, updatedAt: new Date() };
    if (fxChain !== undefined) {
      patch.fxChainJson = JSON.stringify(fxChain);
    }
    if (automation !== undefined) {
      patch.automationJson = JSON.stringify(automation);
    }

    await this.db.update(studioTracks).set(patch).where(eq(studioTracks.id, trackId));
    const updated = await this.db.select().from(studioTracks).where(eq(studioTracks.id, trackId)).get();
    if (!updated) return null;
    await this.db.update(studioProjects).set({ updatedAt: new Date() }).where(eq(studioProjects.id, updated.projectId));
    return {
      ...updated,
      fxChain: JSON.parse(updated.fxChainJson || '[]') as FxModule[],
      automation: JSON.parse(updated.automationJson || '[]') as AutomationPoint[],
    };
  }

  async deleteTrack(trackId: string) {
    const existing = await this.db.select().from(studioTracks).where(eq(studioTracks.id, trackId)).get();
    await this.db.delete(studioTracks).where(eq(studioTracks.id, trackId));
    if (existing) {
      await this.db
        .update(studioProjects)
        .set({ updatedAt: new Date() })
        .where(eq(studioProjects.id, existing.projectId));
    }
  }

  private async resolveTrackOverlaps(
    trackId: string,
    anchorStart: number,
    anchorEnd: number,
    excludeClipId?: string
  ) {
    const now = new Date();
    const existingOnTrack = await this.db
      .select()
      .from(studioClips)
      .where(eq(studioClips.trackId, trackId))
      .all();

    for (const existing of existingOnTrack) {
      if (excludeClipId && existing.id === excludeClipId) continue;
      const exStart = existing.startSeconds;
      const exEnd = existing.startSeconds + existing.durationSeconds;
      if (exEnd <= anchorStart + 0.02 || exStart >= anchorEnd - 0.02) {
        continue;
      }

      const peaks = JSON.parse(existing.peaksJson || '[]') as number[];
      const rate = existing.playbackRate || 1;

      if (exStart >= anchorStart - 0.02 && exEnd <= anchorEnd + 0.02) {
        await this.db.delete(studioClips).where(eq(studioClips.id, existing.id));
      } else if (exStart < anchorStart && exEnd > anchorEnd) {
        const leftDur = anchorStart - exStart;
        const rightStart = anchorEnd;
        const rightDur = exEnd - anchorEnd;
        const leftRatio = leftDur / existing.durationSeconds;
        const rightStartRatio = (anchorEnd - exStart) / existing.durationSeconds;
        const leftPeaks = peaks.slice(0, Math.max(1, Math.floor(peaks.length * leftRatio)));
        const rightPeaks = peaks.slice(Math.floor(peaks.length * rightStartRatio));

        await this.db
          .update(studioClips)
          .set({
            durationSeconds: leftDur,
            fadeOutSeconds: 0,
            peaksJson: JSON.stringify(leftPeaks),
            updatedAt: now,
          })
          .where(eq(studioClips.id, existing.id));

        await this.db.insert(studioClips).values({
          ...existing,
          id: generateId(),
          startSeconds: rightStart,
          offsetSeconds: existing.offsetSeconds + (anchorEnd - exStart) * rate,
          durationSeconds: rightDur,
          fadeInSeconds: 0,
          peaksJson: JSON.stringify(rightPeaks),
          createdAt: now,
          updatedAt: now,
        });
      } else if (exStart < anchorStart) {
        const leftDur = Math.max(0.05, anchorStart - exStart);
        const ratio = leftDur / existing.durationSeconds;
        const leftPeaks = peaks.slice(0, Math.max(1, Math.floor(peaks.length * ratio)));
        await this.db
          .update(studioClips)
          .set({
            durationSeconds: leftDur,
            fadeOutSeconds: Math.min(existing.fadeOutSeconds, leftDur * 0.5),
            peaksJson: JSON.stringify(leftPeaks),
            updatedAt: now,
          })
          .where(eq(studioClips.id, existing.id));
      } else {
        const cutSec = anchorEnd - exStart;
        const rightDur = Math.max(0.05, exEnd - anchorEnd);
        const ratio = cutSec / existing.durationSeconds;
        const rightPeaks = peaks.slice(Math.floor(peaks.length * ratio));
        await this.db
          .update(studioClips)
          .set({
            startSeconds: anchorEnd,
            offsetSeconds: existing.offsetSeconds + cutSec * rate,
            durationSeconds: rightDur,
            fadeInSeconds: Math.min(existing.fadeInSeconds, rightDur * 0.5),
            peaksJson: JSON.stringify(rightPeaks),
            updatedAt: now,
          })
          .where(eq(studioClips.id, existing.id));
      }
    }
  }

  async addClip(input: {
    projectId: string;
    trackId: string;
    name: string;
    filePath: string;
    startSeconds?: number;
    offsetSeconds?: number;
    durationSeconds: number;
    sourceDurationSeconds?: number;
    peaks?: number[];
    color?: string;
    overwriteOverlap?: boolean;
  }) {
    const now = new Date();
    const recStart = input.startSeconds ?? 0;
    const recEnd = recStart + input.durationSeconds;

    if (input.overwriteOverlap) {
      await this.resolveTrackOverlaps(input.trackId, recStart, recEnd);
    }

    const clip = {
      id: generateId(),
      projectId: input.projectId,
      trackId: input.trackId,
      name: input.name,
      filePath: input.filePath,
      startSeconds: recStart,
      offsetSeconds: input.offsetSeconds ?? 0,
      durationSeconds: input.durationSeconds,
      sourceDurationSeconds: input.sourceDurationSeconds ?? input.durationSeconds,
      gainDb: 0,
      pitchSemitones: 0,
      playbackRate: 1,
      fadeInSeconds: 0,
      fadeOutSeconds: 0,
      reversed: false,
      muted: false,
      peaksJson: JSON.stringify(input.peaks || []),
      color: input.color || '#24CF5F',
      createdAt: now,
      updatedAt: now,
    };

    await this.db.insert(studioClips).values(clip);
    await this.db.update(studioProjects).set({ updatedAt: now }).where(eq(studioProjects.id, input.projectId));

    // Return refreshed track clips so caller has exact trimmed/split state
    const updatedTrackClips = await this.db
      .select()
      .from(studioClips)
      .where(eq(studioClips.trackId, input.trackId))
      .orderBy(asc(studioClips.startSeconds))
      .all();

    return {
      clip: { ...clip, peaks: input.peaks || [] },
      trackClips: updatedTrackClips.map((c) => ({
        ...c,
        peaks: JSON.parse(c.peaksJson || '[]') as number[],
      })),
    };
  }

  async updateClip(
    clipId: string,
    updates: Partial<{
      trackId: string;
      name: string;
      filePath: string;
      startSeconds: number;
      offsetSeconds: number;
      durationSeconds: number;
      sourceDurationSeconds: number;
      gainDb: number;
      pitchSemitones: number;
      playbackRate: number;
      fadeInSeconds: number;
      fadeOutSeconds: number;
      reversed: boolean;
      muted: boolean;
      peaks: number[];
      color: string;
      resolveOverlap: boolean;
    }>
  ) {
    const { peaks, resolveOverlap, ...rest } = updates;
    const patch: Record<string, any> = { ...rest, updatedAt: new Date() };
    if (peaks !== undefined) {
      patch.peaksJson = JSON.stringify(peaks);
    }

    await this.db.update(studioClips).set(patch).where(eq(studioClips.id, clipId));
    const updated = await this.db.select().from(studioClips).where(eq(studioClips.id, clipId)).get();
    if (!updated) return null;

    const shouldResolveOverlap =
      resolveOverlap === true ||
      (resolveOverlap !== false &&
        ('startSeconds' in updates || 'durationSeconds' in updates || 'trackId' in updates));

    let trackClips: any[] | undefined;
    if (shouldResolveOverlap) {
      await this.resolveTrackOverlaps(
        updated.trackId,
        updated.startSeconds,
        updated.startSeconds + updated.durationSeconds,
        updated.id
      );
      const refreshed = await this.db
        .select()
        .from(studioClips)
        .where(eq(studioClips.trackId, updated.trackId))
        .orderBy(asc(studioClips.startSeconds))
        .all();
      trackClips = refreshed.map((c) => ({ ...c, peaks: JSON.parse(c.peaksJson || '[]') as number[] }));
    }

    await this.db
      .update(studioProjects)
      .set({ updatedAt: new Date() })
      .where(eq(studioProjects.id, updated.projectId));
    return {
      ...updated,
      peaks: JSON.parse(updated.peaksJson || '[]') as number[],
      trackClips,
    };
  }

  async deleteClip(clipId: string) {
    const existing = await this.db.select().from(studioClips).where(eq(studioClips.id, clipId)).get();
    await this.db.delete(studioClips).where(eq(studioClips.id, clipId));
    if (existing) {
      await this.db
        .update(studioProjects)
        .set({ updatedAt: new Date() })
        .where(eq(studioProjects.id, existing.projectId));
    }
  }

  async splitClip(clipId: string, splitTimelineSeconds: number) {
    const clip = await this.db.select().from(studioClips).where(eq(studioClips.id, clipId)).get();
    if (!clip) throw new Error('Clip not found');

    const relSplit = splitTimelineSeconds - clip.startSeconds;
    if (relSplit <= 0.05 || relSplit >= clip.durationSeconds - 0.05) {
      throw new Error('Playhead must be inside the selected clip to split');
    }

    const ratio = relSplit / clip.durationSeconds;
    const peaks = JSON.parse(clip.peaksJson || '[]') as number[];
    const splitPeakIdx = Math.floor(peaks.length * ratio);
    const leftPeaks = peaks.slice(0, splitPeakIdx);
    const rightPeaks = peaks.slice(splitPeakIdx);

    const leftDuration = relSplit;
    const rightDuration = clip.durationSeconds - relSplit;
    const sourceShift = relSplit * clip.playbackRate;

    const now = new Date();
    await this.db
      .update(studioClips)
      .set({
        durationSeconds: leftDuration,
        fadeOutSeconds: 0,
        peaksJson: JSON.stringify(leftPeaks),
        updatedAt: now,
      })
      .where(eq(studioClips.id, clip.id));

    const rightClip = {
      id: generateId(),
      projectId: clip.projectId,
      trackId: clip.trackId,
      name: clip.name,
      filePath: clip.filePath,
      startSeconds: clip.startSeconds + leftDuration,
      offsetSeconds: clip.offsetSeconds + sourceShift,
      durationSeconds: rightDuration,
      sourceDurationSeconds: clip.sourceDurationSeconds,
      gainDb: clip.gainDb,
      pitchSemitones: clip.pitchSemitones,
      playbackRate: clip.playbackRate,
      fadeInSeconds: 0,
      fadeOutSeconds: clip.fadeOutSeconds,
      reversed: clip.reversed,
      muted: clip.muted,
      peaksJson: JSON.stringify(rightPeaks),
      color: clip.color,
      createdAt: now,
      updatedAt: now,
    };

    await this.db.insert(studioClips).values(rightClip);
    await this.db
      .update(studioProjects)
      .set({ updatedAt: now })
      .where(eq(studioProjects.id, clip.projectId));

    return {
      leftClip: { ...(await this.db.select().from(studioClips).where(eq(studioClips.id, clip.id)).get())!, peaks: leftPeaks },
      rightClip: { ...rightClip, peaks: rightPeaks },
    };
  }

  async duplicateClip(clipId: string) {
    const clip = await this.db.select().from(studioClips).where(eq(studioClips.id, clipId)).get();
    if (!clip) throw new Error('Clip not found');

    const now = new Date();
    const copy = {
      ...clip,
      id: generateId(),
      startSeconds: clip.startSeconds + clip.durationSeconds,
      createdAt: now,
      updatedAt: now,
    };
    await this.db.insert(studioClips).values(copy);
    await this.db
      .update(studioProjects)
      .set({ updatedAt: now })
      .where(eq(studioProjects.id, clip.projectId));
    return { ...copy, peaks: JSON.parse(copy.peaksJson || '[]') as number[] };
  }

  /**
   * Atomically restore an entire studio session snapshot (project settings, all tracks, and all clips).
   * Re-inserts deleted clips/tracks with their original IDs and removes any tracks/clips added after the snapshot.
   */
  async restoreProjectSnapshot(projectId: string, snapshot: any) {
    const existing = await this.db.select().from(studioProjects).where(eq(studioProjects.id, projectId)).get();
    if (!existing) throw new Error('Project not found');

    const now = new Date();
    const safeLyricsId = snapshot.lyricsId
      ? (await this.db.select({ id: lyrics.id }).from(lyrics).where(eq(lyrics.id, snapshot.lyricsId)).get())?.id ?? null
      : null;

    this.db.transaction((tx) => {
      tx.update(studioProjects)
        .set({
          title: snapshot.title ?? existing.title,
          bpm: Number(snapshot.bpm ?? existing.bpm),
          timeSigNum: Number(snapshot.timeSigNum ?? existing.timeSigNum),
          timeSigDen: Number(snapshot.timeSigDen ?? existing.timeSigDen),
          musicalKey: snapshot.musicalKey ?? existing.musicalKey,
          masterVolumeDb: Number(snapshot.masterVolumeDb ?? existing.masterVolumeDb),
          masteringPreset: snapshot.masteringPreset ?? existing.masteringPreset,
          snapToGrid: snapshot.snapToGrid !== undefined ? Boolean(snapshot.snapToGrid) : existing.snapToGrid,
          metronomeEnabled: snapshot.metronomeEnabled !== undefined ? Boolean(snapshot.metronomeEnabled) : existing.metronomeEnabled,
          countInBars: Number(snapshot.countInBars ?? existing.countInBars),
          loopEnabled: snapshot.loopEnabled !== undefined ? Boolean(snapshot.loopEnabled) : existing.loopEnabled,
          loopStartBar: Number(snapshot.loopStartBar ?? existing.loopStartBar),
          loopEndBar: Number(snapshot.loopEndBar ?? existing.loopEndBar),
          lyricsId: safeLyricsId,
          artist: snapshot.artist ?? existing.artist,
          album: snapshot.album ?? existing.album,
          genre: snapshot.genre ?? existing.genre,
          producer: snapshot.producer ?? existing.producer,
          songwriters: snapshot.songwriters ?? existing.songwriters,
          isrc: snapshot.isrc ?? existing.isrc,
          upc: snapshot.upc ?? existing.upc,
          copyright: snapshot.copyright ?? existing.copyright,
          explicit: snapshot.explicit !== undefined ? Boolean(snapshot.explicit) : existing.explicit,
          coverArt: snapshot.coverArt !== undefined ? snapshot.coverArt : existing.coverArt,
          sampleRate: Number(snapshot.sampleRate ?? existing.sampleRate),
          bitDepth: Number(snapshot.bitDepth ?? existing.bitDepth),
          loudnessTarget: snapshot.loudnessTarget ?? existing.loudnessTarget,
          inputLatencyMs: Number(snapshot.inputLatencyMs ?? existing.inputLatencyMs),
          referenceSongId: snapshot.referenceSongId !== undefined ? snapshot.referenceSongId : existing.referenceSongId,
          checklistJson: snapshot.checklist ? JSON.stringify(snapshot.checklist) : existing.checklistJson,
          description: snapshot.description ?? existing.description,
          tags: snapshot.tags ?? existing.tags,
          recordLabel: snapshot.recordLabel ?? existing.recordLabel,
          releaseDate: snapshot.releaseDate ?? existing.releaseDate,
          updatedAt: now,
        })
        .where(eq(studioProjects.id, projectId))
        .run();

      tx.delete(studioClips).where(eq(studioClips.projectId, projectId)).run();
      tx.delete(studioTracks).where(eq(studioTracks.projectId, projectId)).run();

      const tracksList: any[] = Array.isArray(snapshot.tracks) ? snapshot.tracks : [];
      const validTrackIds = new Set<string>();
      for (let i = 0; i < tracksList.length; i++) {
        const tr = tracksList[i];
        const trackId = String(tr.id || generateId());
        validTrackIds.add(trackId);
        tx.insert(studioTracks)
          .values({
            id: trackId,
            projectId,
            name: String(tr.name || `Track ${i + 1}`),
            position: typeof tr.position === 'number' ? tr.position : i,
            trackType: tr.trackType === 'beat' ? 'beat' : 'vocal',
            volumeDb: Number(tr.volumeDb ?? 0),
            pan: Math.round(Number(tr.pan ?? 0)),
            reverbSend: Math.round(Number(tr.reverbSend ?? 0)),
            muted: Boolean(tr.muted),
            solo: Boolean(tr.solo),
            armed: Boolean(tr.armed),
            monitoring: Boolean(tr.monitoring),
            fxPresetName: String(tr.fxPresetName || 'None'),
            fxBlend: Math.round(Number(tr.fxBlend ?? 100)),
            fxBypass: Boolean(tr.fxBypass),
            fxChainJson: typeof tr.fxChainJson === 'string' ? tr.fxChainJson : JSON.stringify(tr.fxChain || []),
            autopitchEnabled: Boolean(tr.autopitchEnabled),
            autopitchStyle: String(tr.autopitchStyle || 'Dark Carti'),
            autopitchAmount: Math.round(Number(tr.autopitchAmount ?? 88)),
            autopitchRetuneMs: Number(tr.autopitchRetuneMs ?? 4),
            autopitchFormant: Number(tr.autopitchFormant ?? 0),
            autopitchHumanize: Math.round(Number(tr.autopitchHumanize ?? 12)),
            busGroup: String(tr.busGroup || 'master'),
            sidechainDucking: Boolean(tr.sidechainDucking),
            automationJson:
              typeof tr.automationJson === 'string' ? tr.automationJson : JSON.stringify(tr.automation || []),
            color: normalizeBrandColor(tr.color, tr.trackType),
            createdAt: tr.createdAt ? new Date(tr.createdAt) : now,
            updatedAt: now,
          })
          .run();
      }

      const clipsList: any[] = Array.isArray(snapshot.clips) ? snapshot.clips : [];
      for (const cl of clipsList) {
        if (!validTrackIds.has(cl.trackId)) continue;
        tx.insert(studioClips)
          .values({
            id: String(cl.id || generateId()),
            projectId,
            trackId: cl.trackId,
            name: String(cl.name || 'Clip'),
            filePath: String(cl.filePath || ''),
            startSeconds: Number(cl.startSeconds ?? 0),
            offsetSeconds: Number(cl.offsetSeconds ?? 0),
            durationSeconds: Number(cl.durationSeconds ?? 0),
            sourceDurationSeconds: Number(cl.sourceDurationSeconds ?? cl.durationSeconds ?? 0),
            gainDb: Number(cl.gainDb ?? 0),
            pitchSemitones: Number(cl.pitchSemitones ?? 0),
            playbackRate: Number(cl.playbackRate ?? 1),
            fadeInSeconds: Number(cl.fadeInSeconds ?? 0),
            fadeOutSeconds: Number(cl.fadeOutSeconds ?? 0),
            reversed: Boolean(cl.reversed),
            muted: Boolean(cl.muted),
            peaksJson: typeof cl.peaksJson === 'string' ? cl.peaksJson : JSON.stringify(cl.peaks || []),
            color: String(cl.color || '#24CF5F'),
            createdAt: cl.createdAt ? new Date(cl.createdAt) : now,
            updatedAt: now,
          })
          .run();
      }
    });

    return await this.getProject(projectId);
  }

  async saveSnapshot(
    projectId: string,
    label: string,
    kind: 'auto' | 'manual' = 'auto',
    rawSnapshot?: any
  ) {
    const snapSource = rawSnapshot || (await this.getProject(projectId));
    if (!snapSource) throw new Error('Project not found');
    const { linkedLyric: _ignored, ...cleanSnap } = snapSource;
    const tracks = Array.isArray(cleanSnap.tracks) ? cleanSnap.tracks : [];
    const clips = Array.isArray(cleanSnap.clips) ? cleanSnap.clips : [];
    const now = new Date();
    const row = {
      id: generateId(),
      projectId,
      label: (label || 'Edit').trim().slice(0, 140),
      kind,
      trackCount: tracks.length,
      clipCount: clips.length,
      snapshotJson: JSON.stringify(cleanSnap),
      createdAt: now,
    };

    await this.db.insert(studioSnapshots).values(row);

    // Prune oldest auto checkpoints past 200 per project (keep all manual versions forever)
    if (kind === 'auto') {
      const autoRows = await this.db
        .select({ id: studioSnapshots.id, kind: studioSnapshots.kind })
        .from(studioSnapshots)
        .where(eq(studioSnapshots.projectId, projectId))
        .orderBy(desc(studioSnapshots.createdAt), desc(sql`rowid`))
        .all();
      const autoIds = autoRows.filter((r) => r.kind === 'auto').map((r) => r.id);
      if (autoIds.length > 200) {
        for (const staleId of autoIds.slice(200)) {
          await this.db.delete(studioSnapshots).where(eq(studioSnapshots.id, staleId));
        }
      }
    }

    return {
      id: row.id,
      projectId: row.projectId,
      label: row.label,
      kind: row.kind as 'auto' | 'manual',
      trackCount: row.trackCount,
      clipCount: row.clipCount,
      createdAt: row.createdAt,
    };
  }

  async listSnapshots(projectId: string, includePayloadLimit = 0) {
    const rows = await this.db
      .select()
      .from(studioSnapshots)
      .where(eq(studioSnapshots.projectId, projectId))
      .orderBy(desc(studioSnapshots.createdAt), desc(sql`rowid`))
      .all();

    return rows.map((r, idx) => ({
      id: r.id,
      projectId: r.projectId,
      label: r.label,
      kind: (r.kind === 'manual' ? 'manual' : 'auto') as 'auto' | 'manual',
      trackCount: r.trackCount,
      clipCount: r.clipCount,
      createdAt: r.createdAt,
      snapshot: idx < includePayloadLimit ? JSON.parse(r.snapshotJson) : undefined,
    }));
  }

  async getSnapshot(snapshotId: string) {
    const row = await this.db.select().from(studioSnapshots).where(eq(studioSnapshots.id, snapshotId)).get();
    if (!row) return null;
    return {
      id: row.id,
      projectId: row.projectId,
      label: row.label,
      kind: (row.kind === 'manual' ? 'manual' : 'auto') as 'auto' | 'manual',
      trackCount: row.trackCount,
      clipCount: row.clipCount,
      createdAt: row.createdAt,
      snapshot: JSON.parse(row.snapshotJson),
    };
  }

  async deleteSnapshot(snapshotId: string) {
    await this.db.delete(studioSnapshots).where(eq(studioSnapshots.id, snapshotId));
  }
}
