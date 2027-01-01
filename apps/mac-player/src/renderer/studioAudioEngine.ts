export interface StudioFxModule {
  id: string;
  type:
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
  label: string;
  enabled: boolean;
  collapsed?: boolean;
  params: Record<string, number | string>;
}

export type AutomationParam = 'volume' | 'pan' | 'reverb' | 'delay' | 'filter' | 'glitch';

export interface AutomationPoint {
  timeSec: number;
  volumeDb: number;
  param?: AutomationParam;
  value?: number;
}

export interface AutoTuneStyleDef {
  id: string;
  label: string;
  desc: string;
  retuneMs: number;
  humanizePct: number;
  formantSt: number;
  amountPct: number;
  doublerMult: number;
  doublerDelaySec: number;
}

export const AUTOTUNE_STYLES: AutoTuneStyleDef[] = [
  {
    id: 'Dark Carti',
    label: 'Dark Carti',
    desc: 'Tight 2ms Opium scale lock + chesty -2st formant depth',
    retuneMs: 2,
    humanizePct: 4,
    formantSt: -2.0,
    amountPct: 95,
    doublerMult: 0.22,
    doublerDelaySec: 0.008,
  },
  {
    id: 'Carti Baby',
    label: 'Carti Baby',
    desc: '0ms hard robotic snap + bright +2.5st lifted throat',
    retuneMs: 0,
    humanizePct: 0,
    formantSt: 2.5,
    amountPct: 100,
    doublerMult: 0.26,
    doublerDelaySec: 0.010,
  },
  {
    id: 'Fimi Glitch',
    label: 'Fimi Glitch',
    desc: 'Crisp 4ms UK underground bite + +1st formant & stereo width',
    retuneMs: 4,
    humanizePct: 10,
    formantSt: 1.0,
    amountPct: 90,
    doublerMult: 0.30,
    doublerDelaySec: 0.012,
  },
  {
    id: 'BIGTROUPER',
    label: 'BIGTROUPER',
    desc: 'Commanding 8ms dark trap pitch lock tuned to your register',
    retuneMs: 8,
    humanizePct: 14,
    formantSt: -0.8,
    amountPct: 88,
    doublerMult: 0.24,
    doublerDelaySec: 0.011,
  },
  {
    id: 'Angelic Weeknd',
    label: 'Angelic Weeknd',
    desc: 'Smooth 26ms vibrato glide + lush wide harmony double',
    retuneMs: 26,
    humanizePct: 48,
    formantSt: 0,
    amountPct: 82,
    doublerMult: 0.42,
    doublerDelaySec: 0.016,
  },
  {
    id: 'Hard Robotic',
    label: 'Hard Robotic',
    desc: 'Zero-ms hard Yeat/T-Pain note snap across full vocal',
    retuneMs: 0,
    humanizePct: 0,
    formantSt: 0,
    amountPct: 100,
    doublerMult: 0.32,
    doublerDelaySec: 0.006,
  },
];

export function resolveAutoTuneStyleConfig(track: StudioTrackData) {
  const legacyMap: Record<string, string> = {
    Classic: 'BIGTROUPER',
    Duet: 'Fimi Glitch',
    'Big Harmony': 'Angelic Weeknd',
    Robotic: 'Hard Robotic',
  };
  const targetId = legacyMap[track.autopitchStyle] || track.autopitchStyle;
  const preset = AUTOTUNE_STYLES.find((s) => s.id === targetId) || AUTOTUNE_STYLES[0];
  return {
    preset,
    retuneMs: track.autopitchRetuneMs ?? preset.retuneMs,
    humanizePct: track.autopitchHumanize ?? preset.humanizePct,
    formantSt: track.autopitchFormant ?? preset.formantSt,
    amountPct: track.autopitchAmount ?? preset.amountPct,
  };
}

export function getKeyScaleMask(musicalKey?: string): number {
  if (!musicalKey) return 4095;
  const parts = musicalKey.trim().split(/\s+/);
  const rootName = parts[0] || 'C';
  const mode = (parts[1] || 'min').toLowerCase();
  const rootIdx = NOTE_NAMES.indexOf(rootName);
  if (rootIdx < 0) return 4095;
  const intervals = mode.startsWith('maj') ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10];
  let mask = 0;
  for (const iv of intervals) {
    mask |= 1 << ((rootIdx + iv) % 12);
  }
  return mask;
}

export interface StudioTrackData {
  id: string;
  projectId: string;
  name: string;
  position: number;
  trackType: 'beat' | 'vocal';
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
  fxChain: StudioFxModule[];
  autopitchEnabled: boolean;
  autopitchStyle: string;
  autopitchAmount: number;
  autopitchRetuneMs?: number;
  autopitchFormant?: number;
  autopitchHumanize?: number;
  busGroup?: string;
  sidechainDucking?: boolean;
  automation?: AutomationPoint[];
  color: string;
}

export interface StudioClipData {
  id: string;
  projectId: string;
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
}

export interface StudioProjectData {
  id: string;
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
  lyricsId?: string | null;
  artist?: string;
  album?: string;
  genre?: string;
  producer?: string;
  songwriters?: string;
  isrc?: string;
  upc?: string;
  copyright?: string;
  explicit?: boolean;
  coverArt?: string | null;
  sampleRate?: number;
  bitDepth?: number;
  loudnessTarget?: string;
  inputLatencyMs?: number;
  referenceSongId?: string | null;
  checklist?: Record<string, boolean>;
  description?: string;
  tags?: string;
  recordLabel?: string;
  releaseDate?: string;
  lastMetrics?: LoudnessMetrics | null;
  collectedAt?: string | number | Date | null;
  tracks: StudioTrackData[];
  clips: StudioClipData[];
}

interface PumperController {
  scheduleWindow: (windowStartAudio: number, windowStartTimeline: number, windowDurSec: number, bpm: number) => void;
  resetAt: (audioTime: number) => void;
}

interface LiveTrackHandle {
  trackVol: GainNode;
  duckGain: GainNode;
  panner: StereoPannerNode;
  muteGain: GainNode;
  dryBypassGain: GainNode;
  wetChainGain: GainNode;
  reverbSendDry?: GainNode;
  reverbSendWet?: GainNode;
  delayThrowWet?: GainNode;
  glitchIntensityParam?: AudioParam;
  glitchBpmParam?: AudioParam;
  autoFilter?: BiquadFilterNode;
  doublerWet?: GainNode;
  autoTuneControl?: {
    enabledParam: AudioParam;
    retuneParam: AudioParam;
    humanizeParam: AudioParam;
    mixParam: AudioParam;
    scaleMaskParam: AudioParam;
    formantF1: BiquadFilterNode;
    formantF2: BiquadFilterNode;
  };
  pumperControllers: PumperController[];
  modules: Map<string, (paramKey: string, value: number) => void>;
}

interface LiveClipHandle {
  clipGain: GainNode;
  src: AudioBufferSourceNode;
  endAudioTime: number;
}

export function dbToGain(db: number): number {
  if (db <= -60) return 0;
  return Math.pow(10, db / 20);
}

export function extractPeaks(buffer: AudioBuffer, numPeaks = 1000): number[] {
  const channel = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(channel.length / numPeaks));
  const peaks: number[] = [];
  for (let i = 0; i < numPeaks; i++) {
    const start = i * blockSize;
    const end = Math.min(channel.length, start + blockSize);
    let max = 0;
    for (let j = start; j < end; j++) {
      const val = Math.abs(channel[j]);
      if (val > max) max = val;
    }
    peaks.push(Number(max.toFixed(3)));
  }
  return peaks;
}

export function reverseAudioBuffer(ctx: BaseAudioContext, source: AudioBuffer): AudioBuffer {
  const rev = ctx.createBuffer(source.numberOfChannels, source.length, source.sampleRate);
  for (let c = 0; c < source.numberOfChannels; c++) {
    const srcData = source.getChannelData(c);
    const dstData = rev.getChannelData(c);
    for (let i = 0, len = srcData.length; i < len; i++) {
      dstData[i] = srcData[len - 1 - i];
    }
  }
  return rev;
}

/**
 * Time-preserving Hann-windowed overlap-add pitch shifter (±12 semitones without tempo drift)
 */
export function pitchShiftAudioBuffer(
  ctx: BaseAudioContext,
  source: AudioBuffer,
  semitones: number
): AudioBuffer {
  if (!semitones || Math.abs(semitones) < 0.05) return source;
  const ratio = Math.pow(2, semitones / 12);
  const grainSize = 2048;
  const hopOut = 512;

  const win = new Float32Array(grainSize);
  for (let i = 0; i < grainSize; i++) {
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (grainSize - 1)));
  }

  const out = ctx.createBuffer(source.numberOfChannels, source.length, source.sampleRate);

  for (let c = 0; c < source.numberOfChannels; c++) {
    const src = source.getChannelData(c);
    const dst = out.getChannelData(c);
    const norm = new Float32Array(source.length);

    // Resample stretched grains cleanly into exact original timeline length
    // Phase-coherent dual-grain OLA at target output hop
    const nFrames = Math.floor((source.length - grainSize) / hopOut);
    for (let f = 0; f < nFrames; f++) {
      const outPos = f * hopOut;
      const srcCenter = outPos;
      for (let k = 0; k < grainSize; k++) {
        const readIdx = srcCenter - (grainSize / 2) + k * ratio;
        const i0 = Math.floor(readIdx);
        if (i0 < 0 || i0 + 1 >= src.length) continue;
        const frac = readIdx - i0;
        const samp = src[i0] * (1 - frac) + src[i0 + 1] * frac;
        const dstIdx = outPos + k;
        if (dstIdx >= 0 && dstIdx < dst.length) {
          const w = win[k];
          dst[dstIdx] += samp * w;
          norm[dstIdx] += w;
        }
      }
    }

    for (let i = 0; i < dst.length; i++) {
      dst[i] = norm[i] > 1e-4 ? dst[i] / norm[i] : src[i];
    }
  }
  return out;
}

export interface LoudnessMetrics {
  integratedLufs: number;
  truePeakDbtp: number;
  rmsDb: number;
  correlation: number;
  dynamicRangeDb: number;
  cleanEdges: boolean;
}

export function analyzeChannelsLoudness(channels: Float32Array[], sampleRate: number): LoudnessMetrics {
  const ch0 = channels[0] || new Float32Array(0);
  const ch1 = channels[1] || ch0;
  const len = ch0.length;
  if (len === 0) {
    return { integratedLufs: -70, truePeakDbtp: -70, rmsDb: -70, correlation: 1, dynamicRangeDb: 0, cleanEdges: true };
  }

  // Approximate BS.1770 K-weighting: 1st-order highpass @ 60Hz + high shelf boost above 2kHz
  const hpAlpha = Math.exp((-2 * Math.PI * 65) / sampleRate);
  let hp0 = 0;
  let hp1 = 0;
  let prev0 = 0;
  let prev1 = 0;

  let kSumSq = 0;
  let sumSq = 0;
  let lrSum = 0;
  let lSq = 0;
  let rSq = 0;
  let truePeak = 0;

  for (let i = 0; i < len; i++) {
    const s0 = ch0[i];
    const s1 = ch1[i];
    sumSq += 0.5 * (s0 * s0 + s1 * s1);
    lrSum += s0 * s1;
    lSq += s0 * s0;
    rSq += s1 * s1;

    // 4x linear/cubic oversampled true peak check against previous sample
    for (let sub = 1; sub <= 4; sub++) {
      const f = sub / 4;
      const p0 = Math.abs(prev0 + (s0 - prev0) * f);
      const p1 = Math.abs(prev1 + (s1 - prev1) * f);
      if (p0 > truePeak) truePeak = p0;
      if (p1 > truePeak) truePeak = p1;
    }

    hp0 = hpAlpha * (hp0 + s0 - prev0);
    hp1 = hpAlpha * (hp1 + s1 - prev1);
    prev0 = s0;
    prev1 = s1;

    const k0 = hp0 + 0.35 * (s0 - prev0);
    const k1 = hp1 + 0.35 * (s1 - prev1);
    kSumSq += k0 * k0 + k1 * k1;
  }

  const meanK = kSumSq / (2 * len);
  const integratedLufs = meanK > 1e-10 ? -0.691 + 10 * Math.log10(meanK) : -70;
  const rms = Math.sqrt(sumSq / len);
  const rmsDb = rms > 1e-6 ? 20 * Math.log10(rms) : -70;
  const truePeakDbtp = truePeak > 1e-6 ? 20 * Math.log10(truePeak) : -70;
  const denom = Math.sqrt(lSq * rSq);
  const correlation = denom > 1e-8 ? Math.max(-1, Math.min(1, lrSum / denom)) : 1;
  const dynamicRangeDb = Math.max(0, truePeakDbtp - rmsDb);

  const startEdge = Math.max(Math.abs(ch0[0] || 0), Math.abs(ch1[0] || 0));
  const endEdge = Math.max(Math.abs(ch0[len - 1] || 0), Math.abs(ch1[len - 1] || 0));
  const cleanEdges = startEdge < 0.02 && endEdge < 0.02;

  return {
    integratedLufs: Number(integratedLufs.toFixed(1)),
    truePeakDbtp: Number(truePeakDbtp.toFixed(2)),
    rmsDb: Number(rmsDb.toFixed(1)),
    correlation: Number(correlation.toFixed(2)),
    dynamicRangeDb: Number(dynamicRangeDb.toFixed(1)),
    cleanEdges,
  };
}

export function applyLoudnessAndTruePeakLimiter(
  channels: Float32Array[],
  sampleRate: number,
  targetLufs: number | null,
  ceilingDbtp = -1.0
): { channels: Float32Array[]; metrics: LoudnessMetrics } {
  const before = analyzeChannelsLoudness(channels, sampleRate);
  const gainDb =
    targetLufs !== null && before.integratedLufs > -60
      ? Math.max(-18, Math.min(18, targetLufs - before.integratedLufs))
      : 0;
  const gainLin = Math.pow(10, gainDb / 20);
  const ceilingLin = Math.pow(10, ceilingDbtp / 20);

  const out = channels.map((ch) => new Float32Array(ch.length));
  const len = channels[0]?.length || 0;
  let envGain = 1.0;
  const releaseCoeff = Math.exp(-1 / Math.max(1, sampleRate * 0.08));
  const fadeSamples = Math.min(Math.floor(sampleRate * 0.012), Math.floor(len / 8));

  for (let i = 0; i < len; i++) {
    let peak = 0;
    for (let c = 0; c < channels.length; c++) {
      const a = Math.abs(channels[c][i] * gainLin);
      if (a > peak) peak = a;
    }
    const desiredGain = peak > ceilingLin ? ceilingLin / peak : 1.0;
    if (desiredGain < envGain) {
      envGain = desiredGain;
    } else {
      envGain = envGain * releaseCoeff + desiredGain * (1 - releaseCoeff);
    }

    let edgeFade = 1.0;
    if (fadeSamples > 0) {
      if (i < fadeSamples) edgeFade = i / fadeSamples;
      else if (i >= len - fadeSamples) edgeFade = (len - 1 - i) / fadeSamples;
    }

    for (let c = 0; c < channels.length; c++) {
      const s = channels[c][i] * gainLin * envGain * edgeFade;
      out[c][i] = Math.max(-ceilingLin, Math.min(ceilingLin, s));
    }
  }

  return {
    channels: out,
    metrics: analyzeChannelsLoudness(out, sampleRate),
  };
}

export function unwrapIntegerOverflow(samples: Float32Array): number {
  let wrapK = 0;
  let events = 0;
  let quietCount = 0;
  const len = samples.length;
  if (len < 2) return 0;

  let prev = samples[0];
  for (let i = 1; i < len; i++) {
    const raw = samples[i];
    if (wrapK !== 0) {
      if (Math.abs(raw) < 0.25) quietCount++;
      else quietCount = 0;
      if (quietCount >= 64) {
        wrapK = 0;
        quietCount = 0;
      }
    }
    let curr = raw + wrapK * 2.0;
    const dCurr = Math.abs(curr - prev);
    if (dCurr > 1.2) {
      let bestK = wrapK;
      let bestD = dCurr;
      for (const candK of [-1, 0, 1]) {
        if (candK === wrapK) continue;
        if (wrapK === 0 && Math.abs(prev) < 0.5) continue;
        const v = raw + candK * 2.0;
        const d = Math.abs(v - prev);
        if (d < bestD && d < 0.55) {
          bestD = d;
          bestK = candK;
        }
      }
      if (bestK !== wrapK) {
        wrapK = bestK;
        curr = raw + wrapK * 2.0;
        events++;
      }
    }
    samples[i] = curr;
    prev = curr;
  }
  return events;
}

export function limitSamplesLookahead(samples: Float32Array, sampleRate: number, ceilingDb = -0.8): void {
  const len = samples.length;
  if (len === 0) return;
  const ceilingLin = dbToGain(ceilingDb);
  let rawPeak = 0;
  for (let i = 0; i < len; i++) {
    const a = Math.abs(samples[i]);
    if (a > rawPeak) rawPeak = a;
  }
  if (rawPeak <= ceilingLin) return;

  const lookahead = Math.max(32, Math.round(sampleRate * 0.004));
  const atkCoeff = Math.exp(-4.5 / lookahead);
  const relCoeff = Math.exp(-1 / Math.max(1, sampleRate * 0.08));
  const qVal = new Float32Array(lookahead + 8);
  const qIdx = new Int32Array(lookahead + 8);
  const qCap = qVal.length;
  let qHead = 0;
  let qTail = 0;
  let envGain = 1.0;

  for (let i = 0; i < len; i++) {
    const aheadIdx = i + lookahead;
    if (aheadIdx < len) {
      const ap = Math.abs(samples[aheadIdx]);
      while (qTail > qHead && qVal[(qTail - 1) % qCap] <= ap) qTail--;
      qVal[qTail % qCap] = ap;
      qIdx[qTail % qCap] = aheadIdx;
      qTail++;
    }
    while (qHead < qTail && qIdx[qHead % qCap] < i) qHead++;
    const winMax = qHead < qTail ? qVal[qHead % qCap] : Math.abs(samples[i]);
    const targetGain = winMax > ceilingLin ? ceilingLin / winMax : 1.0;
    if (targetGain < envGain) envGain = atkCoeff * envGain + (1 - atkCoeff) * targetGain;
    else envGain = relCoeff * envGain + (1 - relCoeff) * targetGain;
    const sampleAbs = Math.abs(samples[i]);
    const g = sampleAbs * envGain > ceilingLin ? ceilingLin / sampleAbs : envGain;
    samples[i] *= g;
  }
}

export function encodeWavFromChannels(
  channels: Float32Array[],
  sampleRate: number,
  bitDepth: 16 | 24 = 16,
  dither = true
): Uint8Array {
  const numChannels = channels.length;
  const numFrames = channels[0]?.length || 0;
  const bytesPerSample = bitDepth === 24 ? 3 : 2;
  const dataSize = numFrames * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, bitDepth, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  if (bitDepth === 24) {
    for (let i = 0; i < numFrames; i++) {
      for (let c = 0; c < numChannels; c++) {
        const sample = Math.max(-1, Math.min(1, channels[c][i] || 0));
        const val = Math.round(sample < 0 ? sample * 8388608 : sample * 8388607);
        const clamped = Math.max(-8388608, Math.min(8388607, val));
        view.setUint8(offset, clamped & 0xff);
        view.setUint8(offset + 1, (clamped >> 8) & 0xff);
        view.setUint8(offset + 2, (clamped >> 16) & 0xff);
        offset += 3;
      }
    }
  } else {
    for (let i = 0; i < numFrames; i++) {
      for (let c = 0; c < numChannels; c++) {
        const raw = channels[c][i] || 0;
        // TPDF triangular dither (+/- 1 LSB) eliminates quantization distortion when downsampling to 16-bit
        const tpdf = dither ? (Math.random() - Math.random()) / 32768 : 0;
        const sample = Math.max(-1, Math.min(1, raw + tpdf));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
    }
  }

  return new Uint8Array(buffer);
}

export function encodeAudioBufferToWav(audioBuffer: AudioBuffer, bitDepth: 16 | 24 = 24): Uint8Array {
  const channels: Float32Array[] = [];
  for (let c = 0; c < audioBuffer.numberOfChannels; c++) {
    channels.push(audioBuffer.getChannelData(c));
  }
  return encodeWavFromChannels(channels, audioBuffer.sampleRate, bitDepth);
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function detectPitchHz(samples: Float32Array, sampleRate: number): number | null {
  let rms = 0;
  for (let i = 0; i < samples.length; i++) rms += samples[i] * samples[i];
  rms = Math.sqrt(rms / samples.length);
  if (rms < 0.015) return null;

  const minPeriod = Math.floor(sampleRate / 1000);
  const maxPeriod = Math.min(Math.floor(sampleRate / 65), Math.floor(samples.length / 2) - 1);
  let coarseBestOffset = -1;
  let coarseBestCorr = 0;

  // Stage 1: fast 2x lag / 4x sample decimated coarse scan
  for (let offset = minPeriod; offset <= maxPeriod; offset += 2) {
    let corr = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < samples.length - offset; i += 4) {
      const a = samples[i];
      const b = samples[i + offset];
      corr += a * b;
      normA += a * a;
      normB += b * b;
    }
    const denom = Math.sqrt(normA * normB);
    const normalized = denom > 0 ? corr / denom : 0;
    if (normalized > coarseBestCorr) {
      coarseBestCorr = normalized;
      coarseBestOffset = offset;
    }
  }

  if (coarseBestOffset < 0 || coarseBestCorr < 0.72) return null;

  // Stage 2: exact refinement around coarse peak
  let bestOffset = coarseBestOffset;
  let bestCorr = 0;
  const lo = Math.max(minPeriod, coarseBestOffset - 3);
  const hi = Math.min(maxPeriod, coarseBestOffset + 3);
  for (let offset = lo; offset <= hi; offset++) {
    let corr = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < samples.length - offset; i += 2) {
      const a = samples[i];
      const b = samples[i + offset];
      corr += a * b;
      normA += a * a;
      normB += b * b;
    }
    const denom = Math.sqrt(normA * normB);
    const normalized = denom > 0 ? corr / denom : 0;
    if (normalized > bestCorr) {
      bestCorr = normalized;
      bestOffset = offset;
    }
  }

  if (bestOffset > 0 && bestCorr > 0.82) {
    return sampleRate / bestOffset;
  }
  return null;
}

export function freqToNoteInfo(freq: number): { note: string; octave: number; cents: number } {
  const midiFloat = 69 + 12 * Math.log2(freq / 440);
  const midi = Math.round(midiFloat);
  const cents = Math.round((midiFloat - midi) * 100);
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return { note, octave, cents };
}

const irCacheByCtx = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();

function getCachedReverbImpulse(
  ctx: BaseAudioContext,
  durationSec: number,
  decay: number,
  dampeningHz: number
): AudioBuffer {
  let map = irCacheByCtx.get(ctx);
  if (!map) {
    map = new Map();
    irCacheByCtx.set(ctx, map);
  }
  const key = `${ctx.sampleRate}-${durationSec.toFixed(2)}-${decay.toFixed(1)}-${Math.round(dampeningHz / 100)}`;
  const cached = map.get(key);
  if (cached) return cached;

  const length = Math.max(1024, Math.floor(ctx.sampleRate * durationSec));
  const ir = ctx.createBuffer(2, length, ctx.sampleRate);
  let lpL = 0;
  let lpR = 0;
  const alpha = Math.min(0.99, Math.max(0.05, (2 * Math.PI * dampeningHz) / ctx.sampleRate));
  const ch0 = ir.getChannelData(0);
  const ch1 = ir.getChannelData(1);

  for (let i = 0; i < length; i++) {
    const env = Math.pow(1 - i / length, decay);
    const whiteL = (Math.random() * 2 - 1) * env;
    const whiteR = (Math.random() * 2 - 1) * env;
    lpL = lpL + alpha * (whiteL - lpL);
    lpR = lpR + alpha * (whiteR - lpR);
    ch0[i] = lpL;
    ch1[i] = lpR;
  }

  map.set(key, ir);
  return ir;
}

const saturationCurveCache = new Map<number, Float32Array<ArrayBuffer>>();

function createSaturationCurve(drivePct: number): Float32Array<ArrayBuffer> {
  const quantized = Math.round(Math.max(0, Math.min(100, drivePct)));
  const cached = saturationCurveCache.get(quantized);
  if (cached) return cached;

  const nSamples = 1024;
  const curve = new Float32Array(new ArrayBuffer(nSamples * 4));
  const amount = 1 + (quantized / 100) * 14;
  for (let i = 0; i < nSamples; i++) {
    const x = (i * 2) / nSamples - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  saturationCurveCache.set(quantized, curve);
  return curve;
}

function getWorkletParam(node: AudioWorkletNode, name: string): AudioParam {
  return (node.parameters as unknown as Map<string, AudioParam>).get(name)!;
}

function computeDelaySec(timeVal: number): number {
  return Math.max(0.015, Math.min(2.0, Number(timeVal) || 0.35));
}

class NodeTracker {
  private nodes: AudioNode[] = [];
  private worklets: AudioWorkletNode[] = [];
  private convolvers: ConvolverNode[] = [];
  private oscillators: OscillatorNode[] = [];

  node<T extends AudioNode>(n: T): T {
    this.nodes.push(n);
    return n;
  }

  worklet(n: AudioWorkletNode): AudioWorkletNode {
    this.worklets.push(n);
    this.nodes.push(n);
    return n;
  }

  convolver(n: ConvolverNode): ConvolverNode {
    this.convolvers.push(n);
    this.nodes.push(n);
    return n;
  }

  oscillator(n: OscillatorNode): OscillatorNode {
    this.oscillators.push(n);
    this.nodes.push(n);
    return n;
  }

  dispose() {
    for (const osc of this.oscillators) {
      try {
        osc.stop();
      } catch {
        // ignore
      }
    }
    for (const wn of this.worklets) {
      try {
        wn.port.onmessage = null;
        wn.port.postMessage('stop');
      } catch {
        // ignore
      }
    }
    for (const conv of this.convolvers) {
      try {
        conv.buffer = null;
      } catch {
        // ignore
      }
    }
    for (const n of this.nodes) {
      try {
        n.disconnect();
      } catch {
        // ignore
      }
    }
    this.oscillators.length = 0;
    this.worklets.length = 0;
    this.convolvers.length = 0;
    this.nodes.length = 0;
  }
}

function computeTrackStructureSig(track: StudioTrackData, musicalKey: string): string {
  const bypass = track.fxBypass ? '1' : '0';
  const at = track.autopitchEnabled && !track.fxBypass ? `1:${musicalKey}` : '0';
  const mods = track.fxBypass
    ? ''
    : track.fxChain
        .filter((m) => m.enabled)
        .map((m) => `${m.id}:${m.type}`)
        .join(',');
  const pts = track.automation || [];
  const hasDelay = pts.some((pt) => pt.param === 'delay') ? '1' : '0';
  const hasGlitch = pts.some((pt) => pt.param === 'glitch') ? '1' : '0';
  const hasFilter = pts.some((pt) => pt.param === 'filter') ? '1' : '0';
  return `${track.trackType}|b=${bypass}|at=${at}|m=${mods}|d=${hasDelay}|g=${hasGlitch}|f=${hasFilter}`;
}

function buildTrackChain(
  ctx: BaseAudioContext,
  track: StudioTrackData,
  bpm: number,
  totalDurationSec: number,
  destination: AudioNode,
  isAudible = true,
  musicalKey = 'F# min',
  workletReady = false,
  sharedReverbDest?: AudioNode
): { input: AudioNode; handle: LiveTrackHandle; dispose: () => void } {
  const tracker = new NodeTracker();
  const isOffline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;

  const trackInput = tracker.node(ctx.createGain());
  const dryBypassGain = tracker.node(ctx.createGain());
  const wetChainGain = tracker.node(ctx.createGain());
  const postBlendGain = tracker.node(ctx.createGain());

  const blend = track.fxBypass ? 0 : Math.max(0, Math.min(100, track.fxBlend)) / 100;
  dryBypassGain.gain.value = 1 - blend;
  wetChainGain.gain.value = blend;

  trackInput.connect(dryBypassGain);
  dryBypassGain.connect(postBlendGain);

  let cursor: AudioNode = trackInput;
  const moduleUpdaters = new Map<string, (paramKey: string, value: number) => void>();
  const pumperControllers: PumperController[] = [];
  const setParamSmooth = (param: AudioParam, v: number) => {
    param.setTargetAtTime(v, ctx.currentTime, 0.015);
  };

  let autoTuneControl: LiveTrackHandle['autoTuneControl'] | undefined;
  let doublerWet: GainNode | undefined;
  let delayThrowWet: GainNode | undefined;
  const atCfg = resolveAutoTuneStyleConfig(track);

  // Only allocate wet FX chain, AutoTune worklet, and doubler when FX are not bypassed
  if (!track.fxBypass) {
    // Mount AutoTune AudioWorklet ONLY when autopitchEnabled is actually ON
    if (workletReady && track.autopitchEnabled) {
      try {
        const atNode = tracker.worklet(
          new AudioWorkletNode(ctx, 'vibba-autotune-processor', {
            numberOfInputs: 1,
            numberOfOutputs: 1,
            outputChannelCount: [2],
          })
        );
        const enabledParam = getWorkletParam(atNode, 'enabled');
        const retuneParam = getWorkletParam(atNode, 'retuneMs');
        const humanizeParam = getWorkletParam(atNode, 'humanizePct');
        const mixParam = getWorkletParam(atNode, 'mix');
        const scaleMaskParam = getWorkletParam(atNode, 'scaleMask');

        enabledParam.value = 1;
        retuneParam.value = atCfg.retuneMs;
        humanizeParam.value = atCfg.humanizePct;
        mixParam.value = Math.max(0, Math.min(100, atCfg.amountPct)) / 100;
        scaleMaskParam.value = getKeyScaleMask(musicalKey);

        const f1Shift = Math.pow(2, atCfg.formantSt / 12);
        const formantF1 = tracker.node(ctx.createBiquadFilter());
        formantF1.type = 'peaking';
        formantF1.frequency.value = Math.max(240, Math.min(1100, 560 * f1Shift));
        formantF1.Q.value = 1.1;
        formantF1.gain.value = atCfg.formantSt === 0 ? 0 : atCfg.formantSt < 0 ? 2.6 : -1.5;

        const formantF2 = tracker.node(ctx.createBiquadFilter());
        formantF2.type = 'peaking';
        formantF2.frequency.value = Math.max(950, Math.min(3400, 1650 * f1Shift));
        formantF2.Q.value = 1.1;
        formantF2.gain.value = atCfg.formantSt === 0 ? 0 : atCfg.formantSt > 0 ? 3.2 : -1.8;

        cursor.connect(atNode);
        atNode.connect(formantF1);
        formantF1.connect(formantF2);
        cursor = formantF2;

        autoTuneControl = {
          enabledParam,
          retuneParam,
          humanizeParam,
          mixParam,
          scaleMaskParam,
          formantF1,
          formantF2,
        };
      } catch {
        // fallback safely if worklet unavailable on this context
      }
    }

    if (track.fxChain.length > 0) {
      for (const mod of track.fxChain) {
        if (!mod.enabled) continue;
        const p = mod.params || {};

        switch (mod.type) {
          case 'digi-comp':
          case 'fbk-comp': {
            const comp = tracker.node(ctx.createDynamicsCompressor());
            comp.attack.value = Math.max(0.0005, Number(p.attackMs ?? 5) / 1000);
            comp.release.value = Math.max(0.01, Number(p.releaseMs ?? 100) / 1000);
            comp.threshold.value = Math.max(-60, Math.min(0, Number(p.thresholdDb ?? -18)));
            comp.ratio.value = Math.max(1, Math.min(20, Number(p.ratio ?? 4)));
            comp.knee.value = Math.max(0, Math.min(40, Number(p.kneeDb ?? 6)));
            cursor.connect(comp);
            cursor = comp;

            const makeup = tracker.node(ctx.createGain());
            const makeupDb = Number(p.gainDb ?? 0);
            makeup.gain.value = dbToGain(Math.max(-12, Math.min(18, makeupDb)));
            cursor.connect(makeup);
            cursor = makeup;

            moduleUpdaters.set(mod.id, (key, val) => {
              if (key === 'attackMs') setParamSmooth(comp.attack, Math.max(0.0005, val / 1000));
              else if (key === 'releaseMs') setParamSmooth(comp.release, Math.max(0.01, val / 1000));
              else if (key === 'thresholdDb') setParamSmooth(comp.threshold, Math.max(-60, Math.min(0, val)));
              else if (key === 'ratio') setParamSmooth(comp.ratio, Math.max(1, Math.min(20, val)));
              else if (key === 'kneeDb') setParamSmooth(comp.knee, Math.max(0, Math.min(40, val)));
              else if (key === 'gainDb') setParamSmooth(makeup.gain, dbToGain(Math.max(-12, Math.min(18, val))));
            });
            break;
          }

          case 'noise-gate': {
            const hp = tracker.node(ctx.createBiquadFilter());
            hp.type = 'highpass';
            hp.frequency.value = 75;
            cursor.connect(hp);

            const threshDb = Math.max(-70, Math.min(0, Number(p.thresholdDb ?? -32)));
            const atkMs = Math.max(1, Math.min(120, Number(p.attackMs ?? 5)));
            const relMs = Math.max(20, Math.min(800, Number(p.releaseMs ?? 180)));

            if (workletReady) {
              try {
                const gateNode = tracker.worklet(
                  new AudioWorkletNode(ctx, 'vibba-gate-processor', {
                    numberOfInputs: 1,
                    numberOfOutputs: 1,
                    outputChannelCount: [2],
                  })
                );
                const threshP = getWorkletParam(gateNode, 'thresholdDb');
                const atkP = getWorkletParam(gateNode, 'attackMs');
                const relP = getWorkletParam(gateNode, 'releaseMs');
                threshP.value = threshDb;
                atkP.value = atkMs;
                relP.value = relMs;

                hp.connect(gateNode);
                cursor = gateNode;

                moduleUpdaters.set(mod.id, (key, val) => {
                  if (key === 'thresholdDb') setParamSmooth(threshP, Math.max(-70, Math.min(0, val)));
                  else if (key === 'attackMs') setParamSmooth(atkP, Math.max(1, Math.min(120, val)));
                  else if (key === 'releaseMs') setParamSmooth(relP, Math.max(20, Math.min(800, val)));
                });
                break;
              } catch {
                // fallback cleanly if AudioWorklet unavailable
              }
            }

            cursor = hp;
            break;
          }

          case 'deesser': {
            const thresholdDb = Number(p.thresholdDb ?? -20);
            const freq = Math.max(2000, Math.min(18000, Number(p.frequencyHz ?? 9500)));
            const xoverFreq = Math.max(1500, freq * 0.72);

            const lpBand = tracker.node(ctx.createBiquadFilter());
            lpBand.type = 'lowpass';
            lpBand.frequency.value = xoverFreq;
            lpBand.Q.value = 0.707;

            const hpBand = tracker.node(ctx.createBiquadFilter());
            hpBand.type = 'highpass';
            hpBand.frequency.value = xoverFreq;
            hpBand.Q.value = 0.707;

            const sibilanceComp = tracker.node(ctx.createDynamicsCompressor());
            sibilanceComp.threshold.value = Math.max(-50, Math.min(0, thresholdDb));
            sibilanceComp.ratio.value = 6.5;
            sibilanceComp.attack.value = 0.002;
            sibilanceComp.release.value = 0.06;
            sibilanceComp.knee.value = 4;

            const sum = tracker.node(ctx.createGain());
            cursor.connect(lpBand);
            lpBand.connect(sum);
            cursor.connect(hpBand);
            hpBand.connect(sibilanceComp);
            sibilanceComp.connect(sum);
            cursor = sum;

            moduleUpdaters.set(mod.id, (key, val) => {
              if (key === 'frequencyHz') {
                const xf = Math.max(1500, Math.min(18000, val) * 0.72);
                setParamSmooth(lpBand.frequency, xf);
                setParamSmooth(hpBand.frequency, xf);
              } else if (key === 'thresholdDb') {
                setParamSmooth(sibilanceComp.threshold, Math.max(-50, Math.min(0, val)));
              }
            });
            break;
          }

          case 'eq3-m': {
            const low = tracker.node(ctx.createBiquadFilter());
            low.type = 'lowshelf';
            low.frequency.value = 200;
            low.gain.value = Number(p.lowDb ?? 0);

            const mid = tracker.node(ctx.createBiquadFilter());
            mid.type = 'peaking';
            mid.frequency.value = Math.max(200, Math.min(8000, Number(p.midSweepHz ?? 2000)));
            mid.Q.value = 1.1;
            mid.gain.value = Number(p.midDb ?? 0);

            const high = tracker.node(ctx.createBiquadFilter());
            high.type = 'highshelf';
            high.frequency.value = 4800;
            high.gain.value = Math.min(14, Number(p.highDb ?? 0));

            cursor.connect(low);
            low.connect(mid);
            mid.connect(high);
            cursor = high;

            moduleUpdaters.set(mod.id, (key, val) => {
              if (key === 'lowDb') setParamSmooth(low.gain, val);
              else if (key === 'midDb') setParamSmooth(mid.gain, val);
              else if (key === 'midSweepHz') setParamSmooth(mid.frequency, Math.max(200, Math.min(8000, val)));
              else if (key === 'highDb') setParamSmooth(high.gain, Math.min(14, val));
            });
            break;
          }

          case 'graphic-eq': {
            const bandNodes = new Map<string, BiquadFilterNode>();
            const specs: [string, number, BiquadFilterType][] = [
              ['b100', 100, 'lowshelf'],
              ['b200', 200, 'peaking'],
              ['b400', 400, 'peaking'],
              ['b800', 800, 'peaking'],
              ['b1600', 1600, 'peaking'],
              ['b3200', 3200, 'peaking'],
              ['b6400', 6400, 'highshelf'],
            ];
            for (const [k, freq, type] of specs) {
              const eqNode = tracker.node(ctx.createBiquadFilter());
              eqNode.type = type;
              eqNode.frequency.value = freq;
              eqNode.Q.value = 1.4;
              eqNode.gain.value = Number(p[k] ?? 0);
              cursor.connect(eqNode);
              cursor = eqNode;
              bandNodes.set(k, eqNode);
            }
            const lvl = tracker.node(ctx.createGain());
            lvl.gain.value = dbToGain(Number(p.levelDb ?? 0));
            cursor.connect(lvl);
            cursor = lvl;

            moduleUpdaters.set(mod.id, (key, val) => {
              if (key === 'levelDb') setParamSmooth(lvl.gain, dbToGain(val));
              else {
                const node = bandNodes.get(key);
                if (node) setParamSmooth(node.gain, val);
              }
            });
            break;
          }

          case 'studio-reverb': {
            let currMix = Math.max(0, Math.min(100, Number(p.mixPct ?? 20))) / 100;
            let currSize = Math.max(1, Math.min(100, Number(p.sizePct ?? 25)));
            let currTone = Math.max(1, Math.min(100, Number(p.tonePct ?? 30)));
            const irDuration = 0.25 + (currSize / 100) * 2.8;
            const dampHz = 1400 + (currTone / 100) * 9500;

            const sum = tracker.node(ctx.createGain());
            const dry = tracker.node(ctx.createGain());
            const wet = tracker.node(ctx.createGain());
            dry.gain.value = 1 - currMix * 0.3;
            wet.gain.value = currMix * 0.65;

            const conv = tracker.convolver(ctx.createConvolver());
            conv.buffer = getCachedReverbImpulse(ctx, irDuration, 2.6, dampHz);

            cursor.connect(dry);
            dry.connect(sum);
            cursor.connect(conv);
            conv.connect(wet);
            wet.connect(sum);
            cursor = sum;

            moduleUpdaters.set(mod.id, (key, val) => {
              if (key === 'mixPct') {
                currMix = Math.max(0, Math.min(100, val)) / 100;
                setParamSmooth(dry.gain, 1 - currMix * 0.3);
                setParamSmooth(wet.gain, currMix * 0.65);
              } else if (key === 'sizePct' || key === 'tonePct') {
                if (key === 'sizePct') currSize = Math.max(1, Math.min(100, val));
                else currTone = Math.max(1, Math.min(100, val));
                conv.buffer = getCachedReverbImpulse(
                  ctx,
                  0.25 + (currSize / 100) * 2.8,
                  2.6,
                  1400 + (currTone / 100) * 9500
                );
              }
            });
            break;
          }

          case 'space-maker': {
            let currMix = Math.max(0, Math.min(100, Number(p.mixPct ?? 25))) / 100;
            let currSize = Math.max(0.2, Math.min(5, Number(p.size ?? 1.9)));
            let currDamp = Math.max(1000, Math.min(16000, Number(p.dampeningHz ?? 7500)));
            const currWidth = Math.max(0, Math.min(10, Number(p.width ?? 4.0)));

            const sum = tracker.node(ctx.createGain());
            const dry = tracker.node(ctx.createGain());
            const wet = tracker.node(ctx.createGain());
            dry.gain.value = 1 - currMix * 0.25;
            wet.gain.value = currMix * 0.72;

            const conv = tracker.convolver(ctx.createConvolver());
            conv.buffer = getCachedReverbImpulse(ctx, 0.5 + currSize * 0.65, 2.2, currDamp);

            const splitter = tracker.node(ctx.createChannelSplitter(2));
            const merger = tracker.node(ctx.createChannelMerger(2));
            const widthDelay = tracker.node(ctx.createDelay(0.05));
            widthDelay.delayTime.value = (currWidth / 10) * 0.016;

            cursor.connect(dry);
            dry.connect(sum);
            cursor.connect(conv);
            conv.connect(splitter);
            splitter.connect(merger, 0, 0);
            splitter.connect(widthDelay, 1);
            widthDelay.connect(merger, 0, 1);
            merger.connect(wet);
            wet.connect(sum);
            cursor = sum;

            moduleUpdaters.set(mod.id, (key, val) => {
              if (key === 'mixPct') {
                currMix = Math.max(0, Math.min(100, val)) / 100;
                setParamSmooth(dry.gain, 1 - currMix * 0.25);
                setParamSmooth(wet.gain, currMix * 0.72);
              } else if (key === 'width') {
                setParamSmooth(widthDelay.delayTime, (Math.max(0, Math.min(10, val)) / 10) * 0.016);
              } else if (key === 'size' || key === 'dampeningHz') {
                if (key === 'size') currSize = Math.max(0.2, Math.min(5, val));
                else currDamp = Math.max(1000, Math.min(16000, val));
                conv.buffer = getCachedReverbImpulse(ctx, 0.5 + currSize * 0.65, 2.2, currDamp);
              }
            });
            break;
          }

          case 'd-delay': {
            const delaySec = computeDelaySec(Number(p.timeHz ?? 0.35));
            const feedback = Math.min(0.85, Math.max(0, Number(p.feedbackPct ?? 25) / 100));
            const dryPct = Math.max(0, Math.min(100, Number(p.dryPct ?? 100))) / 100;
            const wetPct = Math.max(0, Math.min(100, Number(p.wetPct ?? 30))) / 100;
            const volDb = Math.max(-24, Math.min(12, Number(p.volumeDb ?? 0)));

            const sum = tracker.node(ctx.createGain());
            const dry = tracker.node(ctx.createGain());
            const wet = tracker.node(ctx.createGain());
            dry.gain.value = dryPct;
            wet.gain.value = wetPct * dbToGain(volDb);

            const delay = tracker.node(ctx.createDelay(2.5));
            delay.delayTime.value = delaySec;
            const fb = tracker.node(ctx.createGain());
            fb.gain.value = feedback;
            const hp = tracker.node(ctx.createBiquadFilter());
            hp.type = 'highpass';
            hp.frequency.value = Math.max(60, Number(p.hpHz ?? 400));
            const lp = tracker.node(ctx.createBiquadFilter());
            lp.type = 'lowpass';
            lp.frequency.value = Math.min(16000, Number(p.lpHz ?? 3200));

            cursor.connect(dry);
            dry.connect(sum);

            cursor.connect(delay);
            delay.connect(hp);
            hp.connect(lp);
            lp.connect(fb);
            fb.connect(delay);
            lp.connect(wet);
            wet.connect(sum);
            cursor = sum;

            let currWet = wetPct;
            let currVolDb = volDb;
            moduleUpdaters.set(mod.id, (key, val) => {
              if (key === 'timeHz') setParamSmooth(delay.delayTime, computeDelaySec(val));
              else if (key === 'feedbackPct') setParamSmooth(fb.gain, Math.min(0.85, Math.max(0, val / 100)));
              else if (key === 'hpHz') setParamSmooth(hp.frequency, Math.max(60, val));
              else if (key === 'lpHz') setParamSmooth(lp.frequency, Math.min(16000, val));
              else if (key === 'dryPct') setParamSmooth(dry.gain, Math.max(0, Math.min(100, val)) / 100);
              else if (key === 'wetPct') {
                currWet = Math.max(0, Math.min(100, val)) / 100;
                setParamSmooth(wet.gain, currWet * dbToGain(currVolDb));
              } else if (key === 'volumeDb') {
                currVolDb = Math.max(-24, Math.min(12, val));
                setParamSmooth(wet.gain, currWet * dbToGain(currVolDb));
              }
            });
            break;
          }

          case 'warm-saturation': {
            const drivePct = Number(p.drivePct ?? 35);
            const warmthPct = Math.max(0, Math.min(100, Number(p.warmthPct ?? 50)));
            const mix = Math.max(0, Math.min(100, Number(p.mixPct ?? 60))) / 100;
            const sum = tracker.node(ctx.createGain());
            const dry = tracker.node(ctx.createGain());
            const wet = tracker.node(ctx.createGain());
            dry.gain.value = 1 - mix;
            wet.gain.value = mix;

            const shaper = tracker.node(ctx.createWaveShaper());
            shaper.curve = createSaturationCurve(drivePct);
            shaper.oversample = '2x';

            const warmBody = tracker.node(ctx.createBiquadFilter());
            warmBody.type = 'peaking';
            warmBody.frequency.value = 300;
            warmBody.Q.value = 0.85;
            warmBody.gain.value = (warmthPct / 100) * 4.5;

            const analogLp = tracker.node(ctx.createBiquadFilter());
            analogLp.type = 'lowpass';
            analogLp.frequency.value = 17500 - (warmthPct / 100) * 9500;

            cursor.connect(dry);
            dry.connect(sum);
            cursor.connect(shaper);
            shaper.connect(warmBody);
            warmBody.connect(analogLp);
            analogLp.connect(wet);
            wet.connect(sum);
            cursor = sum;

            moduleUpdaters.set(mod.id, (key, val) => {
              if (key === 'drivePct') shaper.curve = createSaturationCurve(val);
              else if (key === 'warmthPct') {
                const w = Math.max(0, Math.min(100, val)) / 100;
                setParamSmooth(warmBody.gain, w * 4.5);
                setParamSmooth(analogLp.frequency, 17500 - w * 9500);
              } else if (key === 'mixPct') {
                const m = Math.max(0, Math.min(100, val)) / 100;
                setParamSmooth(dry.gain, 1 - m);
                setParamSmooth(wet.gain, m);
              }
            });
            break;
          }

          case 'clean-limiter': {
            const ceilingDb = Math.max(-24, Math.min(-0.1, Number(p.ceilingDb ?? -1)));
            const gainDb = Math.max(-18, Math.min(18, Number(p.gainDb ?? 2.5)));
            const releaseMs = Math.max(10, Math.min(500, Number(p.releaseMs ?? 75)));

            if (workletReady) {
              try {
                const limNode = tracker.worklet(
                  new AudioWorkletNode(ctx, 'vibba-limiter-processor', {
                    numberOfInputs: 1,
                    numberOfOutputs: 1,
                    outputChannelCount: [2],
                  })
                );
                const ceilParam = getWorkletParam(limNode, 'ceilingDb');
                const gainParam = getWorkletParam(limNode, 'gainDb');
                const relParam = getWorkletParam(limNode, 'releaseMs');
                ceilParam.value = ceilingDb;
                gainParam.value = gainDb;
                relParam.value = releaseMs;

                cursor.connect(limNode);
                cursor = limNode;

                moduleUpdaters.set(mod.id, (key, val) => {
                  if (key === 'gainDb') setParamSmooth(gainParam, Math.max(-18, Math.min(18, val)));
                  else if (key === 'ceilingDb') setParamSmooth(ceilParam, Math.max(-24, Math.min(-0.1, val)));
                  else if (key === 'releaseMs') setParamSmooth(relParam, Math.max(10, Math.min(500, val)));
                });
                break;
              } catch {
                // fallback cleanly below if worklet unavailable on context
              }
            }

            const gainNode = tracker.node(ctx.createGain());
            gainNode.gain.value = dbToGain(gainDb);
            const limiter = tracker.node(ctx.createDynamicsCompressor());
            limiter.threshold.value = ceilingDb;
            limiter.ratio.value = 20;
            limiter.attack.value = 0.001;
            limiter.release.value = Math.max(0.01, releaseMs / 1000);
            limiter.knee.value = 0;

            const guard = tracker.node(ctx.createWaveShaper());
            guard.curve = createBrickwallCurve(dbToGain(ceilingDb));

            cursor.connect(gainNode);
            gainNode.connect(limiter);
            limiter.connect(guard);
            cursor = guard;

            moduleUpdaters.set(mod.id, (key, val) => {
              if (key === 'gainDb') setParamSmooth(gainNode.gain, dbToGain(Math.max(-18, Math.min(18, val))));
              else if (key === 'ceilingDb') {
                const c = Math.max(-24, Math.min(-0.1, val));
                setParamSmooth(limiter.threshold, c);
                guard.curve = createBrickwallCurve(dbToGain(c));
              } else if (key === 'releaseMs') setParamSmooth(limiter.release, Math.max(0.01, val / 1000));
            });
            break;
          }

          case 'pumper': {
            const pumpGain = tracker.node(ctx.createGain());
            let currAmount = Math.max(0, Math.min(100, Number(p.amountPct ?? 25))) / 100;
            let currPhase = Number(p.phaseDeg ?? 0);
            let currRate = Math.max(1, Number(p.rateDiv ?? 4));

            const scheduleWindow = (
              windowStartAudio: number,
              windowStartTimeline: number,
              windowDurSec: number,
              activeBpm: number
            ) => {
              if (currAmount <= 0 || windowDurSec <= 0) {
                pumpGain.gain.setValueAtTime(1, windowStartAudio);
                return;
              }
              const beatDur = (60 / Math.max(40, activeBpm)) * (4 / currRate);
              const phaseOffsetSec = (currPhase / 360) * beatDur;
              const winEndTimeline = windowStartTimeline + windowDurSec;
              const firstBeatIdx = Math.floor((windowStartTimeline - phaseOffsetSec) / beatDur);
              const lastBeatIdx = Math.ceil((winEndTimeline - phaseOffsetSec) / beatDur);
              const duckFloor = 1 - currAmount * 0.72;

              for (let idx = firstBeatIdx; idx <= lastBeatIdx; idx++) {
                const beatTimeline = idx * beatDur + phaseOffsetSec;
                const beatAudio = windowStartAudio + (beatTimeline - windowStartTimeline);
                const rampEndAudio = beatAudio + beatDur * 0.82;
                if (rampEndAudio <= windowStartAudio) continue;
                if (beatAudio >= windowStartAudio + windowDurSec) break;
                if (beatAudio >= windowStartAudio) {
                  pumpGain.gain.setValueAtTime(duckFloor, beatAudio);
                  pumpGain.gain.linearRampToValueAtTime(1, rampEndAudio);
                } else {
                  const frac = Math.min(1, (windowStartAudio - beatAudio) / (beatDur * 0.82));
                  pumpGain.gain.setValueAtTime(duckFloor + (1 - duckFloor) * frac, windowStartAudio);
                  pumpGain.gain.linearRampToValueAtTime(1, rampEndAudio);
                }
              }
            };

            const resetAt = (audioTime: number) => {
              pumpGain.gain.cancelScheduledValues(audioTime);
              pumpGain.gain.setValueAtTime(1, audioTime);
            };

            if (isOffline && totalDurationSec > 0) {
              scheduleWindow(0, 0, totalDurationSec, bpm);
            }

            pumperControllers.push({ scheduleWindow, resetAt });
            cursor.connect(pumpGain);
            cursor = pumpGain;

            moduleUpdaters.set(mod.id, (key, val) => {
              if (key === 'amountPct') currAmount = Math.max(0, Math.min(100, val)) / 100;
              else if (key === 'phaseDeg') currPhase = val;
              else if (key === 'rateDiv') currRate = Math.max(1, val);
              if (currAmount <= 0) {
                resetAt(ctx.currentTime);
              }
            });
            break;
          }

          case 'gain': {
            const g = tracker.node(ctx.createGain());
            g.gain.value = dbToGain(Number(p.gainDb ?? 0));
            cursor.connect(g);
            cursor = g;

            moduleUpdaters.set(mod.id, (key, val) => {
              if (key === 'gainDb') setParamSmooth(g.gain, dbToGain(val));
            });
            break;
          }

          case 'bitcrusher': {
            const bits = Math.max(4, Math.min(16, Number(p.bits ?? 11)));
            const downsample = Math.max(1, Math.min(16, Number(p.downsample ?? 3)));
            const toneHz = Math.max(1200, Math.min(18000, Number(p.toneHz ?? 11500)));
            const mix = Math.max(0, Math.min(100, Number(p.mixPct ?? 25))) / 100;

            const toneFilter = tracker.node(ctx.createBiquadFilter());
            toneFilter.type = 'lowpass';
            toneFilter.frequency.value = toneHz;

            if (workletReady) {
              try {
                const bcNode = tracker.worklet(
                  new AudioWorkletNode(ctx, 'vibba-bitcrush-processor', {
                    numberOfInputs: 1,
                    numberOfOutputs: 1,
                    outputChannelCount: [2],
                  })
                );
                const bitsParam = getWorkletParam(bcNode, 'bits');
                const dsParam = getWorkletParam(bcNode, 'downsample');
                const mixParam = getWorkletParam(bcNode, 'mix');
                bitsParam.value = bits;
                dsParam.value = downsample;
                mixParam.value = mix;

                cursor.connect(bcNode);
                bcNode.connect(toneFilter);
                cursor = toneFilter;

                moduleUpdaters.set(mod.id, (key, val) => {
                  if (key === 'bits') setParamSmooth(bitsParam, Math.max(4, Math.min(16, val)));
                  else if (key === 'downsample') setParamSmooth(dsParam, Math.max(1, Math.min(16, val)));
                  else if (key === 'mixPct') setParamSmooth(mixParam, Math.max(0, Math.min(100, val)) / 100);
                  else if (key === 'toneHz') setParamSmooth(toneFilter.frequency, Math.max(1200, Math.min(18000, val)));
                });
                break;
              } catch {
                // fall through to soft staircase fallback
              }
            }

            const shaper = tracker.node(ctx.createWaveShaper());
            shaper.curve = createSaturationCurve(Math.min(100, (16 - bits) * 7));
            cursor.connect(shaper);
            shaper.connect(toneFilter);
            cursor = toneFilter;
            break;
          }

          case 'hyper-chorus': {
            const rateHz = Math.max(0.15, Math.min(5, Number(p.rateHz ?? 1.2)));
            const depthMs = Math.max(1, Math.min(20, Number(p.depthMs ?? 10)));
            let width = Math.max(0, Math.min(100, Number(p.widthPct ?? 80))) / 100;
            let mix = Math.max(0, Math.min(100, Number(p.mixPct ?? 36))) / 100;

            const sum = tracker.node(ctx.createGain());
            const dry = tracker.node(ctx.createGain());
            const wet = tracker.node(ctx.createGain());
            dry.gain.value = 1 - mix * 0.25;
            wet.gain.value = mix * 0.75;

            const dL = tracker.node(ctx.createDelay(0.08));
            const dR = tracker.node(ctx.createDelay(0.08));
            dL.delayTime.value = 0.014;
            dR.delayTime.value = 0.021;

            const lfoL = tracker.oscillator(ctx.createOscillator());
            const lfoR = tracker.oscillator(ctx.createOscillator());
            lfoL.frequency.value = rateHz;
            lfoR.frequency.value = rateHz * 1.13;
            const depthGainL = tracker.node(ctx.createGain());
            const depthGainR = tracker.node(ctx.createGain());
            depthGainL.gain.value = (depthMs / 1000) * 0.45;
            depthGainR.gain.value = (depthMs / 1000) * 0.45;

            lfoL.connect(depthGainL);
            lfoR.connect(depthGainR);
            depthGainL.connect(dL.delayTime);
            depthGainR.connect(dR.delayTime);
            lfoL.start();
            lfoR.start();

            const panL = tracker.node(ctx.createStereoPanner());
            const panR = tracker.node(ctx.createStereoPanner());
            panL.pan.value = -width;
            panR.pan.value = width;

            cursor.connect(dry);
            dry.connect(sum);
            cursor.connect(dL);
            cursor.connect(dR);
            dL.connect(panL);
            dR.connect(panR);
            panL.connect(wet);
            panR.connect(wet);
            wet.connect(sum);
            cursor = sum;

            moduleUpdaters.set(mod.id, (key, val) => {
              if (key === 'rateHz') {
                const r = Math.max(0.15, Math.min(5, val));
                setParamSmooth(lfoL.frequency, r);
                setParamSmooth(lfoR.frequency, r * 1.13);
              } else if (key === 'depthMs') {
                const d = (Math.max(1, Math.min(20, val)) / 1000) * 0.45;
                setParamSmooth(depthGainL.gain, d);
                setParamSmooth(depthGainR.gain, d);
              } else if (key === 'widthPct') {
                width = Math.max(0, Math.min(100, val)) / 100;
                setParamSmooth(panL.pan, -width);
                setParamSmooth(panR.pan, width);
              } else if (key === 'mixPct') {
                mix = Math.max(0, Math.min(100, val)) / 100;
                setParamSmooth(dry.gain, 1 - mix * 0.25);
                setParamSmooth(wet.gain, mix * 0.75);
              }
            });
            break;
          }

          case 'reverse-wash': {
            let swell = Math.max(10, Math.min(100, Number(p.swellPct ?? 70)));
            const preDelaySec = Math.max(0.005, Math.min(0.25, Number(p.preDelayMs ?? 65) / 1000));
            let damp = Math.max(1200, Math.min(12000, Number(p.dampHz ?? 4200)));
            let mix = Math.max(0, Math.min(100, Number(p.mixPct ?? 30))) / 100;

            const sum = tracker.node(ctx.createGain());
            const dry = tracker.node(ctx.createGain());
            const wet = tracker.node(ctx.createGain());
            dry.gain.value = 1 - mix * 0.22;
            wet.gain.value = mix * 0.8;

            const preDelay = tracker.node(ctx.createDelay(0.35));
            preDelay.delayTime.value = preDelaySec;
            const hp = tracker.node(ctx.createBiquadFilter());
            hp.type = 'highpass';
            hp.frequency.value = 280;
            const conv = tracker.convolver(ctx.createConvolver());
            conv.buffer = getCachedReverbImpulse(ctx, 0.8 + (swell / 100) * 2.1, 1.4, damp);

            cursor.connect(dry);
            dry.connect(sum);
            cursor.connect(preDelay);
            preDelay.connect(hp);
            hp.connect(conv);
            conv.connect(wet);
            wet.connect(sum);
            cursor = sum;

            moduleUpdaters.set(mod.id, (key, val) => {
              if (key === 'preDelayMs') setParamSmooth(preDelay.delayTime, Math.max(0.005, Math.min(0.25, val / 1000)));
              else if (key === 'mixPct') {
                mix = Math.max(0, Math.min(100, val)) / 100;
                setParamSmooth(dry.gain, 1 - mix * 0.22);
                setParamSmooth(wet.gain, mix * 0.8);
              } else if (key === 'swellPct' || key === 'dampHz') {
                if (key === 'swellPct') swell = Math.max(10, Math.min(100, val));
                else damp = Math.max(1200, Math.min(12000, val));
                conv.buffer = getCachedReverbImpulse(ctx, 0.8 + (swell / 100) * 2.1, 1.4, damp);
              }
            });
            break;
          }

          case 'telephone': {
            const lowCutHz = Math.max(120, Math.min(1200, Number(p.lowCutHz ?? 340)));
            const highCutHz = Math.max(1200, Math.min(8000, Number(p.highCutHz ?? 2800)));
            const drivePct = Math.max(0, Math.min(100, Number(p.drivePct ?? 35)));
            const mix = Math.max(0, Math.min(100, Number(p.mixPct ?? 75))) / 100;

            const sum = tracker.node(ctx.createGain());
            const dry = tracker.node(ctx.createGain());
            const wet = tracker.node(ctx.createGain());
            dry.gain.value = 1 - mix;
            wet.gain.value = mix;

            const hp1 = tracker.node(ctx.createBiquadFilter());
            hp1.type = 'highpass';
            hp1.frequency.value = lowCutHz;
            hp1.Q.value = 1.2;

            const lp1 = tracker.node(ctx.createBiquadFilter());
            lp1.type = 'lowpass';
            lp1.frequency.value = highCutHz;
            lp1.Q.value = 1.4;

            const shaper = tracker.node(ctx.createWaveShaper());
            shaper.curve = createSaturationCurve(drivePct);

            cursor.connect(dry);
            dry.connect(sum);
            cursor.connect(hp1);
            hp1.connect(lp1);
            lp1.connect(shaper);
            shaper.connect(wet);
            wet.connect(sum);
            cursor = sum;

            moduleUpdaters.set(mod.id, (key, val) => {
              if (key === 'lowCutHz') setParamSmooth(hp1.frequency, Math.max(120, Math.min(1200, val)));
              else if (key === 'highCutHz') setParamSmooth(lp1.frequency, Math.max(1200, Math.min(8000, val)));
              else if (key === 'drivePct') shaper.curve = createSaturationCurve(val);
              else if (key === 'mixPct') {
                const m = Math.max(0, Math.min(100, val)) / 100;
                setParamSmooth(dry.gain, 1 - m);
                setParamSmooth(wet.gain, m);
              }
            });
            break;
          }

          case 'glitch-stutter': {
            const intensity = Math.max(0, Math.min(100, Number(p.intensityPct ?? 45)));
            const mix = Math.max(0, Math.min(100, Number(p.mixPct ?? 100))) / 100;
            if (workletReady) {
              try {
                const gNode = tracker.worklet(
                  new AudioWorkletNode(ctx, 'vibba-glitch-processor', {
                    numberOfInputs: 1,
                    numberOfOutputs: 1,
                    outputChannelCount: [2],
                  })
                );
                const intP = getWorkletParam(gNode, 'intensity');
                const bpmP = getWorkletParam(gNode, 'bpm');
                intP.value = intensity;
                bpmP.value = bpm;

                const gSum = tracker.node(ctx.createGain());
                const gDry = tracker.node(ctx.createGain());
                const gWet = tracker.node(ctx.createGain());
                gDry.gain.value = 1 - mix;
                gWet.gain.value = mix;

                cursor.connect(gDry);
                gDry.connect(gSum);
                cursor.connect(gNode);
                gNode.connect(gWet);
                gWet.connect(gSum);
                cursor = gSum;

                moduleUpdaters.set(mod.id, (key, val) => {
                  if (key === 'intensityPct') setParamSmooth(intP, Math.max(0, Math.min(100, val)));
                  else if (key === 'mixPct') {
                    const m = Math.max(0, Math.min(100, val)) / 100;
                    setParamSmooth(gDry.gain, 1 - m);
                    setParamSmooth(gWet.gain, m);
                  }
                });
              } catch {
                // ignore fallback
              }
            }
            break;
          }
        }
      }
    }

    // Dedicated BPM-synced stereo Delay Throw send (allocated only when 'delay' automation exists)
    const hasDelayAuto = (track.automation || []).some((pt) => pt.param === 'delay');
    if (hasDelayAuto) {
      const delayThrowSum = tracker.node(ctx.createGain());
      const delayThrowDry = tracker.node(ctx.createGain());
      delayThrowDry.gain.value = 1;
      delayThrowWet = tracker.node(ctx.createGain());
      delayThrowWet.gain.value = 0;

      const beatThrowSec = Math.max(0.12, Math.min(0.95, (60 / Math.max(40, bpm)) * 0.75));
      const delayThrowNode = tracker.node(ctx.createDelay(1.5));
      delayThrowNode.delayTime.value = beatThrowSec;
      const delayThrowHp = tracker.node(ctx.createBiquadFilter());
      delayThrowHp.type = 'highpass';
      delayThrowHp.frequency.value = 340;
      const delayThrowLp = tracker.node(ctx.createBiquadFilter());
      delayThrowLp.type = 'lowpass';
      delayThrowLp.frequency.value = 3400;
      const delayThrowFb = tracker.node(ctx.createGain());
      delayThrowFb.gain.value = 0.42;

      cursor.connect(delayThrowDry);
      delayThrowDry.connect(delayThrowSum);
      cursor.connect(delayThrowNode);
      delayThrowNode.connect(delayThrowHp);
      delayThrowHp.connect(delayThrowLp);
      delayThrowLp.connect(delayThrowFb);
      delayThrowFb.connect(delayThrowNode);
      delayThrowLp.connect(delayThrowWet);
      delayThrowWet.connect(delayThrowSum);
      cursor = delayThrowSum;
    }

    // Vocal Doubler (active under AutoTune)
    if (track.autopitchEnabled) {
      const amount = Math.max(0, Math.min(100, atCfg.amountPct)) / 100;
      const dSum = tracker.node(ctx.createGain());
      const dDry = tracker.node(ctx.createGain());
      doublerWet = tracker.node(ctx.createGain());
      dDry.gain.value = 1;
      doublerWet.gain.value = atCfg.preset.doublerMult * amount;
      const microDelay = tracker.node(ctx.createDelay(0.1));
      microDelay.delayTime.value = atCfg.preset.doublerDelaySec;
      cursor.connect(dDry);
      dDry.connect(dSum);
      cursor.connect(microDelay);
      microDelay.connect(doublerWet);
      doublerWet.connect(dSum);
      cursor = dSum;
    }

    cursor.connect(wetChainGain);
    wetChainGain.connect(postBlendGain);
  }

  // Reverb Send: routes to ONE shared session AUX Convolver when provided (post-muteGain below)
  const reverbSendWet = tracker.node(ctx.createGain());
  reverbSendWet.gain.value = Math.min(1, track.reverbSend / 100) * 0.55;
  let reverbSendDry: GainNode | undefined;
  let preOutNode: AudioNode = postBlendGain;
  if (!sharedReverbDest && track.reverbSend > 0) {
    const sendSum = tracker.node(ctx.createGain());
    reverbSendDry = tracker.node(ctx.createGain());
    reverbSendDry.gain.value = 1;
    const sendConv = tracker.convolver(ctx.createConvolver());
    sendConv.buffer = getCachedReverbImpulse(ctx, 1.8, 2.4, 5200);
    preOutNode.connect(reverbSendDry);
    reverbSendDry.connect(sendSum);
    preOutNode.connect(sendConv);
    sendConv.connect(reverbSendWet);
    reverbSendWet.connect(sendSum);
    preOutNode = sendSum;
  }

  // Track-level Glitch / Reverse-Repeat Automation Node (only engages when 'glitch' automation exists)
  const hasGlitchAuto = (track.automation || []).some((pt) => pt.param === 'glitch');
  let glitchAutoNode: AudioWorkletNode | undefined;
  let glitchIntensityParam: AudioParam | undefined;
  let glitchBpmParam: AudioParam | undefined;
  if (workletReady && hasGlitchAuto) {
    try {
      glitchAutoNode = tracker.worklet(
        new AudioWorkletNode(ctx, 'vibba-glitch-processor', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [2],
        })
      );
      const intParam = getWorkletParam(glitchAutoNode, 'intensity');
      const bpmParam = getWorkletParam(glitchAutoNode, 'bpm');
      intParam.value = 0;
      bpmParam.value = bpm;
      glitchIntensityParam = intParam;
      glitchBpmParam = bpmParam;
    } catch {
      glitchAutoNode = undefined;
      glitchIntensityParam = undefined;
      glitchBpmParam = undefined;
    }
  }

  const hasFilterAuto = (track.automation || []).some((pt) => pt.param === 'filter');
  const autoFilter = tracker.node(ctx.createBiquadFilter());
  autoFilter.type = 'lowpass';
  autoFilter.frequency.value = 19500;
  autoFilter.Q.value = hasFilterAuto ? 1.4 : 0.707;

  const duckGain = tracker.node(ctx.createGain());
  duckGain.gain.value = 1;

  const trackVol = tracker.node(ctx.createGain());
  trackVol.gain.value = dbToGain(track.volumeDb);
  const panner = tracker.node(ctx.createStereoPanner());
  panner.pan.value = Math.max(-1, Math.min(1, track.pan / 100));
  const muteGain = tracker.node(ctx.createGain());
  muteGain.gain.value = isAudible ? 1 : 0;

  if (glitchAutoNode) {
    preOutNode.connect(glitchAutoNode);
    glitchAutoNode.connect(autoFilter);
  } else {
    preOutNode.connect(autoFilter);
  }
  autoFilter.connect(duckGain);
  duckGain.connect(trackVol);
  trackVol.connect(panner);
  panner.connect(muteGain);
  muteGain.connect(destination);
  if (sharedReverbDest) {
    muteGain.connect(reverbSendWet);
    reverbSendWet.connect(sharedReverbDest);
  }

  return {
    input: trackInput,
    handle: {
      trackVol,
      duckGain,
      panner,
      muteGain,
      dryBypassGain,
      wetChainGain,
      reverbSendDry,
      reverbSendWet,
      delayThrowWet,
      glitchIntensityParam,
      glitchBpmParam,
      autoFilter,
      doublerWet,
      autoTuneControl,
      pumperControllers,
      modules: moduleUpdaters,
    },
    dispose: () => {
      tracker.dispose();
    },
  };
}

function interpolateAutoValue(
  pts: { timeSec: number; val: number }[],
  atTime: number,
  fallbackVal: number,
  isLog = false
): number {
  if (pts.length === 0) return fallbackVal;
  if (atTime <= pts[0].timeSec) return pts[0].val;
  if (atTime >= pts[pts.length - 1].timeSec) return pts[pts.length - 1].val;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (atTime >= a.timeSec && atTime <= b.timeSec) {
      const span = b.timeSec - a.timeSec;
      if (span <= 0.0001) return b.val;
      const t = (atTime - a.timeSec) / span;
      if (isLog) {
        const av = Math.max(20, a.val);
        const bv = Math.max(20, b.val);
        return av * Math.pow(bv / av, t);
      }
      return a.val + (b.val - a.val) * t;
    }
  }
  return fallbackVal;
}

function scheduleCurveOnParam(
  audioParam: AudioParam,
  rawPts: { timeSec: number; val: number }[],
  fallbackVal: number,
  toAudioVal: (v: number) => number,
  startAtSeconds: number,
  timelineNowSec: number,
  opts: { isLog?: boolean; endAtSeconds?: number } = {}
) {
  audioParam.cancelScheduledValues(timelineNowSec);
  if (rawPts.length === 0) {
    const mapped = toAudioVal(fallbackVal);
    audioParam.setValueAtTime(opts.isLog ? Math.max(20, mapped) : mapped, timelineNowSec);
    return;
  }
  const sorted = [...rawPts].sort((a, b) => a.timeSec - b.timeSec);
  const startRaw = interpolateAutoValue(sorted, startAtSeconds, fallbackVal, opts.isLog);
  const startMapped = toAudioVal(startRaw);
  audioParam.setValueAtTime(opts.isLog ? Math.max(20, startMapped) : startMapped, timelineNowSec);
  const endBound = opts.endAtSeconds;

  for (const pt of sorted) {
    if (pt.timeSec > startAtSeconds) {
      if (endBound !== undefined && pt.timeSec > endBound) break;
      const mapped = toAudioVal(pt.val);
      const targetTime = timelineNowSec + (pt.timeSec - startAtSeconds);
      if (opts.isLog) {
        audioParam.exponentialRampToValueAtTime(Math.max(20, mapped), targetTime);
      } else {
        audioParam.linearRampToValueAtTime(mapped, targetTime);
      }
    }
  }
  if (endBound !== undefined && endBound > startAtSeconds) {
    const endRaw = interpolateAutoValue(sorted, endBound, fallbackVal, opts.isLog);
    const endMapped = toAudioVal(endRaw);
    const endAudioTime = timelineNowSec + (endBound - startAtSeconds);
    if (opts.isLog) {
      audioParam.exponentialRampToValueAtTime(Math.max(20, endMapped), endAudioTime);
    } else {
      audioParam.linearRampToValueAtTime(endMapped, endAudioTime);
    }
  }
}

function scheduleTrackAutomationAndDucking(
  handle: LiveTrackHandle,
  track: StudioTrackData,
  project: StudioProjectData,
  startAtSeconds: number,
  timelineNowSec: number,
  allowDucking: boolean,
  endAtSeconds?: number
) {
  const pts = track.automation || [];
  const grouped: Record<AutomationParam, { timeSec: number; val: number }[]> = {
    volume: [],
    pan: [],
    reverb: [],
    delay: [],
    filter: [],
    glitch: [],
  };
  for (const pt of pts) {
    const p: AutomationParam = pt.param || 'volume';
    const v = typeof pt.value === 'number' ? pt.value : pt.volumeDb;
    if (grouped[p]) grouped[p].push({ timeSec: pt.timeSec, val: v });
  }

  scheduleCurveOnParam(
    handle.trackVol.gain,
    grouped.volume,
    track.volumeDb,
    (db) => dbToGain(Math.max(-48, Math.min(6, db))),
    startAtSeconds,
    timelineNowSec,
    { endAtSeconds }
  );
  scheduleCurveOnParam(
    handle.panner.pan,
    grouped.pan,
    track.pan,
    (pct) => Math.max(-1, Math.min(1, pct / 100)),
    startAtSeconds,
    timelineNowSec,
    { endAtSeconds }
  );
  if (handle.reverbSendWet) {
    scheduleCurveOnParam(
      handle.reverbSendWet.gain,
      grouped.reverb,
      track.reverbSend,
      (pct) => (Math.max(0, Math.min(100, pct)) / 100) * 0.55,
      startAtSeconds,
      timelineNowSec,
      { endAtSeconds }
    );
  }
  if (handle.delayThrowWet) {
    scheduleCurveOnParam(
      handle.delayThrowWet.gain,
      grouped.delay,
      0,
      (pct) => (Math.max(0, Math.min(100, pct)) / 100) * 0.72,
      startAtSeconds,
      timelineNowSec,
      { endAtSeconds }
    );
  }
  if (handle.autoFilter) {
    scheduleCurveOnParam(
      handle.autoFilter.frequency,
      grouped.filter,
      19500,
      (hz) => Math.max(120, Math.min(19500, hz)),
      startAtSeconds,
      timelineNowSec,
      { isLog: true, endAtSeconds }
    );
  }
  if (handle.glitchIntensityParam) {
    scheduleCurveOnParam(
      handle.glitchIntensityParam,
      grouped.glitch,
      0,
      (pct) => Math.max(0, Math.min(100, pct)),
      startAtSeconds,
      timelineNowSec,
      { endAtSeconds }
    );
  }
  if (handle.glitchBpmParam) {
    handle.glitchBpmParam.setValueAtTime(project.bpm, timelineNowSec);
  }

  // Dynamic beat pocket sidechain ducking on dedicated duckGain node
  handle.duckGain.gain.cancelScheduledValues(timelineNowSec);
  handle.duckGain.gain.setValueAtTime(1, timelineNowSec);
  if (allowDucking && track.trackType === 'beat' && track.sidechainDucking) {
    const anySolo = project.tracks.some((t) => t.solo);
    const vocalClips = project.clips.filter((vc) => {
      const vt = project.tracks.find((t) => t.id === vc.trackId);
      return vt && vt.trackType === 'vocal' && !vc.muted && !vt.muted && (!anySolo || vt.solo);
    });
    const duckDepth = dbToGain(-2.4);
    for (const vc of vocalClips) {
      const vStart = vc.startSeconds;
      const vEnd = vc.startSeconds + vc.durationSeconds;
      if (vEnd <= startAtSeconds) continue;
      if (endAtSeconds !== undefined && vStart >= endAtSeconds) continue;
      const relStart = Math.max(0, vStart - startAtSeconds);
      const boundedEnd = endAtSeconds !== undefined ? Math.min(vEnd, endAtSeconds) : vEnd;
      const relEnd = Math.max(relStart + 0.05, boundedEnd - startAtSeconds);
      handle.duckGain.gain.setTargetAtTime(duckDepth, timelineNowSec + relStart, 0.04);
      handle.duckGain.gain.setTargetAtTime(1, timelineNowSec + relEnd, 0.12);
    }
  }
}

/**
 * Shared click-free clip gain envelope used identically by live playback and offline export.
 * Guarantees fade-in and fade-out ramps never overlap or jump abruptly.
 */
function scheduleClipGainEnvelope(
  clipGain: GainNode,
  clip: StudioClipData,
  startWhen: number,
  skipSec: number,
  playDur: number
) {
  const baseGain = dbToGain(clip.gainDb || 0);
  const microFade = Math.min(0.006, playDur * 0.25);

  const requestedFadeIn =
    clip.fadeInSeconds > 0 && skipSec < clip.fadeInSeconds ? clip.fadeInSeconds - skipSec : microFade;
  const requestedFadeOut = clip.fadeOutSeconds > 0 ? clip.fadeOutSeconds : microFade;

  const maxHalf = playDur * 0.48;
  const fadeInDur = Math.max(0.001, Math.min(requestedFadeIn, maxHalf));
  const fadeOutDur = Math.max(0.001, Math.min(requestedFadeOut, maxHalf));

  const startGain =
    clip.fadeInSeconds > 0 && skipSec < clip.fadeInSeconds && skipSec > 0
      ? Math.max(0.0001, baseGain * (skipSec / clip.fadeInSeconds))
      : 0.0001;

  clipGain.gain.setValueAtTime(startGain, startWhen);
  clipGain.gain.linearRampToValueAtTime(baseGain, startWhen + fadeInDur);

  const fadeOutStart = Math.max(startWhen + fadeInDur, startWhen + playDur - fadeOutDur);
  clipGain.gain.setValueAtTime(baseGain, fadeOutStart);
  clipGain.gain.linearRampToValueAtTime(0.0001, startWhen + playDur);
}

function buildVocalGlueBus(ctx: BaseAudioContext, destination: AudioNode): { input: GainNode; dispose: () => void } {
  const tracker = new NodeTracker();
  const input = tracker.node(ctx.createGain());
  const vocalComp = tracker.node(ctx.createDynamicsCompressor());
  vocalComp.threshold.value = -16;
  vocalComp.ratio.value = 2.5;
  vocalComp.attack.value = 0.008;
  vocalComp.release.value = 0.11;
  vocalComp.knee.value = 6;

  const makeup = tracker.node(ctx.createGain());
  makeup.gain.value = dbToGain(1.2);

  input.connect(vocalComp);
  vocalComp.connect(makeup);
  makeup.connect(destination);
  return {
    input,
    dispose: () => tracker.dispose(),
  };
}

const brickwallCurveCache = new Map<number, Float32Array<ArrayBuffer>>();

function createBrickwallCurve(ceilingLin: number): Float32Array<ArrayBuffer> {
  const c = Math.max(0.05, Math.min(0.99, ceilingLin));
  const key = Math.round(c * 1000);
  const cached = brickwallCurveCache.get(key);
  if (cached) return cached;

  const nSamples = 2048;
  const curve = new Float32Array(new ArrayBuffer(nSamples * 4));
  const kneeStart = c * 0.88;
  const kneeHeadroom = c - kneeStart;
  for (let i = 0; i < nSamples; i++) {
    const x = (i * 2) / (nSamples - 1) - 1;
    const ax = Math.abs(x);
    if (ax <= kneeStart) {
      curve[i] = x;
    } else {
      const sign = x < 0 ? -1 : 1;
      const excess = (ax - kneeStart) / Math.max(1e-4, kneeHeadroom);
      curve[i] = sign * (kneeStart + kneeHeadroom * Math.tanh(excess));
    }
  }
  brickwallCurveCache.set(key, curve);
  return curve;
}

function createSafetyLimiterStage(
  ctx: BaseAudioContext,
  workletReady: boolean,
  ceilingDb = -0.8,
  releaseMs = 70
): { input: AudioNode; output: AudioNode; dispose: () => void } {
  const tracker = new NodeTracker();
  const ceilingLin = dbToGain(ceilingDb);
  const guard = tracker.node(ctx.createWaveShaper());
  guard.curve = createBrickwallCurve(ceilingLin);

  if (workletReady) {
    try {
      const lim = tracker.worklet(
        new AudioWorkletNode(ctx, 'vibba-limiter-processor', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [2],
        })
      );
      getWorkletParam(lim, 'ceilingDb').value = ceilingDb;
      getWorkletParam(lim, 'gainDb').value = 0;
      getWorkletParam(lim, 'releaseMs').value = releaseMs;
      lim.connect(guard);
      return {
        input: lim,
        output: guard,
        dispose: () => tracker.dispose(),
      };
    } catch {
      // fallback cleanly below
    }
  }

  const comp = tracker.node(ctx.createDynamicsCompressor());
  comp.threshold.value = ceilingDb;
  comp.ratio.value = 20;
  comp.attack.value = 0.001;
  comp.release.value = releaseMs / 1000;
  comp.knee.value = 0;
  comp.connect(guard);
  return {
    input: comp,
    output: guard,
    dispose: () => tracker.dispose(),
  };
}

function buildMasterBus(
  ctx: BaseAudioContext,
  masterVolumeDb: number,
  masteringPreset: string,
  destination: AudioNode,
  workletReady = false
): {
  input: AudioNode;
  masterGain: GainNode;
  playbackGate: GainNode;
  stereoDirect: GainNode;
  monoSumGain: GainNode;
  dispose: () => void;
} {
  const tracker = new NodeTracker();
  const input = tracker.node(ctx.createGain());

  // Ableton / SSL-style Bus Glue Compressor tying beats, leads & ad-libs together
  const glueComp = tracker.node(ctx.createDynamicsCompressor());
  glueComp.threshold.value = -14;
  glueComp.ratio.value = 2.2;
  glueComp.attack.value = 0.012;
  glueComp.release.value = 0.14;
  glueComp.knee.value = 8;

  const glueDry = tracker.node(ctx.createGain());
  const glueRoom = tracker.convolver(ctx.createConvolver());
  glueRoom.buffer = getCachedReverbImpulse(ctx, 0.75, 3.2, 4800);
  const glueRoomSend = tracker.node(ctx.createGain());
  glueRoomSend.gain.value = 0.045;
  const glueSum = tracker.node(ctx.createGain());

  input.connect(glueComp);
  glueComp.connect(glueDry);
  glueDry.connect(glueSum);
  glueComp.connect(glueRoom);
  glueRoom.connect(glueRoomSend);
  glueRoomSend.connect(glueSum);

  let cursor: AudioNode = glueSum;

  if (masteringPreset === 'dark-punch') {
    const sub = tracker.node(ctx.createBiquadFilter());
    sub.type = 'lowshelf';
    sub.frequency.value = 75;
    sub.gain.value = 2.5;
    const cleanMud = tracker.node(ctx.createBiquadFilter());
    cleanMud.type = 'peaking';
    cleanMud.frequency.value = 310;
    cleanMud.Q.value = 1.2;
    cleanMud.gain.value = -1.8;
    const air = tracker.node(ctx.createBiquadFilter());
    air.type = 'highshelf';
    air.frequency.value = 9000;
    air.gain.value = 2.2;
    cursor.connect(sub);
    sub.connect(cleanMud);
    cleanMud.connect(air);
    cursor = air;
  } else if (masteringPreset === 'streaming-loud') {
    const comp = tracker.node(ctx.createDynamicsCompressor());
    comp.threshold.value = -10;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.006;
    comp.release.value = 0.12;
    const push = tracker.node(ctx.createGain());
    push.gain.value = dbToGain(2.8);
    cursor.connect(comp);
    comp.connect(push);
    cursor = push;
  } else if (masteringPreset === 'space-cathedral') {
    const air = tracker.node(ctx.createBiquadFilter());
    air.type = 'highshelf';
    air.frequency.value = 10000;
    air.gain.value = 3.2;
    const shaper = tracker.node(ctx.createWaveShaper());
    shaper.curve = createSaturationCurve(18);
    cursor.connect(shaper);
    shaper.connect(air);
    cursor = air;
  } else if (masteringPreset === 'warm-tape') {
    const shaper = tracker.node(ctx.createWaveShaper());
    shaper.curve = createSaturationCurve(28);
    const tame = tracker.node(ctx.createBiquadFilter());
    tame.type = 'highshelf';
    tame.frequency.value = 11000;
    tame.gain.value = -1.6;
    cursor.connect(shaper);
    shaper.connect(tame);
    cursor = tame;
  }

  const masterGain = tracker.node(ctx.createGain());
  masterGain.gain.value = dbToGain(masterVolumeDb);

  const safetyStage = createSafetyLimiterStage(ctx, workletReady, -0.8, 70);

  // Switchable Stereo / Mono Master Translation Sum
  const stereoDirect = tracker.node(ctx.createGain());
  const monoSumGain = tracker.node(ctx.createGain());
  const monoDownmix = tracker.node(ctx.createGain());
  monoDownmix.channelCount = 1;
  monoDownmix.channelCountMode = 'explicit';
  monoDownmix.channelInterpretation = 'speakers';
  stereoDirect.gain.value = 1;
  monoSumGain.gain.value = 0;

  const playbackGate = tracker.node(ctx.createGain());
  playbackGate.gain.value = 1;

  cursor.connect(masterGain);
  masterGain.connect(safetyStage.input);
  safetyStage.output.connect(stereoDirect);
  stereoDirect.connect(playbackGate);
  safetyStage.output.connect(monoDownmix);
  monoDownmix.connect(monoSumGain);
  monoSumGain.connect(playbackGate);
  playbackGate.connect(destination);

  return {
    input,
    masterGain,
    playbackGate,
    stereoDirect,
    monoSumGain,
    dispose: () => {
      safetyStage.dispose();
      tracker.dispose();
    },
  };
}

const REC_WORKLET_CODE = `
class VibbaRecProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._active = true;
    this.port.onmessage = (e) => {
      if (e.data === 'stop') this._active = false;
    };
  }
  process(inputs) {
    if (!this._active) return false;
    const input = inputs[0];
    if (input && input[0] && input[0].length > 0) {
      const ch0 = input[0];
      const ch1 = input.length > 1 ? input[1] : null;
      const copy = new Float32Array(ch0.length);
      if (ch1 && ch1.length === ch0.length) {
        let p0 = 0;
        let p1 = 0;
        for (let i = 0; i < ch0.length; i++) {
          const a0 = Math.abs(ch0[i]);
          const a1 = Math.abs(ch1[i]);
          if (a0 > p0) p0 = a0;
          if (a1 > p1) p1 = a1;
        }
        if (p0 > 1e-6 && p1 > 1e-6) {
          for (let i = 0; i < ch0.length; i++) copy[i] = 0.5 * (ch0[i] + ch1[i]);
        } else if (p1 > p0) {
          copy.set(ch1);
        } else {
          copy.set(ch0);
        }
      } else {
        copy.set(ch0);
      }
      this.port.postMessage(copy, [copy.buffer]);
    }
    return true;
  }
}
registerProcessor('vibba-rec-processor', VibbaRecProcessor);

class VibbaAutoTuneProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'enabled', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'retuneMs', defaultValue: 4, minValue: 0, maxValue: 120, automationRate: 'k-rate' },
      { name: 'humanizePct', defaultValue: 10, minValue: 0, maxValue: 100, automationRate: 'k-rate' },
      { name: 'mix', defaultValue: 0.9, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'scaleMask', defaultValue: 4095, minValue: 1, maxValue: 4095, automationRate: 'k-rate' },
    ];
  }
  constructor() {
    super();
    this._active = true;
    this.port.onmessage = (e) => {
      if (e.data === 'stop') this._active = false;
    };
    this.bufSize = 4096;
    this.bufMask = 4095;
    this.bufL = new Float32Array(this.bufSize);
    this.bufR = new Float32Array(this.bufSize);
    this.anaBuf = new Float32Array(1024);
    this.frame = new Float32Array(1024);
    this.corrs = new Float32Array(512);
    this.hannSize = 1024;
    this.hannMask = 1023;
    this.hannTable = new Float32Array(this.hannSize);
    for (let i = 0; i < this.hannSize; i++) {
      this.hannTable[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / this.hannSize));
    }
    this.anaWr = 0;
    this.wr = 0;
    this.hopCount = 0;
    this.ph = 0;
    this.grainLenA = 550;
    this.grainLenB = 550;
    this.targetGrainLen = 550;
    this.currentRatio = 1.0;
    this.targetRatio = 1.0;
    this.smoothedSemis = 0;
    this.detectedPeriod = 220;
    this.lastMidi = -1;
    this.silentQuanta = 0;
  }
  readInterp(buf, delaySamples) {
    const pos = this.wr - delaySamples;
    const base = Math.floor(pos);
    const i0 = base & this.bufMask;
    const i1 = (base + 1) & this.bufMask;
    const frac = pos - base;
    return buf[i0] + (buf[i1] - buf[i0]) * frac;
  }
  detectPitchAndSnap(retuneMs, humanizePct, scaleMask) {
    let sumSq = 0;
    const len = 1024;
    const frame = this.frame;
    const anaBuf = this.anaBuf;
    const anaWr = this.anaWr;
    for (let i = 0; i < len; i++) {
      const s = anaBuf[(anaWr - len + i) & 1023];
      frame[i] = s;
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / len);
    const hopSec = 512 / sampleRate;
    const alpha = Math.exp(-hopSec / Math.max(0.001, retuneMs / 1000));
    if (rms < 0.012) {
      this.smoothedSemis *= 0.82;
      this.targetRatio = Math.pow(2, Math.max(-7, Math.min(7, this.smoothedSemis)) / 12);
      return;
    }
    const minP = Math.max(24, Math.floor(sampleRate / 850));
    const maxP = Math.min(480, Math.floor(sampleRate / 65));

    // Stage 1: coarse 2x lag / 4x sample decimated scan (zero heap allocations)
    let coarseBestP = -1;
    let coarseBestCorr = 0;
    for (let p = minP; p <= maxP; p += 2) {
      let c = 0;
      let a = 0;
      let b = 0;
      const limit = len - p;
      for (let i = 0; i < limit; i += 4) {
        const x = frame[i];
        const y = frame[i + p];
        c += x * y;
        a += x * x;
        b += y * y;
      }
      const denom = Math.sqrt(a * b);
      const norm = denom > 0 ? c / denom : 0;
      if (norm > coarseBestCorr) {
        coarseBestCorr = norm;
        coarseBestP = p;
      }
    }
    if (coarseBestP < 0 || coarseBestCorr < 0.68) {
      this.smoothedSemis *= 0.86;
      this.targetRatio = Math.pow(2, Math.max(-7, Math.min(7, this.smoothedSemis)) / 12);
      return;
    }

    // Stage 2: exact lag refinement around coarse peak for parabolic sub-sample accuracy
    const lo = Math.max(minP, coarseBestP - 3);
    const hi = Math.min(maxP, coarseBestP + 3);
    const corrs = this.corrs;
    let bestP = -1;
    let bestCorr = 0;
    for (let p = lo; p <= hi; p++) {
      let c = 0;
      let a = 0;
      let b = 0;
      const limit = len - p;
      for (let i = 0; i < limit; i += 2) {
        const x = frame[i];
        const y = frame[i + p];
        c += x * y;
        a += x * x;
        b += y * y;
      }
      const denom = Math.sqrt(a * b);
      const norm = denom > 0 ? c / denom : 0;
      corrs[p] = norm;
      if (norm > bestCorr) {
        bestCorr = norm;
        bestP = p;
      }
    }
    if (bestP <= lo || bestP >= hi || bestCorr < 0.78) {
      if (bestCorr < 0.78) {
        this.smoothedSemis *= 0.86;
        this.targetRatio = Math.pow(2, Math.max(-7, Math.min(7, this.smoothedSemis)) / 12);
        return;
      }
    }

    let fineP = bestP;
    if (bestP > lo && bestP < hi) {
      const yL = corrs[bestP - 1];
      const yC = corrs[bestP];
      const yR = corrs[bestP + 1];
      const d = 2 * (yL - 2 * yC + yR);
      if (d !== 0) fineP = bestP + (yL - yR) / d;
    }
    this.detectedPeriod = Math.max(40, Math.min(600, fineP));
    this.targetGrainLen = Math.max(220, Math.min(1400, this.detectedPeriod * 2.5));

    const freq = sampleRate / this.detectedPeriod;
    const midiFloat = 69 + 12 * Math.log2(freq / 440);
    const mask = Math.round(scaleMask) | 0;

    let bestMidi = Math.round(midiFloat);
    let bestDist = 999;
    const center = Math.round(midiFloat);
    for (let cand = center - 6; cand <= center + 6; cand++) {
      const pc = ((cand % 12) + 12) % 12;
      if ((mask & (1 << pc)) !== 0) {
        const d = Math.abs(cand - midiFloat);
        if (d < bestDist) {
          bestDist = d;
          bestMidi = cand;
        }
      }
    }
    let deltaSemis = bestMidi - midiFloat;
    const hum = Math.max(0, Math.min(1, humanizePct / 100));
    if (Math.abs(deltaSemis) < 0.35 && this.lastMidi === bestMidi) {
      deltaSemis *= 1 - hum * 0.65;
    }
    this.lastMidi = bestMidi;
    this.smoothedSemis = this.smoothedSemis * alpha + deltaSemis * (1 - alpha);
    this.targetRatio = Math.pow(2, Math.max(-7, Math.min(7, this.smoothedSemis)) / 12);
  }
  process(inputs, outputs, parameters) {
    if (!this._active) return false;
    const input = inputs[0];
    const output = outputs[0];
    if (!output || output.length === 0) return true;
    const outL = output[0];
    const outR = output[1] || outL;
    const inL = input && input[0];
    const inR = (input && input[1]) || inL;
    if (!inL) {
      outL.fill(0);
      if (outR !== outL) outR.fill(0);
      return true;
    }
    const enabled = parameters.enabled[0];
    const mix = parameters.mix[0];

    if (enabled < 0.5 || mix <= 0.001) {
      this.smoothedSemis = 0;
      this.currentRatio = 1.0;
      this.targetRatio = 1.0;
      outL.set(inL);
      if (outR !== outL) outR.set(inR || inL);
      return true;
    }

    // Silence fast-path: avoid DSP work when track has no active signal
    let peak = 0;
    for (let i = 0; i < inL.length; i++) {
      const a = Math.abs(inL[i]);
      if (a > peak) peak = a;
    }
    if (peak < 1e-7) {
      this.silentQuanta++;
      if (this.silentQuanta > 16) {
        outL.fill(0);
        if (outR !== outL) outR.fill(0);
        return true;
      }
    } else {
      this.silentQuanta = 0;
    }

    const retuneMs = parameters.retuneMs[0];
    const humanizePct = parameters.humanizePct[0];
    const scaleMask = parameters.scaleMask[0];
    const hannTable = this.hannTable;
    const hannSize = this.hannSize;
    const hannMask = this.hannMask;
    const dryMix = 1 - mix;

    for (let i = 0; i < outL.length; i++) {
      const dryL = inL[i];
      const dryR = inR ? inR[i] : dryL;
      const mono = 0.5 * (dryL + dryR);

      this.bufL[this.wr] = dryL;
      this.bufR[this.wr] = dryR;
      this.anaBuf[this.anaWr] = mono;
      this.anaWr = (this.anaWr + 1) & 1023;
      this.wr = (this.wr + 1) & this.bufMask;

      this.hopCount++;
      if (this.hopCount >= 512) {
        this.hopCount = 0;
        this.detectPitchAndSnap(retuneMs, humanizePct, scaleMask);
      }

      // Smooth pitch ratio per sample without per-sample Math.pow()
      this.currentRatio += (this.targetRatio - this.currentRatio) * 0.015;

      const prevPh = this.ph;
      const wIdxPrev = ((prevPh * hannSize) | 0) & hannMask;
      const wAPrev = hannTable[wIdxPrev];
      const effGrain = this.grainLenA * wAPrev + this.grainLenB * (1 - wAPrev);
      const phStep = (1 - this.currentRatio) / effGrain;
      let nextPh = prevPh + phStep;

      // Latch grainLenA ONLY at ph=0 (wA===0) and grainLenB ONLY at ph=0.5 (wB===0) -> zero clicks!
      let didWrap = false;
      if (nextPh >= 1 || nextPh < 0) {
        nextPh -= Math.floor(nextPh);
        this.grainLenA = this.targetGrainLen;
        didWrap = true;
      }
      if (!didWrap && ((prevPh < 0.5 && nextPh >= 0.5) || (prevPh >= 0.5 && nextPh < 0.5))) {
        this.grainLenB = this.targetGrainLen;
      }
      this.ph = nextPh;

      const dA = nextPh * this.grainLenA + 24;
      const phB = nextPh >= 0.5 ? nextPh - 0.5 : nextPh + 0.5;
      const dB = phB * this.grainLenB + 24;
      const wA = hannTable[((nextPh * hannSize) | 0) & hannMask];
      const wB = 1 - wA;

      const wetL = this.readInterp(this.bufL, dA) * wA + this.readInterp(this.bufL, dB) * wB;
      const wetR = this.readInterp(this.bufR, dA) * wA + this.readInterp(this.bufR, dB) * wB;
      outL[i] = dryL * dryMix + wetL * mix;
      if (outR !== outL) outR[i] = dryR * dryMix + wetR * mix;
    }
    return true;
  }
}
registerProcessor('vibba-autotune-processor', VibbaAutoTuneProcessor);

class VibbaGlitchProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'intensity', defaultValue: 0, minValue: 0, maxValue: 100, automationRate: 'a-rate' },
      { name: 'bpm', defaultValue: 140, minValue: 40, maxValue: 240, automationRate: 'k-rate' },
    ];
  }
  constructor() {
    super();
    this._active = true;
    this.port.onmessage = (e) => {
      if (e.data === 'stop') this._active = false;
    };
    this.cap = 96000;
    this.bufL = new Float32Array(this.cap);
    this.bufR = new Float32Array(this.cap);
    this.wr = 0;
    this.active = false;
    this.frozenEnd = 0;
    this.sliceLen = 8000;
    this.playPos = 0;
  }
  process(inputs, outputs, parameters) {
    if (!this._active) return false;
    const input = inputs[0];
    const output = outputs[0];
    if (!output || output.length === 0) return true;
    const outL = output[0];
    const outR = output[1] || outL;
    const inL = input && input[0];
    const inR = (input && input[1]) || inL;
    if (!inL) {
      outL.fill(0);
      if (outR !== outL) outR.fill(0);
      return true;
    }
    const intArr = parameters.intensity;
    const bpm = Math.max(40, Math.min(240, parameters.bpm[0]));
    const beatSamples = Math.round((60 / bpm) * sampleRate);

    for (let i = 0; i < outL.length; i++) {
      const intensity = intArr.length > 1 ? intArr[i] : intArr[0];
      const dryL = inL[i];
      const dryR = inR ? inR[i] : dryL;

      if (intensity <= 5) {
        this.bufL[this.wr] = dryL;
        this.bufR[this.wr] = dryR;
        this.wr = (this.wr + 1) % this.cap;
        this.active = false;
        this.playPos = 0;
        outL[i] = dryL;
        if (outR !== outL) outR[i] = dryR;
      } else {
        const div = intensity > 68 ? 0.5 : intensity > 35 ? 0.25 : 0.5;
        const targetLen = Math.max(384, Math.min(this.cap - 256, Math.round(beatSamples * div)));
        if (!this.active) {
          this.active = true;
          this.frozenEnd = this.wr;
          this.sliceLen = targetLen;
          this.playPos = 0;
        } else if (Math.abs(targetLen - this.sliceLen) > 128) {
          this.sliceLen = targetLen;
          this.playPos = this.playPos % this.sliceLen;
        }
        const isRev = intensity > 68;
        const idx = isRev ? (this.sliceLen - 1 - this.playPos) : this.playPos;
        const rd = (this.frozenEnd - this.sliceLen + idx + this.cap * 2) % this.cap;
        const edgeFade = Math.min(1, Math.min(this.playPos, this.sliceLen - 1 - this.playPos) / 96);
        outL[i] = this.bufL[rd] * edgeFade;
        if (outR !== outL) outR[i] = this.bufR[rd] * edgeFade;
        this.playPos = (this.playPos + 1) % this.sliceLen;
      }
    }
    return true;
  }
}
registerProcessor('vibba-glitch-processor', VibbaGlitchProcessor);

class VibbaBitcrushProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'bits', defaultValue: 11, minValue: 4, maxValue: 16, automationRate: 'k-rate' },
      { name: 'downsample', defaultValue: 3, minValue: 1, maxValue: 16, automationRate: 'k-rate' },
      { name: 'mix', defaultValue: 0.25, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }
  constructor() {
    super();
    this._active = true;
    this.port.onmessage = (e) => {
      if (e.data === 'stop') this._active = false;
    };
    this.holdL = 0;
    this.holdR = 0;
    this.count = 0;
    this.lastBits = -1;
    this.step = 2 / Math.pow(2, 11);
    this.invStep = 1 / this.step;
  }
  process(inputs, outputs, parameters) {
    if (!this._active) return false;
    const input = inputs[0];
    const output = outputs[0];
    if (!output || output.length === 0) return true;
    const outL = output[0];
    const outR = output[1] || outL;
    const inL = input && input[0];
    const inR = (input && input[1]) || inL;
    if (!inL) {
      outL.fill(0);
      if (outR !== outL) outR.fill(0);
      return true;
    }
    const bits = Math.max(4, Math.min(16, parameters.bits[0]));
    if (bits !== this.lastBits) {
      this.lastBits = bits;
      this.step = 2 / Math.pow(2, bits);
      this.invStep = 1 / this.step;
    }
    const ds = Math.max(1, Math.round(parameters.downsample[0]));
    const mix = Math.max(0, Math.min(1, parameters.mix[0]));
    const dryMix = 1 - mix;
    const step = this.step;
    const invStep = this.invStep;

    for (let i = 0; i < outL.length; i++) {
      const dryL = inL[i];
      const dryR = inR ? inR[i] : dryL;
      if (this.count === 0) {
        this.holdL = step * Math.round(dryL * invStep);
        this.holdR = step * Math.round(dryR * invStep);
      }
      this.count++;
      if (this.count >= ds) this.count = 0;
      outL[i] = dryL * dryMix + this.holdL * mix;
      if (outR !== outL) outR[i] = dryR * dryMix + this.holdR * mix;
    }
    return true;
  }
}
registerProcessor('vibba-bitcrush-processor', VibbaBitcrushProcessor);

class VibbaGateProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'thresholdDb', defaultValue: -32, minValue: -70, maxValue: 0, automationRate: 'k-rate' },
      { name: 'attackMs', defaultValue: 5, minValue: 1, maxValue: 120, automationRate: 'k-rate' },
      { name: 'releaseMs', defaultValue: 180, minValue: 20, maxValue: 800, automationRate: 'k-rate' },
    ];
  }
  constructor() {
    super();
    this._active = true;
    this.port.onmessage = (e) => {
      if (e.data === 'stop') this._active = false;
    };
    this.env = 0;
    this.gain = 1;
    this.lastThreshDb = NaN;
    this.lastAtkMs = NaN;
    this.lastRelMs = NaN;
    this.threshLin = 0.025;
    this.atkCoeff = 0.99;
    this.relCoeff = 0.999;
  }
  process(inputs, outputs, parameters) {
    if (!this._active) return false;
    const input = inputs[0];
    const output = outputs[0];
    if (!output || output.length === 0) return true;
    const outL = output[0];
    const outR = output[1] || outL;
    const inL = input && input[0];
    const inR = (input && input[1]) || inL;
    if (!inL) {
      outL.fill(0);
      if (outR !== outL) outR.fill(0);
      return true;
    }
    const tDb = parameters.thresholdDb[0];
    const aMs = parameters.attackMs[0];
    const rMs = parameters.releaseMs[0];
    if (tDb !== this.lastThreshDb) {
      this.lastThreshDb = tDb;
      this.threshLin = Math.pow(10, tDb / 20);
    }
    if (aMs !== this.lastAtkMs) {
      this.lastAtkMs = aMs;
      this.atkCoeff = Math.exp(-1 / Math.max(1, (aMs / 1000) * sampleRate));
    }
    if (rMs !== this.lastRelMs) {
      this.lastRelMs = rMs;
      this.relCoeff = Math.exp(-1 / Math.max(1, (rMs / 1000) * sampleRate));
    }

    const threshLin = this.threshLin;
    const atkCoeff = this.atkCoeff;
    const relCoeff = this.relCoeff;
    let env = this.env;
    let gain = this.gain;

    for (let i = 0; i < outL.length; i++) {
      const l = inL[i];
      const r = inR ? inR[i] : l;
      const absLvl = Math.max(Math.abs(l), Math.abs(r));
      if (absLvl > env) env = absLvl * 0.25 + env * 0.75;
      else env = env * 0.996;
      const target = env >= threshLin ? 1.0 : 0.04;
      const c = target > gain ? atkCoeff : relCoeff;
      gain = c * gain + (1 - c) * target;
      outL[i] = l * gain;
      if (outR !== outL) outR[i] = r * gain;
    }
    this.env = env;
    this.gain = gain;
    return true;
  }
}
registerProcessor('vibba-gate-processor', VibbaGateProcessor);

class VibbaLimiterProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'ceilingDb', defaultValue: -1.0, minValue: -24, maxValue: -0.1, automationRate: 'k-rate' },
      { name: 'gainDb', defaultValue: 0.0, minValue: -18, maxValue: 18, automationRate: 'k-rate' },
      { name: 'releaseMs', defaultValue: 75, minValue: 10, maxValue: 500, automationRate: 'k-rate' },
    ];
  }
  constructor() {
    super();
    this._active = true;
    this.port.onmessage = (e) => {
      if (e.data === 'stop') this._active = false;
    };
    this.cap = 512;
    this.mask = 511;
    this.lookahead = Math.max(48, Math.min(256, Math.round(0.004 * sampleRate)));
    this.atkCoeff = Math.exp(-4.5 / Math.max(1, this.lookahead));
    this.delayL = new Float32Array(this.cap);
    this.delayR = new Float32Array(this.cap);
    this.qVal = new Float32Array(this.cap);
    this.qIdx = new Int32Array(this.cap);
    this.qHead = 0;
    this.qTail = 0;
    this.wr = 0;
    this.sampleIdx = 0;
    this.envGain = 1.0;
    this.lastCeilingDb = NaN;
    this.lastGainDb = NaN;
    this.lastReleaseMs = NaN;
    this.ceilingLin = 0.89125;
    this.preGain = 1.0;
    this.relCoeff = 0.9997;
  }
  process(inputs, outputs, parameters) {
    if (!this._active) return false;
    const input = inputs[0];
    const output = outputs[0];
    if (!output || output.length === 0) return true;
    const outL = output[0];
    const outR = output[1] || outL;
    const inL = input && input[0];
    const inR = (input && input[1]) || inL;
    if (!inL) {
      outL.fill(0);
      if (outR !== outL) outR.fill(0);
      return true;
    }

    const ceilingDb = Math.max(-24, Math.min(-0.1, parameters.ceilingDb[0]));
    const gainDb = Math.max(-18, Math.min(18, parameters.gainDb[0]));
    const releaseMs = Math.max(10, Math.min(500, parameters.releaseMs[0]));
    if (ceilingDb !== this.lastCeilingDb) {
      this.lastCeilingDb = ceilingDb;
      this.ceilingLin = Math.pow(10, ceilingDb / 20);
    }
    if (gainDb !== this.lastGainDb) {
      this.lastGainDb = gainDb;
      this.preGain = Math.pow(10, gainDb / 20);
    }
    if (releaseMs !== this.lastReleaseMs) {
      this.lastReleaseMs = releaseMs;
      this.relCoeff = Math.exp(-1 / Math.max(1, (releaseMs / 1000) * sampleRate));
    }

    const ceilingLin = this.ceilingLin;
    const preGain = this.preGain;
    const atkCoeff = this.atkCoeff;
    const relCoeff = this.relCoeff;
    const mask = this.mask;
    const lookahead = this.lookahead;
    const delayL = this.delayL;
    const delayR = this.delayR;
    const qVal = this.qVal;
    const qIdx = this.qIdx;

    for (let i = 0; i < outL.length; i++) {
      const xL = inL[i] * preGain;
      const xR = (inR ? inR[i] : inL[i]) * preGain;
      delayL[this.wr] = xL;
      delayR[this.wr] = xR;

      const p = Math.max(Math.abs(xL), Math.abs(xR));
      const n = this.sampleIdx++;
      while (this.qTail > this.qHead && qVal[(this.qTail - 1) & mask] <= p) {
        this.qTail--;
      }
      qVal[this.qTail & mask] = p;
      qIdx[this.qTail & mask] = n;
      this.qTail++;
      const minIdx = n - lookahead;
      while (this.qHead < this.qTail && qIdx[this.qHead & mask] <= minIdx) {
        this.qHead++;
      }

      const winMax = this.qHead < this.qTail ? qVal[this.qHead & mask] : p;
      const desiredGain = winMax > ceilingLin ? ceilingLin / winMax : 1.0;
      if (desiredGain < this.envGain) {
        this.envGain = atkCoeff * this.envGain + (1 - atkCoeff) * desiredGain;
      } else {
        this.envGain = relCoeff * this.envGain + (1 - relCoeff) * desiredGain;
      }

      const rd = (this.wr - lookahead) & mask;
      const dL = delayL[rd];
      const dR = delayR[rd];
      const dMax = Math.max(Math.abs(dL), Math.abs(dR));
      const g = dMax * this.envGain > ceilingLin ? ceilingLin / dMax : this.envGain;
      outL[i] = dL * g;
      if (outR !== outL) outR[i] = dR * g;

      this.wr = (this.wr + 1) & mask;
    }
    return true;
  }
}
registerProcessor('vibba-limiter-processor', VibbaLimiterProcessor);

class VibbaMicGuardProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._active = true;
    this.port.onmessage = (e) => {
      if (e.data === 'stop') this._active = false;
    };
    this.wrapK = [0, 0];
    this.prevOut = [0, 0];
    this.quietCount = [0, 0];
    this.lastNoticeFrame = -999999;
  }
  process(inputs, outputs) {
    if (!this._active) return false;
    const input = inputs[0];
    const output = outputs[0];
    if (!output || output.length === 0) return true;
    const inChs = input ? input.length : 0;
    let wrappedAny = false;
    for (let c = 0; c < output.length; c++) {
      const out = output[c];
      const src = c < inChs ? input[c] : (inChs > 0 ? input[0] : null);
      if (!src) {
        out.fill(0);
        continue;
      }
      const chSlot = c < 2 ? c : 0;
      let k = this.wrapK[chSlot];
      let prev = this.prevOut[chSlot];
      let q = this.quietCount[chSlot];
      for (let i = 0; i < out.length; i++) {
        const raw = src[i];
        if (k !== 0) {
          if (Math.abs(raw) < 0.25) {
            q++;
            if (q >= 64) { k = 0; q = 0; }
          } else {
            q = 0;
          }
        }
        let curr = raw + k * 2.0;
        const dCurr = Math.abs(curr - prev);
        if (dCurr > 1.2) {
          let bestK = k;
          let bestD = dCurr;
          for (let candK = -1; candK <= 1; candK++) {
            if (candK === k) continue;
            if (k === 0 && Math.abs(prev) < 0.5) continue;
            const v = raw + candK * 2.0;
            const d = Math.abs(v - prev);
            if (d < bestD && d < 0.55) {
              bestD = d;
              bestK = candK;
            }
          }
          if (bestK !== k) {
            k = bestK;
            curr = raw + k * 2.0;
            wrappedAny = true;
          }
        }
        out[i] = curr;
        prev = curr;
      }
      this.wrapK[chSlot] = k;
      this.prevOut[chSlot] = prev;
      this.quietCount[chSlot] = q;
    }
    if (wrappedAny && currentFrame - this.lastNoticeFrame > sampleRate * 1.5) {
      this.lastNoticeFrame = currentFrame;
      this.port.postMessage('wrap');
    }
    return true;
  }
}
registerProcessor('vibba-mic-guard-processor', VibbaMicGuardProcessor);
`;

interface PersistentMasterGraph {
  preset: string;
  workletReady: boolean;
  input: AudioNode;
  masterGain: GainNode;
  playbackGate: GainNode;
  stereoDirect: GainNode;
  monoSumGain: GainNode;
  vocalBusInput: GainNode;
  vocalBusDispose: () => void;
  sharedVerbConv: ConvolverNode;
  dispose: () => void;
}

interface PersistentTrackGraph {
  sig: string;
  input: AudioNode;
  handle: LiveTrackHandle;
  dispose: () => void;
}

interface ScheduledClipEntry {
  clipId: string;
  src: AudioBufferSourceNode;
  clipGain: GainNode;
  endAudioTime: number;
}

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private processedBufferCache = new Map<string, AudioBuffer>();
  private masterAnalyser: AnalyserNode | null = null;
  private meterFloatBuf: Float32Array<ArrayBuffer> | null = null;
  private masterByteBuf: Uint8Array<ArrayBuffer> | null = null;
  private previewSource: AudioBufferSourceNode | null = null;
  private previewGain: GainNode | null = null;
  private previewFilePath: string | null = null;
  private activeRefSources: { src: AudioBufferSourceNode; gain: GainNode }[] = [];
  private workletLoaded = false;
  private loadedWorkletCtxs = new WeakSet<BaseAudioContext>();
  private playbackEpoch = 0;

  // Persistent session audio graph (reused across play, stop, seek, loop, and clip edits)
  private persistentMaster: PersistentMasterGraph | null = null;
  private persistentTracks = new Map<string, PersistentTrackGraph>();
  private masterMonoMode = false;

  // Audio-clock transport & lookahead clip/metronome/pumper scheduler
  private readonly LOOKAHEAD_SEC = 0.2;
  private readonly SCHEDULER_INTERVAL_MS = 25;
  private transportPlaying = false;
  private transportProject: StudioProjectData | null = null;
  private transportOptions: { punchInTrackId?: string; punchInStartSec?: number } = {};
  private segmentAnchorAudioTime = 0;
  private segmentStartTimelineSec = 0;
  private scheduledUntilAudioTime = 0;
  private scheduledTimelineCursor = 0;
  private passJustStarted = true;
  private currentPassId = 0;
  private lastScheduledMetroBeat = -1;
  private lastScheduledMetroPassId = -1;
  private loopTransitions: { audioTime: number; timelineSec: number }[] = [];
  private schedulerTimer: number | null = null;
  private scheduledClips = new Set<ScheduledClipEntry>();
  private liveClips = new Map<string, LiveClipHandle>();

  // Mic / Recording + live monitor handles
  private outputDeviceId = '';
  private inputGainDb = 0;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micGuardNode: AudioWorkletNode | null = null;
  private micMeterBus: GainNode | null = null;
  private lastWrapAt = 0;
  private inputAnalyser: AnalyserNode | null = null;
  private monitorCleanup: (() => void) | null = null;
  private liveMonitorHandle: LiveTrackHandle | null = null;
  private liveMonitorTrackId: string | null = null;
  private activeMicLabel = '';
  private micEpoch = 0;
  private gestureUnlockAttached = false;
  private workletNode: AudioWorkletNode | null = null;
  private fallbackProcessor: ScriptProcessorNode | null = null;
  private recordedChunks: Float32Array[] = [];
  private recordingSampleRate = 48000;

  private attachGestureUnlock() {
    if (this.gestureUnlockAttached || typeof window === 'undefined') return;
    this.gestureUnlockAttached = true;
    const unlock = () => {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.ctx || this.ctx.state === 'running') {
        window.removeEventListener('pointerdown', unlock, true);
        window.removeEventListener('keydown', unlock, true);
        this.gestureUnlockAttached = false;
      }
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
  }

  ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      // 'balanced' keeps CoreAudio hardware quantum stable (~512 frames / ~11ms) under long multi-track FX sessions
      this.ctx = new AudioContext({ latencyHint: 'balanced' });
      this.masterAnalyser = this.ctx.createAnalyser();
      this.masterAnalyser.fftSize = 256;
      this.masterAnalyser.connect(this.ctx.destination);
      this.masterByteBuf = new Uint8Array(new ArrayBuffer(this.masterAnalyser.frequencyBinCount));
      this.workletLoaded = false;
      this.clearSessionGraph();
      if (this.outputDeviceId && typeof (this.ctx as any).setSinkId === 'function') {
        (this.ctx as any).setSinkId(this.outputDeviceId).catch(() => {
          this.outputDeviceId = '';
        });
      }
    }
    if (this.ctx.state === 'suspended') {
      this.attachGestureUnlock();
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  async resumeContext(): Promise<AudioContext> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      this.attachGestureUnlock();
      try {
        await Promise.race([
          ctx.resume(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 350)),
        ]);
      } catch {
        // ignore if awaiting user gesture
      }
    }
    return ctx;
  }

  getOutputDeviceId(): string {
    return this.outputDeviceId;
  }

  getInputGainDb(): number {
    return this.inputGainDb;
  }

  setInputGainDb(gainDb: number) {
    this.inputGainDb = Math.max(-18, Math.min(6, Number(gainDb) || 0));
    if (this.micMeterBus && this.ctx) {
      this.micMeterBus.gain.setTargetAtTime(dbToGain(this.inputGainDb), this.ctx.currentTime, 0.015);
    }
  }

  async setOutputDevice(deviceId: string): Promise<boolean> {
    this.outputDeviceId = deviceId || '';
    const ctx = await this.resumeContext();
    if (typeof (ctx as any).setSinkId === 'function') {
      await (ctx as any).setSinkId(this.outputDeviceId);
      return true;
    }
    return false;
  }

  getContextInfo(): {
    sampleRate: number;
    baseLatencyMs: number;
    state: AudioContextState;
    micOpen: boolean;
    micLabel: string;
    micMuted: boolean;
    wrapDetected: boolean;
  } {
    const ctx = this.ctx;
    const track = this.micStream?.getAudioTracks()[0] || null;
    const state: AudioContextState = ctx ? ctx.state : 'suspended';
    const wrapDetected = this.lastWrapAt > 0 && Date.now() - this.lastWrapAt < 4500;
    if (!ctx) {
      return {
        sampleRate: 48000,
        baseLatencyMs: 0,
        state,
        micOpen: Boolean(track && track.readyState === 'live'),
        micLabel: this.activeMicLabel,
        micMuted: Boolean(track?.muted),
        wrapDetected,
      };
    }
    const lat = typeof ctx.baseLatency === 'number' ? Math.round(ctx.baseLatency * 1000) : 0;
    return {
      sampleRate: ctx.sampleRate,
      baseLatencyMs: lat,
      state,
      micOpen: Boolean(track && track.readyState === 'live'),
      micLabel: track?.label || this.activeMicLabel,
      micMuted: Boolean(track?.muted),
      wrapDetected,
    };
  }

  private async ensureRecorderWorklet(ctx: BaseAudioContext): Promise<boolean> {
    if (this.loadedWorkletCtxs.has(ctx)) return true;
    if (!ctx.audioWorklet) return false;
    try {
      const blob = new Blob([REC_WORKLET_CODE], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      await ctx.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      this.loadedWorkletCtxs.add(ctx);
      if (ctx === this.ctx) this.workletLoaded = true;
      return true;
    } catch {
      return false;
    }
  }

  private cacheRawBuffer(filePath: string, decoded: AudioBuffer) {
    if (this.bufferCache.has(filePath)) this.bufferCache.delete(filePath);
    this.bufferCache.set(filePath, decoded);
    const activePaths = this.transportProject
      ? new Set(this.transportProject.clips.map((c) => c.filePath))
      : null;
    while (this.bufferCache.size > 96) {
      let evicted = false;
      for (const key of this.bufferCache.keys()) {
        if (!activePaths || !activePaths.has(key)) {
          this.bufferCache.delete(key);
          evicted = true;
          break;
        }
      }
      if (!evicted) break;
    }
  }

  private getOrBuildClipBuffer(ctx: BaseAudioContext, baseBuffer: AudioBuffer, clip: StudioClipData): AudioBuffer {
    const rev = Boolean(clip.reversed);
    const st = clip.pitchSemitones && Math.abs(clip.pitchSemitones) >= 0.5 ? clip.pitchSemitones : 0;
    if (!rev && st === 0) return baseBuffer;

    const cacheKey = `${clip.filePath}|r=${rev ? 1 : 0}|p=${st}`;
    const existing = this.processedBufferCache.get(cacheKey);
    if (existing) {
      this.processedBufferCache.delete(cacheKey);
      this.processedBufferCache.set(cacheKey, existing);
      return existing;
    }

    let out = rev ? reverseAudioBuffer(ctx, baseBuffer) : baseBuffer;
    if (st !== 0) {
      out = pitchShiftAudioBuffer(ctx, out, st);
    }
    this.processedBufferCache.set(cacheKey, out);
    while (this.processedBufferCache.size > 32) {
      const oldest = this.processedBufferCache.keys().next().value;
      if (oldest === undefined) break;
      this.processedBufferCache.delete(oldest);
    }
    return out;
  }

  async loadAudioBuffer(filePath: string): Promise<AudioBuffer> {
    const cached = this.bufferCache.get(filePath);
    if (cached) {
      this.bufferCache.delete(filePath);
      this.bufferCache.set(filePath, cached);
      return cached;
    }

    const ctx = this.ensureContext();
    const bytes = await window.vibba.studioReadAudioFile(filePath);
    const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const decoded = await ctx.decodeAudioData(arrayBuffer);

    // Repair 24-bit/16-bit integer PCM wrap-arounds from external USB mics (e.g. Shure MV7) transparently on load
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      const chData = decoded.getChannelData(c);
      const wrapCount = unwrapIntegerOverflow(chData);
      if (wrapCount >= 2) {
        limitSamplesLookahead(chData, decoded.sampleRate, -0.8);
      }
    }

    this.cacheRawBuffer(filePath, decoded);
    return decoded;
  }

  async prewarmProject(project: StudioProjectData): Promise<void> {
    const ctx = this.ensureContext();
    const missingPaths: string[] = [];
    const seen = new Set<string>();
    for (const c of project.clips) {
      if (!seen.has(c.filePath)) {
        seen.add(c.filePath);
        if (!this.bufferCache.has(c.filePath)) {
          missingPaths.push(c.filePath);
        }
      }
    }
    if (missingPaths.length > 0) {
      await Promise.all(missingPaths.map((p) => this.loadAudioBuffer(p).catch(() => null)));
    }

    // Pre-build any reversed / pitch-shifted clip buffers so playback never blocks on them
    for (const c of project.clips) {
      if (c.muted) continue;
      if (c.reversed || (c.pitchSemitones && Math.abs(c.pitchSemitones) >= 0.5)) {
        const base = this.bufferCache.get(c.filePath);
        if (base) this.getOrBuildClipBuffer(ctx, base, c);
      }
    }

    for (const track of project.tracks) {
      if (track.fxBypass) continue;
      for (const mod of track.fxChain) {
        if (!mod.enabled) continue;
        if (mod.type === 'studio-reverb') {
          const sizePct = Math.max(1, Math.min(100, Number(mod.params.sizePct ?? 25)));
          const tonePct = Math.max(1, Math.min(100, Number(mod.params.tonePct ?? 30)));
          getCachedReverbImpulse(ctx, 0.25 + (sizePct / 100) * 2.8, 2.6, 1400 + (tonePct / 100) * 9500);
        } else if (mod.type === 'space-maker') {
          const size = Math.max(0.3, Math.min(5, Number(mod.params.size ?? 1.9)));
          const dampHz = Math.max(1000, Math.min(16000, Number(mod.params.dampeningHz ?? 7500)));
          getCachedReverbImpulse(ctx, 0.5 + size * 0.65, 2.2, dampHz);
        } else if (mod.type === 'reverse-wash') {
          const swell = Math.max(10, Math.min(100, Number(mod.params.swellPct ?? 70)));
          const damp = Math.max(1200, Math.min(12000, Number(mod.params.dampHz ?? 4200)));
          getCachedReverbImpulse(ctx, 0.8 + (swell / 100) * 2.1, 1.4, damp);
        }
      }
    }
    getCachedReverbImpulse(ctx, 1.8, 2.4, 5200);
  }

  clearBufferCache(filePath?: string) {
    if (filePath) {
      this.bufferCache.delete(filePath);
      for (const k of this.processedBufferCache.keys()) {
        if (k.startsWith(`${filePath}|`)) this.processedBufferCache.delete(k);
      }
    } else {
      this.bufferCache.clear();
      this.processedBufferCache.clear();
    }
  }

  clearSessionGraph() {
    this.stopScheduler();
    this.stopActiveClips(false);
    for (const entry of this.persistentTracks.values()) {
      try {
        entry.dispose();
      } catch {
        // ignore
      }
    }
    this.persistentTracks.clear();

    if (this.persistentMaster) {
      const m = this.persistentMaster;
      this.persistentMaster = null;
      try {
        m.sharedVerbConv.buffer = null;
        m.sharedVerbConv.disconnect();
      } catch {
        // ignore
      }
      try {
        m.vocalBusDispose();
      } catch {
        // ignore
      }
      try {
        m.dispose();
      } catch {
        // ignore
      }
    }
  }

  dispose() {
    this.stopPlayback(false);
    this.clearSessionGraph();
    this.closeMic();
    this.clearBufferCache();
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.masterAnalyser = null;
  }

  getCachedBuffer(filePath: string): AudioBuffer | null {
    return this.bufferCache.get(filePath) || null;
  }

  async analyzeClipAudio(clip: StudioClipData): Promise<{
    peakDb: number;
    rmsDb: number;
    recommendedGainDb: number;
    estimatedBpm: number | null;
    estimatedKey: string | null;
  }> {
    const buffer = await this.loadAudioBuffer(clip.filePath);
    const sr = buffer.sampleRate;
    const rate = Math.max(0.25, Math.min(4.0, clip.playbackRate || 1));
    const startSample = Math.max(0, Math.min(buffer.length - 1, Math.floor((clip.offsetSeconds || 0) * sr)));
    const endSample = Math.max(
      startSample + 1,
      Math.min(buffer.length, Math.floor(((clip.offsetSeconds || 0) + (clip.durationSeconds || buffer.duration) * rate) * sr))
    );

    const ch0 = buffer.getChannelData(0);
    const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;

    let maxPeak = 0;
    let sumSq = 0;
    let count = 0;
    for (let i = startSample; i < endSample; i++) {
      const s = 0.5 * (ch0[i] + ch1[i]);
      const a = Math.max(Math.abs(ch0[i]), Math.abs(ch1[i]));
      if (a > maxPeak) maxPeak = a;
      sumSq += s * s;
      count++;
    }

    const rms = Math.sqrt(sumSq / Math.max(1, count));
    const peakDb = maxPeak > 1e-6 ? 20 * Math.log10(maxPeak) : -72;
    const rmsDb = rms > 1e-6 ? 20 * Math.log10(rms) : -72;
    // Normalize target: -0.5 dB peak ceiling
    const recommendedGainDb = Number(Math.max(-24, Math.min(12, -0.5 - peakDb)).toFixed(1));

    // Estimate BPM via onset energy envelope autocorrelation on up to first 35s
    let estimatedBpm: number | null = null;
    const sliceDur = (endSample - startSample) / sr;
    if (sliceDur >= 4) {
      const frameSize = Math.floor(sr * 0.02); // 50 Hz envelope frames
      const maxAnalyzeSamples = Math.min(endSample - startSample, Math.floor(sr * 35));
      const nFrames = Math.floor(maxAnalyzeSamples / frameSize);
      const env = new Float32Array(nFrames);
      for (let f = 0; f < nFrames; f++) {
        let e = 0;
        const base = startSample + f * frameSize;
        for (let k = 0; k < frameSize; k++) {
          const v = ch0[base + k];
          e += v * v;
        }
        env[f] = Math.sqrt(e / frameSize);
      }
      // Onset flux (positive energy diff)
      const flux = new Float32Array(nFrames);
      for (let f = 1; f < nFrames; f++) {
        flux[f] = Math.max(0, env[f] - env[f - 1]);
      }
      let bestBpm = 0;
      let bestScore = 0;
      const frameRate = sr / frameSize;
      for (let bpm = 75; bpm <= 185; bpm++) {
        const lag = Math.round((60 / bpm) * frameRate);
        if (lag <= 2 || lag >= nFrames / 2) continue;
        let score = 0;
        for (let f = 0; f < nFrames - lag; f++) {
          score += flux[f] * flux[f + lag];
        }
        if (score > bestScore) {
          bestScore = score;
          bestBpm = bpm;
        }
      }
      if (bestBpm > 0 && bestScore > 0.0005) {
        estimatedBpm = bestBpm;
      }
    }

    // Estimate dominant pitch center across voiced frames
    let estimatedKey: string | null = null;
    const pitchHistogram = new Array(12).fill(0);
    const stepSamples = Math.floor(sr * 0.25);
    const winSamples = Math.min(4096, endSample - startSample);
    for (let p = startSample; p + winSamples < endSample; p += stepSamples) {
      const hz = detectPitchHz(ch0.subarray(p, p + winSamples), sr);
      if (hz) {
        const info = freqToNoteInfo(hz);
        const noteIdx = NOTE_NAMES.indexOf(info.note);
        if (noteIdx >= 0) pitchHistogram[noteIdx]++;
      }
    }
    const maxHits = Math.max(...pitchHistogram);
    if (maxHits >= 2) {
      const rootIdx = pitchHistogram.indexOf(maxHits);
      const thirdMinor = pitchHistogram[(rootIdx + 3) % 12];
      const thirdMajor = pitchHistogram[(rootIdx + 4) % 12];
      estimatedKey = `${NOTE_NAMES[rootIdx]} ${thirdMinor >= thirdMajor ? 'min' : 'maj'}`;
    }

    return {
      peakDb: Number(peakDb.toFixed(1)),
      rmsDb: Number(rmsDb.toFixed(1)),
      recommendedGainDb,
      estimatedBpm,
      estimatedKey,
    };
  }

  async renderClipProcessedWav(
    clip: StudioClipData,
    mode: 'export' | 'denoise'
  ): Promise<{ wavBytes: Uint8Array; durationSeconds: number; peaks: number[] }> {
    const srcBuf = await this.loadAudioBuffer(clip.filePath);
    const sr = srcBuf.sampleRate;

    if (mode === 'denoise') {
      // Denoise non-destructively across the full clip source slice cleanly
      const offline = new OfflineAudioContext(srcBuf.numberOfChannels, srcBuf.length, sr);
      const src = offline.createBufferSource();
      src.buffer = srcBuf;

      // Steep sub-bass rumble cut (85 Hz) + mains hum notches (60Hz / 120Hz)
      const hp1 = offline.createBiquadFilter();
      hp1.type = 'highpass';
      hp1.frequency.value = 85;
      hp1.Q.value = 0.71;

      const hp2 = offline.createBiquadFilter();
      hp2.type = 'highpass';
      hp2.frequency.value = 85;
      hp2.Q.value = 0.71;

      const notch60 = offline.createBiquadFilter();
      notch60.type = 'notch';
      notch60.frequency.value = 60;
      notch60.Q.value = 6;

      const notch120 = offline.createBiquadFilter();
      notch120.type = 'notch';
      notch120.frequency.value = 120;
      notch120.Q.value = 6;

      src.connect(hp1);
      hp1.connect(hp2);
      hp2.connect(notch60);
      notch60.connect(notch120);
      notch120.connect(offline.destination);
      src.start(0);

      const filtered = await offline.startRendering();
      // Soft adaptive downward noise-floor gate on quiet room-tone sections
      const outChannels: Float32Array[] = [];
      const winLen = Math.max(64, Math.floor(sr * 0.015)); // 15ms RMS detector
      const ch0 = filtered.getChannelData(0);
      const nFrames = Math.ceil(filtered.length / winLen);
      const rmsList: number[] = [];
      for (let f = 0; f < nFrames; f++) {
        const s0 = f * winLen;
        const s1 = Math.min(filtered.length, s0 + winLen);
        let sum = 0;
        for (let i = s0; i < s1; i++) sum += ch0[i] * ch0[i];
        rmsList.push(Math.sqrt(sum / Math.max(1, s1 - s0)));
      }
      const sorted = [...rmsList].sort((a, b) => a - b);
      const noiseFloor = sorted[Math.floor(sorted.length * 0.15)] || 0.002;
      const gateThresh = Math.min(0.035, Math.max(0.004, noiseFloor * 2.4));

      for (let c = 0; c < filtered.numberOfChannels; c++) {
        const srcData = filtered.getChannelData(c);
        const dst = new Float32Array(srcData.length);
        let envGain = 1;
        for (let f = 0; f < nFrames; f++) {
          const s0 = f * winLen;
          const s1 = Math.min(srcData.length, s0 + winLen);
          const targetGain = rmsList[f] < gateThresh ? Math.max(0.08, rmsList[f] / gateThresh) : 1.0;
          for (let i = s0; i < s1; i++) {
            envGain = envGain * 0.992 + targetGain * 0.008;
            dst[i] = srcData[i] * envGain;
          }
        }
        outChannels.push(dst);
      }

      const wavBytes = encodeWavFromChannels(outChannels, sr);
      const dummyBuf = offline.createBuffer(outChannels.length, outChannels[0].length, sr);
      outChannels.forEach((arr, idx) => dummyBuf.copyToChannel(new Float32Array(arr), idx));
      return {
        wavBytes,
        durationSeconds: srcBuf.duration,
        peaks: extractPeaks(dummyBuf, 1000),
      };
    }

    // Export trimmed/processed region WAV
    const outDur = Math.max(0.1, clip.durationSeconds);
    const offline = new OfflineAudioContext(2, Math.ceil(outDur * sr), sr);
    const buffer = clip.reversed ? reverseAudioBuffer(offline, srcBuf) : srcBuf;
    const src = offline.createBufferSource();
    src.buffer = buffer;

    const rate = Math.max(0.25, Math.min(4.0, clip.playbackRate || 1));
    const pitchFactor = Math.pow(2, (clip.pitchSemitones || 0) / 12);
    src.playbackRate.value = rate * pitchFactor;

    const gain = offline.createGain();
    scheduleClipGainEnvelope(gain, clip, 0, 0, outDur);

    src.connect(gain);
    gain.connect(offline.destination);
    src.start(0, Math.max(0, clip.offsetSeconds), outDur * src.playbackRate.value);
    const rendered = await offline.startRendering();
    return {
      wavBytes: encodeAudioBufferToWav(rendered),
      durationSeconds: rendered.duration,
      peaks: extractPeaks(rendered, 1000),
    };
  }

  stopPreview() {
    if (this.previewSource) {
      try {
        this.previewSource.onended = null;
        this.previewSource.stop();
        this.previewSource.disconnect();
      } catch {
        // ignore
      }
      this.previewSource = null;
    }
    if (this.previewGain) {
      try {
        this.previewGain.disconnect();
      } catch {
        // ignore
      }
      this.previewGain = null;
    }
    this.previewFilePath = null;
  }

  async togglePreviewFile(filePath: string): Promise<string | null> {
    if (this.previewFilePath === filePath && this.previewSource) {
      this.stopPreview();
      return null;
    }
    this.stopPreview();
    const ctx = this.ensureContext();
    const buffer = await this.loadAudioBuffer(filePath);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = 0.85;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.onended = () => {
      try {
        src.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
      if (this.previewSource === src) {
        this.previewSource = null;
        this.previewGain = null;
        this.previewFilePath = null;
      }
    };
    src.start(0, Math.min(12, Math.max(0, buffer.duration * 0.12)));
    this.previewSource = src;
    this.previewGain = gain;
    this.previewFilePath = filePath;
    return filePath;
  }

  private stopReferenceSources() {
    for (const ref of this.activeRefSources) {
      try {
        ref.src.onended = null;
        ref.src.stop();
        ref.src.disconnect();
        ref.gain.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeRefSources = [];
  }

  async playReferenceAB(filePath: string, atSeconds = 0, levelDb = -3): Promise<void> {
    this.stopPlayback(false);
    const ctx = this.ensureContext();
    const buffer = await this.loadAudioBuffer(filePath);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = dbToGain(levelDb);
    src.connect(gain);
    gain.connect(this.masterAnalyser || ctx.destination);
    const entry = { src, gain };
    src.onended = () => {
      try {
        src.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
      this.activeRefSources = this.activeRefSources.filter((r) => r !== entry);
    };
    const offset = atSeconds < buffer.duration ? Math.max(0, atSeconds) : 0;
    src.start(0, offset);
    this.activeRefSources.push(entry);
  }

  private stopScheduler() {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private stopActiveClips(fadeOut: boolean) {
    const ctx = this.ctx;
    const now = ctx ? ctx.currentTime : 0;
    const entries = Array.from(this.scheduledClips);
    this.scheduledClips.clear();
    this.liveClips.clear();

    for (const entry of entries) {
      try {
        if (fadeOut && ctx && entry.endAudioTime > now + 0.002) {
          const g = entry.clipGain.gain;
          g.cancelScheduledValues(now);
          g.setValueAtTime(Math.max(0.0001, g.value), now);
          g.linearRampToValueAtTime(0.0001, now + 0.006);
          entry.src.stop(now + 0.008);
        } else {
          entry.src.onended = null;
          entry.src.stop();
          entry.src.disconnect();
          entry.clipGain.disconnect();
        }
      } catch {
        try {
          entry.src.disconnect();
          entry.clipGain.disconnect();
        } catch {
          // ignore
        }
      }
    }
  }

  stopPlayback(fadeOut = true) {
    this.playbackEpoch++;
    this.stopPreview();
    this.stopReferenceSources();
    this.stopScheduler();

    if (this.transportPlaying) {
      this.segmentStartTimelineSec = this.getPlaybackPositionSec();
    }
    this.transportPlaying = false;
    this.loopTransitions = [];

    // Smoothly stop all active clip sources on the audio clock (no setTimeout races, no FX graph teardown)
    this.stopActiveClips(fadeOut);

    // Smoothly mute master output gate so reverb/delay tails cease cleanly without popping or tearing down persistent FX chains
    if (this.ctx && this.persistentMaster) {
      const t = this.ctx.currentTime;
      const gate = this.persistentMaster.playbackGate.gain;
      gate.cancelScheduledValues(t);
      if (fadeOut) {
        gate.setValueAtTime(Math.max(0.0001, gate.value), t);
        gate.linearRampToValueAtTime(0, t + 0.01);
      } else {
        gate.setValueAtTime(0, t);
      }
    }
  }

  private playClickAt(accent: boolean, audioTime: number) {
    const ctx = this.ensureContext();
    const t = Math.max(ctx.currentTime, audioTime);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, t);
    gain.gain.setValueAtTime(accent ? 0.28 : 0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(t);
    osc.stop(t + 0.06);
  }

  playClick(accent: boolean, whenOffsetSec = 0) {
    const ctx = this.ensureContext();
    this.playClickAt(accent, ctx.currentTime + whenOffsetSec);
  }

  private ensurePersistentMaster(
    ctx: AudioContext,
    project: StudioProjectData,
    workletReady: boolean
  ): PersistentMasterGraph {
    if (
      this.persistentMaster &&
      this.persistentMaster.preset === project.masteringPreset &&
      this.persistentMaster.workletReady === workletReady
    ) {
      const t = ctx.currentTime;
      this.persistentMaster.masterGain.gain.setTargetAtTime(dbToGain(project.masterVolumeDb), t, 0.015);
      this.persistentMaster.stereoDirect.gain.setTargetAtTime(this.masterMonoMode ? 0 : 1, t, 0.015);
      this.persistentMaster.monoSumGain.gain.setTargetAtTime(this.masterMonoMode ? 1 : 0, t, 0.015);
      return this.persistentMaster;
    }

    // Master preset or worklet state changed — dispose old master & dependent track chains cleanly
    this.clearSessionGraph();

    const master = buildMasterBus(
      ctx,
      project.masterVolumeDb,
      project.masteringPreset,
      this.masterAnalyser!,
      workletReady
    );
    const vocalBus = buildVocalGlueBus(ctx, master.input);
    const sharedVerbConv = ctx.createConvolver();
    sharedVerbConv.buffer = getCachedReverbImpulse(ctx, 1.8, 2.4, 5200);
    sharedVerbConv.connect(vocalBus.input);

    if (this.masterMonoMode) {
      master.stereoDirect.gain.value = 0;
      master.monoSumGain.gain.value = 1;
    }

    this.persistentMaster = {
      preset: project.masteringPreset,
      workletReady,
      input: master.input,
      masterGain: master.masterGain,
      playbackGate: master.playbackGate,
      stereoDirect: master.stereoDirect,
      monoSumGain: master.monoSumGain,
      vocalBusInput: vocalBus.input,
      vocalBusDispose: vocalBus.dispose,
      sharedVerbConv,
      dispose: master.dispose,
    };
    return this.persistentMaster;
  }

  private reconcilePersistentTracks(
    ctx: AudioContext,
    project: StudioProjectData,
    workletReady: boolean
  ) {
    const master = this.ensurePersistentMaster(ctx, project, workletReady);
    const anySolo = project.tracks.some((t) => t.solo);

    // Only keep FX chains allocated for tracks that currently have at least one unmuted clip
    const activeTrackIds = new Set<string>();
    for (const clip of project.clips) {
      if (!clip.muted) activeTrackIds.add(clip.trackId);
    }

    // Dispose removed or emptied tracks cleanly (stops worklets, clears convolvers, breaks delay cycles)
    for (const [trackId, entry] of this.persistentTracks.entries()) {
      if (!activeTrackIds.has(trackId)) {
        entry.dispose();
        this.persistentTracks.delete(trackId);
      }
    }

    for (const track of project.tracks) {
      if (!activeTrackIds.has(track.id)) continue;
      const audible = anySolo ? track.solo : !track.muted;
      const sig = computeTrackStructureSig(track, project.musicalKey);
      const existing = this.persistentTracks.get(track.id);

      if (existing && existing.sig === sig) {
        // Reuse existing persistent FX chain — zero nodes created!
        this.applyLiveMixToHandle(existing.handle, track, audible, project.musicalKey);
        for (const mod of track.fxChain) {
          if (!mod.enabled) continue;
          const updater = existing.handle.modules.get(mod.id);
          if (updater && mod.params) {
            for (const [k, v] of Object.entries(mod.params)) {
              if (typeof v === 'number') updater(k, v);
            }
          }
        }
        continue;
      }

      if (existing) {
        existing.dispose();
        this.persistentTracks.delete(track.id);
      }

      const trackDest = track.trackType === 'vocal' ? master.vocalBusInput : master.input;
      const chain = buildTrackChain(
        ctx,
        track,
        project.bpm,
        0,
        trackDest,
        audible,
        project.musicalKey,
        workletReady,
        master.sharedVerbConv
      );
      this.persistentTracks.set(track.id, {
        sig,
        input: chain.input,
        handle: chain.handle,
        dispose: chain.dispose,
      });
    }
  }

  private getLoopBounds(project: StudioProjectData, isRecordingPunch: boolean): {
    enabled: boolean;
    startSec: number;
    endSec: number;
  } {
    if (!project.loopEnabled || isRecordingPunch) {
      return { enabled: false, startSec: 0, endSec: Infinity };
    }
    const secPerBeat = 60 / Math.max(40, project.bpm || 140);
    const secPerBar = secPerBeat * (project.timeSigNum || 4);
    const startSec = Math.max(0, ((project.loopStartBar || 1) - 1) * secPerBar);
    const endSec = Math.max(startSec + secPerBar, ((project.loopEndBar || 9) - 1) * secPerBar);
    return { enabled: true, startSec, endSec };
  }

  private scheduleClipInPass(
    ctx: AudioContext,
    trackChain: PersistentTrackGraph,
    clip: StudioClipData,
    passStartTimeline: number,
    passStartAudio: number,
    passEndTimeline: number | undefined,
    isPunchTrack: boolean,
    punchInStartSec: number | undefined
  ) {
    const clipEnd = clip.startSeconds + clip.durationSeconds;
    if (clipEnd <= passStartTimeline) return;
    if (passEndTimeline !== undefined && clip.startSeconds >= passEndTimeline) return;
    if (isPunchTrack && punchInStartSec !== undefined && clip.startSeconds >= punchInStartSec) return;

    const baseBuffer = this.bufferCache.get(clip.filePath);
    if (!baseBuffer) return;

    const buffer = this.getOrBuildClipBuffer(ctx, baseBuffer, clip);
    const rate = Math.max(0.25, Math.min(4.0, clip.playbackRate || 1));

    const effectiveStartTimeline = Math.max(clip.startSeconds, passStartTimeline);
    let effectiveEndTimeline = clipEnd;
    if (passEndTimeline !== undefined) {
      effectiveEndTimeline = Math.min(effectiveEndTimeline, passEndTimeline);
    }
    if (isPunchTrack && punchInStartSec !== undefined) {
      effectiveEndTimeline = Math.min(effectiveEndTimeline, punchInStartSec);
    }

    const playDur = effectiveEndTimeline - effectiveStartTimeline;
    const skipSec = effectiveStartTimeline - clip.startSeconds;
    const sourceOffset = Math.max(0, clip.offsetSeconds + skipSec * rate);

    if (playDur <= 0.008 || sourceOffset >= buffer.duration) return;

    const startWhen = passStartAudio + (effectiveStartTimeline - passStartTimeline);
    const maxBufferPlayDur = (buffer.duration - sourceOffset) / rate;
    const clampedPlayDur = Math.min(playDur, maxBufferPlayDur);
    if (clampedPlayDur <= 0.008) return;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;

    const clipGain = ctx.createGain();
    scheduleClipGainEnvelope(clipGain, clip, startWhen, skipSec, clampedPlayDur);

    src.connect(clipGain);
    clipGain.connect(trackChain.input);

    const endAudioTime = startWhen + clampedPlayDur;
    const entry: ScheduledClipEntry = { clipId: clip.id, src, clipGain, endAudioTime };
    this.scheduledClips.add(entry);
    this.liveClips.set(clip.id, { clipGain, src, endAudioTime });

    src.onended = () => {
      try {
        src.disconnect();
        clipGain.disconnect();
      } catch {
        // ignore
      }
      this.scheduledClips.delete(entry);
      const curr = this.liveClips.get(clip.id);
      if (curr && curr.src === src) {
        this.liveClips.delete(clip.id);
      }
    };

    src.start(startWhen, sourceOffset, clampedPlayDur * rate);
  }

  private scheduleAhead() {
    if (!this.transportPlaying || !this.ctx || !this.transportProject) return;
    const ctx = this.ctx;
    const project = this.transportProject;
    const horizon = ctx.currentTime + this.LOOKAHEAD_SEC;

    // Keep loopTransitions trimmed as audio clock advances
    while (this.loopTransitions.length > 0 && ctx.currentTime >= this.loopTransitions[0].audioTime) {
      const tr = this.loopTransitions.shift()!;
      this.segmentAnchorAudioTime = tr.audioTime;
      this.segmentStartTimelineSec = tr.timelineSec;
    }

    const isRecordingPunch = Boolean(
      this.transportOptions.punchInTrackId && this.transportOptions.punchInStartSec !== undefined
    );
    const loop = this.getLoopBounds(project, isRecordingPunch);
    const secPerBeat = 60 / Math.max(40, project.bpm || 140);
    const timeSigNum = project.timeSigNum || 4;

    let guard = 0;
    while (this.scheduledUntilAudioTime < horizon && guard++ < 16) {
      if (loop.enabled && this.scheduledTimelineCursor >= loop.endSec - 0.0005) {
        this.scheduledTimelineCursor = loop.startSec;
        this.loopTransitions.push({
          audioTime: this.scheduledUntilAudioTime,
          timelineSec: loop.startSec,
        });
        this.passJustStarted = true;
        this.currentPassId++;
        continue;
      }

      let subDur = horizon - this.scheduledUntilAudioTime;
      let wrapsAtEnd = false;
      if (loop.enabled) {
        const distToLoopEnd = loop.endSec - this.scheduledTimelineCursor;
        if (distToLoopEnd <= subDur) {
          subDur = distToLoopEnd;
          wrapsAtEnd = true;
        }
      }
      if (subDur <= 0.0005) {
        if (wrapsAtEnd && loop.enabled) {
          this.scheduledTimelineCursor = loop.startSec;
          this.loopTransitions.push({
            audioTime: this.scheduledUntilAudioTime,
            timelineSec: loop.startSec,
          });
          this.passJustStarted = true;
          this.currentPassId++;
          continue;
        }
        break;
      }

      const winStartAudio = this.scheduledUntilAudioTime;
      const winStartTimeline = this.scheduledTimelineCursor;
      const winEndTimeline = winStartTimeline + subDur;
      const passEndTimeline = loop.enabled ? loop.endSec : undefined;

      if (this.passJustStarted) {
        for (const track of project.tracks) {
          const trackChain = this.persistentTracks.get(track.id);
          if (!trackChain) continue;
          scheduleTrackAutomationAndDucking(
            trackChain.handle,
            track,
            project,
            winStartTimeline,
            winStartAudio,
            true,
            passEndTimeline
          );
          for (const pc of trackChain.handle.pumperControllers) {
            pc.resetAt(winStartAudio);
          }

          const isPunchTrack =
            this.transportOptions.punchInTrackId === track.id &&
            this.transportOptions.punchInStartSec !== undefined;

          for (const clip of project.clips) {
            if (clip.trackId !== track.id || clip.muted) continue;
            // Schedule all clips already active at pass start OR starting within this lookahead window
            if (clip.startSeconds <= winEndTimeline && clip.startSeconds + clip.durationSeconds > winStartTimeline) {
              this.scheduleClipInPass(
                ctx,
                trackChain,
                clip,
                winStartTimeline,
                winStartAudio,
                passEndTimeline,
                isPunchTrack,
                this.transportOptions.punchInStartSec
              );
            }
          }
        }
        this.passJustStarted = false;
      } else {
        // Schedule clips whose start enters (winStartTimeline, winEndTimeline]
        for (const clip of project.clips) {
          if (clip.muted) continue;
          if (clip.startSeconds > winStartTimeline && clip.startSeconds <= winEndTimeline) {
            const trackChain = this.persistentTracks.get(clip.trackId);
            if (!trackChain) continue;
            const isPunchTrack =
              this.transportOptions.punchInTrackId === clip.trackId &&
              this.transportOptions.punchInStartSec !== undefined;
            this.scheduleClipInPass(
              ctx,
              trackChain,
              clip,
              winStartTimeline,
              winStartAudio,
              passEndTimeline,
              isPunchTrack,
              this.transportOptions.punchInStartSec
            );
          }
        }
      }

      // Schedule lookahead pumper envelopes on all persistent tracks (works for arbitrary duration & loops)
      for (const trackChain of this.persistentTracks.values()) {
        for (const pc of trackChain.handle.pumperControllers) {
          pc.scheduleWindow(winStartAudio, winStartTimeline, subDur, project.bpm);
        }
      }

      // Schedule sample-accurate metronome clicks directly on ctx.currentTime
      if (project.metronomeEnabled) {
        const firstBeat = Math.ceil(winStartTimeline / secPerBeat - 1e-6);
        const lastBeat = Math.floor((winEndTimeline - 1e-6) / secPerBeat);
        for (let b = Math.max(0, firstBeat); b <= lastBeat; b++) {
          if (this.lastScheduledMetroPassId === this.currentPassId && b <= this.lastScheduledMetroBeat) {
            continue;
          }
          const beatTimeline = b * secPerBeat;
          if (beatTimeline < winStartTimeline - 1e-5 || beatTimeline >= winEndTimeline) continue;
          const beatAudio = winStartAudio + (beatTimeline - winStartTimeline);
          this.playClickAt(b % timeSigNum === 0, beatAudio);
          this.lastScheduledMetroBeat = b;
          this.lastScheduledMetroPassId = this.currentPassId;
        }
      }

      this.scheduledUntilAudioTime += subDur;
      this.scheduledTimelineCursor += subDur;

      if (wrapsAtEnd && loop.enabled) {
        this.scheduledTimelineCursor = loop.startSec;
        this.loopTransitions.push({
          audioTime: this.scheduledUntilAudioTime,
          timelineSec: loop.startSec,
        });
        this.passJustStarted = true;
        this.currentPassId++;
      }
    }
  }

  getPlaybackPositionSec(): number {
    if (!this.transportPlaying || !this.ctx) {
      return this.segmentStartTimelineSec;
    }
    const now = this.ctx.currentTime;
    while (this.loopTransitions.length > 0 && now >= this.loopTransitions[0].audioTime) {
      const tr = this.loopTransitions.shift()!;
      this.segmentAnchorAudioTime = tr.audioTime;
      this.segmentStartTimelineSec = tr.timelineSec;
    }
    if (now <= this.segmentAnchorAudioTime) {
      return this.segmentStartTimelineSec;
    }
    return this.segmentStartTimelineSec + (now - this.segmentAnchorAudioTime);
  }

  isTransportPlaying(): boolean {
    return this.transportPlaying;
  }

  getDiagnostics(): {
    activeTrackChains: number;
    activeScheduledClips: number;
    cachedBuffers: number;
    masterBuilt: boolean;
    transportPlaying: boolean;
  } {
    return {
      activeTrackChains: this.persistentTracks.size,
      activeScheduledClips: this.scheduledClips.size,
      cachedBuffers: this.bufferCache.size,
      masterBuilt: Boolean(this.persistentMaster),
      transportPlaying: this.transportPlaying,
    };
  }

  async startPlayback(
    project: StudioProjectData,
    startAtSeconds: number,
    options: { punchInTrackId?: string; punchInStartSec?: number } = {}
  ) {
    const epoch = ++this.playbackEpoch;
    this.stopPreview();
    this.stopReferenceSources();
    this.stopScheduler();
    this.stopActiveClips(true);

    const ctx = await this.resumeContext();
    const [workletReady] = await Promise.all([
      this.ensureRecorderWorklet(ctx),
      this.prewarmProject(project),
    ]);
    if (epoch !== this.playbackEpoch) return;

    this.ensurePersistentMaster(ctx, project, workletReady);
    this.reconcilePersistentTracks(ctx, project, workletReady);

    const now = ctx.currentTime + 0.025;
    if (this.persistentMaster) {
      const gate = this.persistentMaster.playbackGate.gain;
      gate.cancelScheduledValues(ctx.currentTime);
      gate.setValueAtTime(Math.max(0.0001, gate.value), ctx.currentTime);
      gate.linearRampToValueAtTime(1, now);
    }

    const isRecordingPunch = Boolean(options.punchInTrackId && options.punchInStartSec !== undefined);
    const loop = this.getLoopBounds(project, isRecordingPunch);
    let startPos = Math.max(0, startAtSeconds);
    if (loop.enabled && startPos >= loop.endSec) {
      startPos = loop.startSec;
    }

    this.transportPlaying = true;
    this.transportProject = project;
    this.transportOptions = options;
    this.segmentAnchorAudioTime = now;
    this.segmentStartTimelineSec = startPos;
    this.scheduledUntilAudioTime = now;
    this.scheduledTimelineCursor = startPos;
    this.loopTransitions = [];
    this.passJustStarted = true;
    this.currentPassId++;
    this.lastScheduledMetroBeat = -1;
    this.lastScheduledMetroPassId = -1;

    this.scheduleAhead();
    this.schedulerTimer = window.setInterval(() => this.scheduleAhead(), this.SCHEDULER_INTERVAL_MS);
  }

  async seekTo(project: StudioProjectData, targetSec: number) {
    if (!this.transportPlaying) {
      this.segmentStartTimelineSec = Math.max(0, targetSec);
      return;
    }
    await this.startPlayback(project, targetSec, this.transportOptions);
  }

  async syncLiveProject(
    project: StudioProjectData,
    options: { rescheduleClips?: boolean } = { rescheduleClips: true }
  ) {
    this.transportProject = project;
    if (!this.transportPlaying) return;
    if (options.rescheduleClips === false) {
      if (this.ctx) {
        this.reconcilePersistentTracks(this.ctx, project, this.workletLoaded);
      }
      return;
    }
    const resumeAt = this.getPlaybackPositionSec();
    await this.startPlayback(project, resumeAt, this.transportOptions);
  }

  // ---- REAL-TIME LIVE PARAMETER UPDATES (NO PAUSE/PLAY NEEDED) ----

  setLiveMasterVolume(db: number) {
    if (!this.persistentMaster || !this.ctx) return;
    this.persistentMaster.masterGain.gain.setTargetAtTime(dbToGain(db), this.ctx.currentTime, 0.015);
  }

  setLiveMasterMono(mono: boolean) {
    this.masterMonoMode = mono;
    if (!this.ctx || !this.persistentMaster) return;
    const t = this.ctx.currentTime;
    this.persistentMaster.stereoDirect.gain.setTargetAtTime(mono ? 0 : 1, t, 0.015);
    this.persistentMaster.monoSumGain.gain.setTargetAtTime(mono ? 1 : 0, t, 0.015);
  }

  hasLiveTrackHandle(trackId: string): boolean {
    return (
      this.persistentTracks.has(trackId) ||
      (this.liveMonitorTrackId === trackId && Boolean(this.liveMonitorHandle))
    );
  }

  private applyLiveMixToHandle(
    handle: LiveTrackHandle,
    track: StudioTrackData,
    audible: boolean,
    musicalKey?: string
  ) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    handle.muteGain.gain.setTargetAtTime(audible ? 1 : 0, t, 0.015);
    handle.trackVol.gain.setTargetAtTime(dbToGain(track.volumeDb), t, 0.015);
    handle.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, track.pan / 100)), t, 0.015);

    const blend = track.fxBypass ? 0 : Math.max(0, Math.min(100, track.fxBlend)) / 100;
    handle.dryBypassGain.gain.setTargetAtTime(1 - blend, t, 0.015);
    handle.wetChainGain.gain.setTargetAtTime(blend, t, 0.015);

    if (handle.reverbSendWet) {
      handle.reverbSendWet.gain.setTargetAtTime(Math.min(1, track.reverbSend / 100) * 0.55, t, 0.015);
    }
    if (handle.doublerWet) {
      const cfg = resolveAutoTuneStyleConfig(track);
      const amt = Math.max(0, Math.min(100, cfg.amountPct)) / 100;
      handle.doublerWet.gain.setTargetAtTime(track.autopitchEnabled ? cfg.preset.doublerMult * amt : 0, t, 0.015);
    }
    if (handle.autoTuneControl) {
      const cfg = resolveAutoTuneStyleConfig(track);
      handle.autoTuneControl.enabledParam.setTargetAtTime(track.autopitchEnabled ? 1 : 0, t, 0.015);
      handle.autoTuneControl.retuneParam.setTargetAtTime(cfg.retuneMs, t, 0.015);
      handle.autoTuneControl.humanizeParam.setTargetAtTime(cfg.humanizePct, t, 0.015);
      handle.autoTuneControl.mixParam.setTargetAtTime(Math.max(0, Math.min(100, cfg.amountPct)) / 100, t, 0.015);
      if (musicalKey) {
        handle.autoTuneControl.scaleMaskParam.setValueAtTime(getKeyScaleMask(musicalKey), t);
      }
      const f1Shift = Math.pow(2, cfg.formantSt / 12);
      handle.autoTuneControl.formantF1.frequency.setTargetAtTime(Math.max(240, Math.min(1100, 560 * f1Shift)), t, 0.02);
      handle.autoTuneControl.formantF1.gain.setTargetAtTime(
        !track.autopitchEnabled || cfg.formantSt === 0 ? 0 : cfg.formantSt < 0 ? 2.6 : -1.5,
        t,
        0.02
      );
      handle.autoTuneControl.formantF2.frequency.setTargetAtTime(Math.max(950, Math.min(3400, 1650 * f1Shift)), t, 0.02);
      handle.autoTuneControl.formantF2.gain.setTargetAtTime(
        !track.autopitchEnabled || cfg.formantSt === 0 ? 0 : cfg.formantSt > 0 ? 3.2 : -1.8,
        t,
        0.02
      );
    }
  }

  updateLiveTrackMix(track: StudioTrackData, anySolo: boolean) {
    if (!this.ctx) return;
    const audible = anySolo ? track.solo : !track.muted;
    const persistent = this.persistentTracks.get(track.id);
    if (persistent) {
      this.applyLiveMixToHandle(persistent.handle, track, audible, this.transportProject?.musicalKey);
    }
    if (this.liveMonitorHandle && this.liveMonitorTrackId === track.id) {
      this.applyLiveMixToHandle(this.liveMonitorHandle, track, audible, this.transportProject?.musicalKey);
    }
  }

  updateLiveModuleParam(trackId: string, modId: string, paramKey: string, value: number) {
    const persistent = this.persistentTracks.get(trackId);
    if (persistent) {
      const updater = persistent.handle.modules.get(modId);
      if (updater) updater(paramKey, value);
    }
    if (this.liveMonitorHandle && this.liveMonitorTrackId === trackId) {
      const updater = this.liveMonitorHandle.modules.get(modId);
      if (updater) updater(paramKey, value);
    }
  }

  updateLiveClipParams(clipId: string, gainDb: number, playbackRate: number, _pitchSemitones: number) {
    if (!this.ctx) return;
    const handle = this.liveClips.get(clipId);
    if (!handle) return;
    const t = this.ctx.currentTime;
    handle.clipGain.gain.setTargetAtTime(dbToGain(gainDb), t, 0.015);
    const rate = Math.max(0.25, Math.min(4.0, playbackRate || 1));
    handle.src.playbackRate.setTargetAtTime(rate, t, 0.015);
  }

  getMasterLevel(): number {
    if (!this.masterAnalyser) return 0;
    if (!this.masterByteBuf || this.masterByteBuf.length !== this.masterAnalyser.frequencyBinCount) {
      this.masterByteBuf = new Uint8Array(new ArrayBuffer(this.masterAnalyser.frequencyBinCount));
    }
    this.masterAnalyser.getByteTimeDomainData(this.masterByteBuf);
    let max = 0;
    for (let i = 0; i < this.masterByteBuf.length; i++) {
      const v = Math.abs(this.masterByteBuf[i] - 128) / 128;
      if (v > max) max = v;
    }
    return max;
  }

  async rebuildMonitorChain(monitorTrack?: StudioTrackData | null, musicalKey = 'F# min') {
    if (this.monitorCleanup) {
      this.monitorCleanup();
      this.monitorCleanup = null;
    }
    this.liveMonitorHandle = null;
    this.liveMonitorTrackId = null;

    if (!this.ctx || !this.micSource || !monitorTrack || !monitorTrack.monitoring) return;
    await this.resumeContext();
    const workletReady = await this.ensureRecorderWorklet(this.ctx);
    if (!this.micSource || !this.ctx) return;

    const monGain = this.ctx.createGain();
    monGain.gain.value = 1;
    const safetyStage = createSafetyLimiterStage(this.ctx, workletReady, -1.0, 65);
    const chain = buildTrackChain(this.ctx, monitorTrack, 120, 0, monGain, true, musicalKey, workletReady);
    monGain.connect(safetyStage.input);
    safetyStage.output.connect(this.ctx.destination);
    (this.micMeterBus || this.micSource).connect(chain.input);
    this.liveMonitorHandle = chain.handle;
    this.liveMonitorTrackId = monitorTrack.id;
    this.monitorCleanup = () => {
      try {
        this.micMeterBus?.disconnect(chain.input);
      } catch {
        // ignore
      }
      try {
        this.micSource?.disconnect(chain.input);
      } catch {
        // ignore
      }
      try {
        monGain.disconnect();
        safetyStage.dispose();
      } catch {
        // ignore
      }
      chain.dispose();
      this.liveMonitorHandle = null;
      this.liveMonitorTrackId = null;
    };
  }

  private async requestMicStream(deviceId?: string): Promise<MediaStream> {
    const rawOpts: MediaTrackConstraints = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    };
    const attempts: MediaStreamConstraints[] = [];
    if (deviceId && deviceId !== 'default') {
      attempts.push({ audio: { ...rawOpts, deviceId: { exact: deviceId } } });
      attempts.push({ audio: { ...rawOpts, deviceId: { ideal: deviceId } } });
    } else if (deviceId === 'default') {
      attempts.push({ audio: { ...rawOpts, deviceId: { ideal: 'default' } } });
    }
    attempts.push({ audio: rawOpts });
    attempts.push({ audio: true });

    let lastErr: any = null;
    for (const constraints of attempts) {
      try {
        return await navigator.mediaDevices.getUserMedia(constraints);
      } catch (err: any) {
        lastErr = err;
        // Permission denials cannot be solved by relaxing constraints
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError' || err?.name === 'SecurityError') {
          throw err;
        }
      }
    }
    throw lastErr || new Error('Could not open microphone audio stream');
  }

  async openMic(deviceId?: string, monitorTrack?: StudioTrackData | null, musicalKey = 'F# min'): Promise<void> {
    const epoch = ++this.micEpoch;
    this.closeMic(false);
    const ctx = await this.resumeContext();
    await this.ensureRecorderWorklet(ctx);

    const stream = await this.requestMicStream(deviceId);
    if (epoch !== this.micEpoch) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    const audioTrack = stream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = true;
      this.activeMicLabel = audioTrack.label || 'System Microphone';
    }

    this.micStream = stream;
    this.micSource = ctx.createMediaStreamSource(this.micStream);
    this.lastWrapAt = 0;

    // Explicit mono-summed input bus so 2-channel USB interfaces (e.g. Shure MV7 Ch1/Ch2) always drive meter, monitor, and capture evenly
    this.micMeterBus = ctx.createGain();
    this.micMeterBus.channelCount = 1;
    this.micMeterBus.channelCountMode = 'explicit';
    this.micMeterBus.channelInterpretation = 'speakers';
    this.micMeterBus.gain.value = dbToGain(this.inputGainDb);

    // Real-time signed-PCM wrap recovery node between CoreAudio stream and bus (fixes Shure MV7 24-bit overflow crackle live)
    const workletReady = await this.ensureRecorderWorklet(ctx);
    if (workletReady) {
      try {
        const guard = new AudioWorkletNode(ctx, 'vibba-mic-guard-processor', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          channelCountMode: 'max',
        });
        guard.port.onmessage = (ev) => {
          if (ev.data === 'wrap') this.lastWrapAt = Date.now();
        };
        this.micSource.connect(guard);
        guard.connect(this.micMeterBus);
        this.micGuardNode = guard;
      } catch {
        this.micSource.connect(this.micMeterBus);
      }
    } else {
      this.micSource.connect(this.micMeterBus);
    }

    this.inputAnalyser = ctx.createAnalyser();
    this.inputAnalyser.fftSize = 2048;
    this.meterFloatBuf = new Float32Array(new ArrayBuffer(this.inputAnalyser.fftSize * 4));
    this.micMeterBus.connect(this.inputAnalyser);

    await this.rebuildMonitorChain(monitorTrack, musicalKey);
  }

  closeMic(bumpEpoch = true) {
    if (bumpEpoch) this.micEpoch++;
    if (this.monitorCleanup) {
      this.monitorCleanup();
      this.monitorCleanup = null;
    }
    if (this.workletNode) {
      try {
        this.workletNode.port.onmessage = null;
        this.workletNode.port.postMessage('stop');
        this.workletNode.disconnect();
      } catch {
        // ignore
      }
      this.workletNode = null;
    }
    if (this.fallbackProcessor) {
      try {
        this.fallbackProcessor.disconnect();
      } catch {
        // ignore
      }
      this.fallbackProcessor = null;
    }
    if (this.micGuardNode) {
      try {
        this.micGuardNode.port.onmessage = null;
        this.micGuardNode.port.postMessage('stop');
        this.micGuardNode.disconnect();
      } catch {
        // ignore
      }
      this.micGuardNode = null;
    }
    if (this.micMeterBus) {
      try {
        this.micMeterBus.disconnect();
      } catch {
        // ignore
      }
      this.micMeterBus = null;
    }
    if (this.micSource) {
      try {
        this.micSource.disconnect();
      } catch {
        // ignore
      }
      this.micSource = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    this.activeMicLabel = '';
    this.inputAnalyser = null;
  }

  getInputMeterAndPitch(includePitch = true): { level: number; peakDb: number; freqHz: number | null } {
    if (!this.inputAnalyser || !this.ctx) return { level: 0, peakDb: -72, freqHz: null };
    if (!this.meterFloatBuf || this.meterFloatBuf.length !== this.inputAnalyser.fftSize) {
      this.meterFloatBuf = new Float32Array(new ArrayBuffer(this.inputAnalyser.fftSize * 4));
    }
    const buf = this.meterFloatBuf;
    this.inputAnalyser.getFloatTimeDomainData(buf);
    let max = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = Math.abs(buf[i]);
      if (v > max) max = v;
    }
    const peakDb = max > 1e-4 ? Number((20 * Math.log10(max)).toFixed(1)) : -72;
    const freqHz = includePitch && max > 0.015 ? detectPitchHz(buf, this.ctx.sampleRate) : null;
    return { level: max, peakDb, freqHz };
  }

  async startRecordingCapture(onLiveChunkPeak?: (peak: number) => void) {
    if (!this.micSource || !this.ctx) {
      throw new Error('Microphone stream is not open');
    }
    await this.resumeContext();
    this.recordedChunks = [];
    this.recordingSampleRate = this.ctx.sampleRate;

    const hasWorklet = await this.ensureRecorderWorklet(this.ctx);
    let accPeak = 0;
    let sampleCount = 0;
    const peakReportInterval = Math.floor(this.ctx.sampleRate / 24);
    const captureSource = this.micMeterBus || this.micSource;

    if (hasWorklet) {
      const node = new AudioWorkletNode(this.ctx, 'vibba-rec-processor', {
        numberOfInputs: 1,
        numberOfOutputs: 0,
      });
      node.port.onmessage = (ev) => {
        const chunk = ev.data as Float32Array;
        this.recordedChunks.push(chunk);
        if (onLiveChunkPeak) {
          for (let i = 0; i < chunk.length; i++) {
            const v = Math.abs(chunk[i]);
            if (v > accPeak) accPeak = v;
          }
          sampleCount += chunk.length;
          if (sampleCount >= peakReportInterval) {
            onLiveChunkPeak(accPeak);
            accPeak = 0;
            sampleCount = 0;
          }
        }
      };
      captureSource.connect(node);
      this.workletNode = node;
      return;
    }

    const proc = this.ctx.createScriptProcessor(4096, 1, 1);
    const silentOut = this.ctx.createGain();
    silentOut.gain.value = 0;

    proc.onaudioprocess = (ev) => {
      const input = ev.inputBuffer.getChannelData(0);
      const copy = new Float32Array(input.length);
      copy.set(input);
      this.recordedChunks.push(copy);

      if (onLiveChunkPeak) {
        let max = 0;
        for (let i = 0; i < input.length; i++) {
          const v = Math.abs(input[i]);
          if (v > max) max = v;
        }
        onLiveChunkPeak(max);
      }
    };

    (this.micMeterBus || this.micSource).connect(proc);
    proc.connect(silentOut);
    silentOut.connect(this.ctx.destination);
    this.fallbackProcessor = proc;
  }

  stopRecordingCapture(latencyMs = 0): { wavBytes: Uint8Array; durationSeconds: number; peaks: number[] } {
    if (this.workletNode) {
      try {
        this.workletNode.port.onmessage = null;
        this.workletNode.port.postMessage('stop');
        this.workletNode.disconnect();
      } catch {
        // ignore
      }
      this.workletNode = null;
    }
    if (this.fallbackProcessor) {
      try {
        this.fallbackProcessor.disconnect();
      } catch {
        // ignore
      }
      this.fallbackProcessor = null;
    }

    const totalLen = this.recordedChunks.reduce((sum, arr) => sum + arr.length, 0);
    const rawMerged = new Float32Array(totalLen);
    let offset = 0;
    for (const chunk of this.recordedChunks) {
      rawMerged.set(chunk, offset);
      offset += chunk.length;
    }
    this.recordedChunks = [];

    // Hardware latency compensation trim
    const trimSamples = Math.min(
      Math.max(0, Math.floor((Math.max(0, latencyMs) / 1000) * this.recordingSampleRate)),
      Math.max(0, rawMerged.length - Math.floor(this.recordingSampleRate * 0.2))
    );
    const merged = trimSamples > 0 ? rawMerged.subarray(trimSamples) : rawMerged;

    const fadeSamples = Math.min(Math.floor(this.recordingSampleRate * 0.01), Math.floor(merged.length / 4));
    for (let i = 0; i < fadeSamples; i++) {
      const ramp = i / Math.max(1, fadeSamples);
      merged[i] *= ramp;
      merged[merged.length - 1 - i] *= ramp;
    }

    // Belt-and-suspenders integer-wrap recovery + transparent 4ms lookahead brickwall limit (-0.8 dBFS)
    const repairedWraps = unwrapIntegerOverflow(merged);
    if (repairedWraps > 0) this.lastWrapAt = Date.now();
    limitSamplesLookahead(merged, this.recordingSampleRate, -0.8);

    const durationSeconds = merged.length / this.recordingSampleRate;
    const wavBytes = encodeWavFromChannels([merged, merged], this.recordingSampleRate, 24);

    const numPeaks = Math.min(1000, Math.max(80, Math.floor(durationSeconds * 45)));
    const block = Math.max(1, Math.floor(merged.length / numPeaks));
    const peaks: number[] = [];
    for (let i = 0; i < numPeaks; i++) {
      const start = i * block;
      const end = Math.min(merged.length, start + block);
      let max = 0;
      for (let j = start; j < end; j++) {
        const v = Math.abs(merged[j]);
        if (v > max) max = v;
      }
      peaks.push(Number(max.toFixed(3)));
    }

    return { wavBytes, durationSeconds, peaks };
  }

  async renderOfflineMixdownWithMetrics(
    project: StudioProjectData,
    options: {
      sampleRate?: 44100 | 48000;
      bitDepth?: 16 | 24;
      targetLufs?: number | null;
      ceilingDbtp?: number;
      onlyTrackIds?: Set<string>;
    } = {}
  ): Promise<{ wavBytes: Uint8Array; metrics: LoudnessMetrics }> {
    const sampleRate = options.sampleRate || (project.sampleRate === 44100 ? 44100 : 48000);
    const bitDepth = options.bitDepth || (project.bitDepth === 16 ? 16 : 24);
    const anySolo = project.tracks.some((t) => t.solo);
    const audibleTracks = project.tracks.filter((t) => {
      if (options.onlyTrackIds) return options.onlyTrackIds.has(t.id) && !t.muted;
      return anySolo ? t.solo : !t.muted;
    });
    const audibleTrackIds = new Set(audibleTracks.map((t) => t.id));

    const activeClips = project.clips.filter((c) => !c.muted && audibleTrackIds.has(c.trackId));
    if (activeClips.length === 0) {
      throw new Error('No audible clips to bounce in this selection.');
    }

    const totalDuration = Math.max(
      1,
      activeClips.reduce((max, c) => Math.max(max, c.startSeconds + c.durationSeconds), 0) + 1.2
    );

    const offlineCtx = new OfflineAudioContext(2, Math.ceil(totalDuration * sampleRate), sampleRate);
    const offlineWorkletReady = await this.ensureRecorderWorklet(offlineCtx);
    const master = buildMasterBus(
      offlineCtx,
      project.masterVolumeDb,
      project.masteringPreset,
      offlineCtx.destination,
      offlineWorkletReady
    );
    const vocalBus = buildVocalGlueBus(offlineCtx, master.input);
    const offlineSharedVerb = offlineCtx.createConvolver();
    offlineSharedVerb.buffer = getCachedReverbImpulse(offlineCtx, 1.8, 2.4, 5200);
    offlineSharedVerb.connect(vocalBus.input);

    const uniquePaths = Array.from(new Set(activeClips.map((c) => c.filePath)));
    const rawMap = new Map<string, AudioBuffer>();
    for (const p of uniquePaths) {
      const bytes = await window.vibba.studioReadAudioFile(p);
      const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      rawMap.set(p, await offlineCtx.decodeAudioData(ab));
    }

    const offlineDisposables: (() => void)[] = [];
    for (const track of audibleTracks) {
      const trackClips = activeClips.filter((c) => c.trackId === track.id);
      if (trackClips.length === 0) continue;

      const trackDest = track.trackType === 'vocal' ? vocalBus.input : master.input;
      const chain = buildTrackChain(
        offlineCtx,
        track,
        project.bpm,
        totalDuration,
        trackDest,
        true,
        project.musicalKey,
        offlineWorkletReady,
        offlineSharedVerb
      );
      offlineDisposables.push(chain.dispose);

      scheduleTrackAutomationAndDucking(chain.handle, track, project, 0, 0, !options.onlyTrackIds);

      for (const clip of trackClips) {
        const base = rawMap.get(clip.filePath);
        if (!base) continue;

        let buffer = clip.reversed ? reverseAudioBuffer(offlineCtx, base) : base;
        if (clip.pitchSemitones && Math.abs(clip.pitchSemitones) >= 0.5) {
          buffer = pitchShiftAudioBuffer(offlineCtx, buffer, clip.pitchSemitones);
        }
        const src = offlineCtx.createBufferSource();
        src.buffer = buffer;

        const rate = Math.max(0.25, Math.min(4.0, clip.playbackRate || 1));
        src.playbackRate.value = rate;

        const clipGain = offlineCtx.createGain();
        const startWhen = Math.max(0, clip.startSeconds);
        const offset = Math.max(0, clip.offsetSeconds);
        const maxDur = Math.max(0, (buffer.duration - offset) / rate);
        const playDur = Math.min(clip.durationSeconds, maxDur);
        if (playDur <= 0.008) continue;

        scheduleClipGainEnvelope(clipGain, clip, startWhen, 0, playDur);

        src.connect(clipGain);
        clipGain.connect(chain.input);
        src.start(startWhen, offset, playDur * rate);
      }
    }

    const rendered = await offlineCtx.startRendering();
    for (const d of offlineDisposables) {
      try {
        d();
      } catch {
        // ignore
      }
    }
    try {
      offlineSharedVerb.buffer = null;
      offlineSharedVerb.disconnect();
      vocalBus.dispose();
      master.dispose();
    } catch {
      // ignore
    }

    const rawChannels: Float32Array[] = [];
    for (let c = 0; c < rendered.numberOfChannels; c++) {
      rawChannels.push(rendered.getChannelData(c));
    }

    const processed = applyLoudnessAndTruePeakLimiter(
      rawChannels,
      sampleRate,
      options.targetLufs !== undefined ? options.targetLufs : null,
      options.ceilingDbtp ?? -1.0
    );

    return {
      wavBytes: encodeWavFromChannels(processed.channels, sampleRate, bitDepth, bitDepth === 16),
      metrics: processed.metrics,
    };
  }

  async renderOfflineMixdown(project: StudioProjectData): Promise<Uint8Array> {
    const targetLufs =
      project.loudnessTarget === 'streaming-14'
        ? -14
        : project.loudnessTarget === 'club-9'
        ? -9
        : null;
    const { wavBytes } = await this.renderOfflineMixdownWithMetrics(project, {
      sampleRate: project.sampleRate === 44100 ? 44100 : 48000,
      bitDepth: project.bitDepth === 16 ? 16 : 24,
      targetLufs,
      ceilingDbtp: -1.0,
    });
    return wavBytes;
  }
}
