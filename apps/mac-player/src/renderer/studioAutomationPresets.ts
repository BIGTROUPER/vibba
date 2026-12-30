import type { AutomationParam, AutomationPoint, StudioTrackData } from './studioAudioEngine';

export interface AutoParamMeta {
  key: AutomationParam;
  shortLabel: string;
  label: string;
  color: string;
  min: number;
  max: number;
  step: number;
  isLog?: boolean;
  defaultFromTrack: (track: StudioTrackData) => number;
  formatValue: (val: number) => string;
}

export const AUTO_PARAM_META: Record<AutomationParam, AutoParamMeta> = {
  volume: {
    key: 'volume',
    shortLabel: 'Vol',
    label: 'Volume',
    color: '#38bdf8',
    min: -24,
    max: 6,
    step: 0.5,
    defaultFromTrack: (t) => t.volumeDb ?? 0,
    formatValue: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)} dB`,
  },
  pan: {
    key: 'pan',
    shortLabel: 'Pan',
    label: 'Stereo Pan',
    color: '#2dd4bf',
    min: -100,
    max: 100,
    step: 5,
    defaultFromTrack: (t) => t.pan ?? 0,
    formatValue: (v) => (Math.abs(v) < 2 ? 'Center' : v < 0 ? `L${Math.round(Math.abs(v))}` : `R${Math.round(v)}`),
  },
  reverb: {
    key: 'reverb',
    shortLabel: 'Verb',
    label: 'Reverb Send',
    color: '#24CF5F',
    min: 0,
    max: 100,
    step: 1,
    defaultFromTrack: (t) => t.reverbSend ?? 0,
    formatValue: (v) => `${Math.round(v)}%`,
  },
  delay: {
    key: 'delay',
    shortLabel: 'Dly',
    label: 'Delay Throw',
    color: '#eab308',
    min: 0,
    max: 100,
    step: 1,
    defaultFromTrack: () => 0,
    formatValue: (v) => `${Math.round(v)}%`,
  },
  filter: {
    key: 'filter',
    shortLabel: 'Filt',
    label: 'LP Filter',
    color: '#fb7185',
    min: 140,
    max: 18500,
    step: 20,
    isLog: true,
    defaultFromTrack: () => 18500,
    formatValue: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}kHz` : `${Math.round(v)}Hz`),
  },
  glitch: {
    key: 'glitch',
    shortLabel: 'Glt',
    label: 'Glitch / Repeat',
    color: '#c084fc',
    min: 0,
    max: 100,
    step: 1,
    defaultFromTrack: () => 0,
    formatValue: (v) =>
      v <= 5 ? 'Off' : v <= 35 ? `2x Rpt (${Math.round(v)}%)` : v <= 68 ? `1/16 Stt (${Math.round(v)}%)` : `Rev Rpt (${Math.round(v)}%)`,
  },
};

export const AUTO_PARAM_ORDER: AutomationParam[] = ['volume', 'pan', 'reverb', 'delay', 'filter', 'glitch'];

export function getPointParam(pt: AutomationPoint): AutomationParam {
  return pt.param || 'volume';
}

export function getPointValue(pt: AutomationPoint): number {
  return typeof pt.value === 'number' ? pt.value : pt.volumeDb;
}

export function makeAutomationPoint(param: AutomationParam, timeSec: number, value: number): AutomationPoint {
  const meta = AUTO_PARAM_META[param];
  const clamped = Math.max(meta.min, Math.min(meta.max, Number(value.toFixed(param === 'volume' ? 1 : 0))));
  return {
    timeSec: Number(Math.max(0, timeSec).toFixed(3)),
    volumeDb: param === 'volume' ? clamped : 0,
    param,
    value: clamped,
  };
}

export function valueToLaneY(param: AutomationParam, val: number, laneHeight: number): number {
  const meta = AUTO_PARAM_META[param];
  const pad = 10;
  const usable = Math.max(12, laneHeight - pad * 2);
  const clamped = Math.max(meta.min, Math.min(meta.max, val));
  let norm: number;
  if (meta.isLog) {
    const minL = Math.log(meta.min);
    const maxL = Math.log(meta.max);
    norm = (Math.log(clamped) - minL) / Math.max(0.0001, maxL - minL);
  } else {
    norm = (clamped - meta.min) / Math.max(0.0001, meta.max - meta.min);
  }
  return pad + (1 - norm) * usable;
}

export function laneYToValue(param: AutomationParam, yPx: number, laneHeight: number): number {
  const meta = AUTO_PARAM_META[param];
  const pad = 10;
  const usable = Math.max(12, laneHeight - pad * 2);
  const norm = 1 - Math.max(0, Math.min(1, (yPx - pad) / usable));
  if (meta.isLog) {
    const minL = Math.log(meta.min);
    const maxL = Math.log(meta.max);
    const hz = Math.exp(minL + norm * (maxL - minL));
    return Math.round(hz / 10) * 10;
  }
  const raw = meta.min + norm * (meta.max - meta.min);
  return Math.round(raw / meta.step) * meta.step;
}

export type AutomationPresetCategory =
  | 'Glitch & Cadence'
  | 'Drops & Beat'
  | 'Vocals & Hooks'
  | 'Ad-Libs & Stereo'
  | 'Fades & Pocket';

export interface AutomationPresetDef {
  id: string;
  name: string;
  category: AutomationPresetCategory;
  primaryParam: AutomationParam;
  description: string;
  buildPoints: (startSec: number, endSec: number, track: StudioTrackData, bpm: number) => AutomationPoint[];
}

export const AUTOMATION_PRESETS: AutomationPresetDef[] = [
  {
    id: 'fimi-2x-word-repeat',
    name: 'Fimiguerrero 2x Word Repeat',
    category: 'Glitch & Cadence',
    primaryParam: 'glitch',
    description: 'Grabs last phrase/word and repeats it twice in tight pocket before snapping clean',
    buildPoints: (s, e, _track, bpm) => {
      const beatSec = 60 / Math.max(40, bpm);
      const dur = Math.max(0.5, e - s);
      const rptLen = Math.min(dur * 0.45, beatSec * 1.5);
      const triggerAt = Math.max(s + 0.05, e - rptLen);
      return [
        makeAutomationPoint('glitch', s, 0),
        makeAutomationPoint('glitch', Math.max(s, triggerAt - 0.02), 0),
        makeAutomationPoint('glitch', triggerAt, 28),
        makeAutomationPoint('glitch', Math.max(triggerAt + 0.02, e - 0.03), 28),
        makeAutomationPoint('glitch', e, 0),
      ];
    },
  },
  {
    id: 'reverse-glitch-repeat',
    name: 'Reverse-Glitch Pull & Repeat',
    category: 'Glitch & Cadence',
    primaryParam: 'glitch',
    description: 'Reverses the tail phrase into a glitch repeat + reverb swell before next bar drops',
    buildPoints: (s, e, track, bpm) => {
      const beatSec = 60 / Math.max(40, bpm);
      const dur = Math.max(0.5, e - s);
      const fxLen = Math.min(dur * 0.5, beatSec * 2);
      const trig = Math.max(s + 0.05, e - fxLen);
      const mid = Math.min(e - 0.05, trig + fxLen * 0.55);
      const restVerb = track.reverbSend ?? 0;
      return [
        makeAutomationPoint('glitch', s, 0),
        makeAutomationPoint('glitch', Math.max(s, trig - 0.02), 0),
        makeAutomationPoint('glitch', trig, 88),
        makeAutomationPoint('glitch', mid, 92),
        makeAutomationPoint('glitch', Math.max(mid + 0.02, e - 0.02), 32),
        makeAutomationPoint('glitch', e, 0),
        makeAutomationPoint('reverb', s, restVerb),
        makeAutomationPoint('reverb', trig, Math.max(restVerb, 20)),
        makeAutomationPoint('reverb', mid, 78),
        makeAutomationPoint('reverb', e, restVerb),
      ];
    },
  },
  {
    id: 'opium-16th-stutter',
    name: 'Opium 1/16 Machine-Gun Stutter',
    category: 'Glitch & Cadence',
    primaryParam: 'glitch',
    description: 'Rapid 1/16 syllable glitch ramp + filter bite leading into the bar slam',
    buildPoints: (s, e, _track, bpm) => {
      const beatSec = 60 / Math.max(40, bpm);
      const dur = Math.max(0.45, e - s);
      const len = Math.min(dur * 0.4, beatSec * 1.25);
      const trig = Math.max(s + 0.04, e - len);
      return [
        makeAutomationPoint('glitch', s, 0),
        makeAutomationPoint('glitch', Math.max(s, trig - 0.02), 0),
        makeAutomationPoint('glitch', trig, 52),
        makeAutomationPoint('glitch', Math.max(trig + 0.02, e - 0.02), 62),
        makeAutomationPoint('glitch', e, 0),
        makeAutomationPoint('filter', s, 18500),
        makeAutomationPoint('filter', trig, 3400),
        makeAutomationPoint('filter', Math.max(trig + 0.02, e - 0.02), 1600),
        makeAutomationPoint('filter', e, 18500),
      ];
    },
  },
  {
    id: 'fimi-tape-glitch-turn',
    name: 'Fimi Cadence Flip (2x + Pan)',
    category: 'Glitch & Cadence',
    primaryParam: 'glitch',
    description: 'Doubles the closing word while throwing the echo L65 -> R65',
    buildPoints: (s, e, track, bpm) => {
      const beatSec = 60 / Math.max(40, bpm);
      const dur = Math.max(0.5, e - s);
      const len = Math.min(dur * 0.45, beatSec * 1.5);
      const trig = Math.max(s + 0.04, e - len);
      const half = trig + len * 0.5;
      return [
        makeAutomationPoint('glitch', s, 0),
        makeAutomationPoint('glitch', Math.max(s, trig - 0.02), 0),
        makeAutomationPoint('glitch', trig, 30),
        makeAutomationPoint('glitch', Math.max(trig + 0.02, e - 0.02), 84),
        makeAutomationPoint('glitch', e, 0),
        makeAutomationPoint('pan', s, track.pan ?? 0),
        makeAutomationPoint('pan', trig, -65),
        makeAutomationPoint('pan', half, 65),
        makeAutomationPoint('pan', e, track.pan ?? 0),
      ];
    },
  },
  {
    id: 'underwater-beat-intro',
    name: 'Underwater Beat Intro',
    category: 'Drops & Beat',
    primaryParam: 'filter',
    description: 'Low-pass muffled 280 Hz sweep opening wide at the drop',
    buildPoints: (s, e) => {
      const dur = Math.max(0.5, e - s);
      return [
        makeAutomationPoint('filter', s, 280),
        makeAutomationPoint('filter', s + dur * 0.65, 520),
        makeAutomationPoint('filter', s + dur * 0.94, 2400),
        makeAutomationPoint('filter', e, 18500),
      ];
    },
  },
  {
    id: 'pre-drop-filter-cut',
    name: 'Pre-Drop Filter Cut',
    category: 'Drops & Beat',
    primaryParam: 'filter',
    description: 'Ducks beat -3.5 dB & 380 Hz for final 2 beats before slamming back open',
    buildPoints: (s, e, track, bpm) => {
      const beatSec = 60 / Math.max(40, bpm);
      const dur = Math.max(0.4, e - s);
      const cutLen = Math.min(dur * 0.45, beatSec * 2);
      const dipStart = Math.max(s + 0.02, e - cutLen);
      const preOpen = Math.max(dipStart + 0.02, e - 0.03);
      const baseVol = track.volumeDb ?? 0;
      return [
        makeAutomationPoint('filter', s, 18500),
        makeAutomationPoint('filter', Math.max(s, dipStart - 0.04), 18500),
        makeAutomationPoint('filter', dipStart, 380),
        makeAutomationPoint('filter', preOpen, 520),
        makeAutomationPoint('filter', e, 18500),
        makeAutomationPoint('volume', s, baseVol),
        makeAutomationPoint('volume', Math.max(s, dipStart - 0.04), baseVol),
        makeAutomationPoint('volume', dipStart, Math.max(-24, baseVol - 3.5)),
        makeAutomationPoint('volume', preOpen, Math.max(-24, baseVol - 4.0)),
        makeAutomationPoint('volume', e, baseVol),
      ];
    },
  },
  {
    id: 'beat-pocket-cut',
    name: 'Beat Pocket Cut (Acapella Drop)',
    category: 'Drops & Beat',
    primaryParam: 'volume',
    description: 'Cuts volume -24 dB on the last 2 beats so a bar hits bare before the drop',
    buildPoints: (s, e, track, bpm) => {
      const beatSec = 60 / Math.max(40, bpm);
      const dur = Math.max(0.4, e - s);
      const cutLen = Math.min(dur * 0.45, beatSec * 2);
      const dipStart = Math.max(s + 0.02, e - cutLen);
      const baseVol = track.volumeDb ?? 0;
      return [
        makeAutomationPoint('volume', s, baseVol),
        makeAutomationPoint('volume', Math.max(s, dipStart - 0.03), baseVol),
        makeAutomationPoint('volume', dipStart, -24),
        makeAutomationPoint('volume', Math.max(dipStart + 0.01, e - 0.02), -24),
        makeAutomationPoint('volume', e, baseVol),
      ];
    },
  },
  {
    id: 'chorus-energy-lift',
    name: 'Chorus / Hook Energy Lift',
    category: 'Vocals & Hooks',
    primaryParam: 'volume',
    description: 'Smoothly lifts +2.2 dB over the hook and returns clean into the verse',
    buildPoints: (s, e, track) => {
      const dur = Math.max(0.4, e - s);
      const baseVol = track.volumeDb ?? 0;
      const lifted = Math.min(6, baseVol + 2.2);
      return [
        makeAutomationPoint('volume', s, baseVol),
        makeAutomationPoint('volume', s + Math.min(0.25, dur * 0.12), lifted),
        makeAutomationPoint('volume', e - Math.min(0.25, dur * 0.12), lifted),
        makeAutomationPoint('volume', e, baseVol),
      ];
    },
  },
  {
    id: 'last-word-delay-throw',
    name: 'Last-Word Delay Throw',
    category: 'Vocals & Hooks',
    primaryParam: 'delay',
    description: 'Keeps dry vocal tight, throws 78% BPM-synced echo onto the final phrase',
    buildPoints: (s, e, _track, bpm) => {
      const beatSec = 60 / Math.max(40, bpm);
      const dur = Math.max(0.4, e - s);
      const throwLen = Math.min(dur * 0.35, beatSec * 1.5);
      const throwStart = Math.max(s + 0.02, e - throwLen);
      const peakAt = Math.min(e - 0.02, throwStart + throwLen * 0.45);
      return [
        makeAutomationPoint('delay', s, 0),
        makeAutomationPoint('delay', Math.max(s, throwStart - 0.04), 0),
        makeAutomationPoint('delay', throwStart, 78),
        makeAutomationPoint('delay', peakAt, 78),
        makeAutomationPoint('delay', e, 0),
      ];
    },
  },
  {
    id: 'cathedral-reverb-wash',
    name: 'Cathedral Reverb Wash',
    category: 'Vocals & Hooks',
    primaryParam: 'reverb',
    description: 'Swells spacious reverb up to 85% across tail transitions & hooks',
    buildPoints: (s, e, track) => {
      const dur = Math.max(0.5, e - s);
      const rest = track.reverbSend ?? 0;
      return [
        makeAutomationPoint('reverb', s, rest),
        makeAutomationPoint('reverb', s + dur * 0.55, Math.max(rest, 28)),
        makeAutomationPoint('reverb', e - Math.min(0.22, dur * 0.14), 85),
        makeAutomationPoint('reverb', e, rest),
      ];
    },
  },
  {
    id: 'adlib-lr-pingpong',
    name: 'Ad-Lib L/R Ping-Pong',
    category: 'Ad-Libs & Stereo',
    primaryParam: 'pan',
    description: 'Alternates ad-lib pan L72 ↔ R72 synced to half-bars',
    buildPoints: (s, e, track, bpm) => {
      const halfBarSec = (60 / Math.max(40, bpm)) * 2;
      const step = Math.max(0.25, halfBarSec);
      const pts: AutomationPoint[] = [makeAutomationPoint('pan', s, track.pan ?? 0)];
      let t = s + step * 0.35;
      let side = -1;
      let count = 0;
      while (t < e - step * 0.25 && count < 48) {
        pts.push(makeAutomationPoint('pan', t, side * 72));
        side *= -1;
        t += step;
        count++;
      }
      pts.push(makeAutomationPoint('pan', e, track.pan ?? 0));
      return pts;
    },
  },
  {
    id: 'dark-pulse-stutter',
    name: 'Trap Gate Stutter (1/8)',
    category: 'Ad-Libs & Stereo',
    primaryParam: 'volume',
    description: 'Rhythmic 8th-note gate chop synced to project BPM for dark drops',
    buildPoints: (s, e, track, bpm) => {
      const eighthSec = (60 / Math.max(40, bpm)) / 2;
      const maxSteps = 64;
      const step = Math.max((e - s) / maxSteps, eighthSec);
      const baseVol = track.volumeDb ?? 0;
      const dipVol = Math.max(-24, baseVol - 14);
      const pts: AutomationPoint[] = [makeAutomationPoint('volume', s, baseVol)];
      let t = s + step * 0.5;
      let idx = 0;
      while (t < e - step * 0.4 && idx < maxSteps) {
        pts.push(makeAutomationPoint('volume', t, dipVol));
        pts.push(makeAutomationPoint('volume', t + step * 0.42, baseVol));
        t += step;
        idx++;
      }
      pts.push(makeAutomationPoint('volume', e, baseVol));
      return pts;
    },
  },
  {
    id: 'radio-fade-in',
    name: 'Smooth Radio Fade-In',
    category: 'Fades & Pocket',
    primaryParam: 'volume',
    description: 'Rises cleanly from -24 dB up to track level over section',
    buildPoints: (s, e, track) => {
      const dur = Math.max(0.4, e - s);
      const baseVol = track.volumeDb ?? 0;
      return [
        makeAutomationPoint('volume', s, -24),
        makeAutomationPoint('volume', s + dur * 0.45, Math.min(baseVol, -8)),
        makeAutomationPoint('volume', e, baseVol),
      ];
    },
  },
  {
    id: 'radio-fade-out',
    name: 'Commercial Outro Fade-Out',
    category: 'Fades & Pocket',
    primaryParam: 'volume',
    description: 'Gradual fade-out down to -24 dB for clean song endings',
    buildPoints: (s, e, track) => {
      const dur = Math.max(0.4, e - s);
      const baseVol = track.volumeDb ?? 0;
      return [
        makeAutomationPoint('volume', s, baseVol),
        makeAutomationPoint('volume', s + dur * 0.55, Math.max(-18, baseVol - 6)),
        makeAutomationPoint('volume', e, -24),
      ];
    },
  },
];

/**
 * Replaces points inside [startSec, endSec] for the touched parameters while preserving points outside the section.
 */
export function mergeSectionAutomation(
  existing: AutomationPoint[] | undefined,
  newSectionPts: AutomationPoint[],
  startSec: number,
  endSec: number
): AutomationPoint[] {
  const touchedParams = new Set<AutomationParam>(newSectionPts.map(getPointParam));
  const preserved = (existing || []).filter((pt) => {
    const p = getPointParam(pt);
    if (!touchedParams.has(p)) return true;
    return pt.timeSec < startSec - 0.005 || pt.timeSec > endSec + 0.005;
  });
  return [...preserved, ...newSectionPts].sort((a, b) => a.timeSec - b.timeSec);
}
