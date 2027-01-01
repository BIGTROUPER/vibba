export type StudioKeybindCategory = 'Transport' | 'Editing' | 'Tracks' | 'Panels & View';

export type StudioActionId =
  | 'transport.playStop'
  | 'transport.record'
  | 'transport.returnToStart'
  | 'transport.toggleLoop'
  | 'transport.loopSelection'
  | 'transport.toggleMetronome'
  | 'transport.tapTempo'
  | 'edit.splitClip'
  | 'edit.toggleSnap'
  | 'edit.gridWider'
  | 'edit.gridNarrower'
  | 'edit.duplicateClip'
  | 'edit.deleteClip'
  | 'edit.copyClip'
  | 'edit.cutClip'
  | 'edit.pasteClip'
  | 'edit.selectAllClips'
  | 'edit.undo'
  | 'edit.redo'
  | 'track.arm'
  | 'track.mute'
  | 'track.solo'
  | 'track.monitor'
  | 'track.duplicate'
  | 'track.delete'
  | 'track.add'
  | 'panel.lyrics'
  | 'panel.packs'
  | 'panel.fx'
  | 'panel.clipEditor'
  | 'panel.micTuner'
  | 'view.toggleFollowPlayhead'
  | 'view.zoomIn'
  | 'view.zoomOut'
  | 'view.zoomReset';

export interface StudioKeyCombo {
  code: string;
  mod?: boolean; // Cmd on macOS, Ctrl on other OSes
  shift?: boolean;
  alt?: boolean;
}

export interface StudioKeybindDefinition {
  id: StudioActionId;
  category: StudioKeybindCategory;
  label: string;
  description: string;
  defaultCombo: StudioKeyCombo | null;
}

export type StudioKeybindMap = Record<StudioActionId, StudioKeyCombo | null>;

const STORAGE_KEY = 'vibba_studio_keybinds_v1';

export const STUDIO_KEYBIND_DEFINITIONS: StudioKeybindDefinition[] = [
  // Transport
  {
    id: 'transport.record',
    category: 'Transport',
    label: 'Start / Stop Recording',
    description: 'Arm a track and press this key anytime to punch in or stop recording',
    defaultCombo: { code: 'KeyR' },
  },
  {
    id: 'transport.playStop',
    category: 'Transport',
    label: 'Play / Stop',
    description: 'Toggle playback from the current playhead position',
    defaultCombo: { code: 'Space' },
  },
  {
    id: 'transport.returnToStart',
    category: 'Transport',
    label: 'Return to Start',
    description: 'Stop transport and jump the playhead back to 00:00.0 (Bar 1)',
    defaultCombo: { code: 'Home' },
  },
  {
    id: 'transport.toggleLoop',
    category: 'Transport',
    label: 'Toggle Loop Region',
    description: 'Turn timeline cycle loop on or off (or fit loop to selected clip)',
    defaultCombo: { code: 'KeyC' },
  },
  {
    id: 'transport.loopSelection',
    category: 'Transport',
    label: 'Loop Selected Clip',
    description: 'Fit the loop region to the active clip or toggle loop',
    defaultCombo: { code: 'KeyL' },
  },
  {
    id: 'transport.toggleMetronome',
    category: 'Transport',
    label: 'Toggle Metronome',
    description: 'Turn studio click track on or off',
    defaultCombo: { code: 'KeyM' },
  },
  {
    id: 'transport.tapTempo',
    category: 'Transport',
    label: 'Tap Tempo BPM',
    description: 'Repeatedly tap this key to set the session BPM live',
    defaultCombo: null,
  },

  // Editing
  {
    id: 'edit.splitClip',
    category: 'Editing',
    label: 'Split Clip at Playhead',
    description: 'Slice selected clip(s) cleanly at the playhead position',
    defaultCombo: { code: 'KeyS' },
  },
  {
    id: 'edit.toggleSnap',
    category: 'Editing',
    label: 'Toggle Grid Snap',
    description: 'Snap clip drags, trims, drops, and splits to the active timeline grid',
    defaultCombo: { code: 'KeyG' },
  },
  {
    id: 'edit.gridWider',
    category: 'Editing',
    label: 'Wider Grid Division',
    description: 'Step to a wider timeline grid size (e.g. 1/16 → 1/8 → 1/4)',
    defaultCombo: { code: 'BracketLeft' },
  },
  {
    id: 'edit.gridNarrower',
    category: 'Editing',
    label: 'Narrower Grid Division',
    description: 'Step to a finer timeline grid size (e.g. 1/4 → 1/8 → 1/16)',
    defaultCombo: { code: 'BracketRight' },
  },
  {
    id: 'edit.duplicateClip',
    category: 'Editing',
    label: 'Duplicate Selected Clip(s)',
    description: 'Place a copy immediately after the selected clip(s)',
    defaultCombo: { code: 'KeyD', mod: true },
  },
  {
    id: 'edit.deleteClip',
    category: 'Editing',
    label: 'Delete Selected Clip(s)',
    description: 'Remove currently selected clip(s) from the timeline',
    defaultCombo: { code: 'Backspace' },
  },
  {
    id: 'edit.copyClip',
    category: 'Editing',
    label: 'Copy Selected Clip(s)',
    description: 'Copy selected clip(s) to Studio clipboard',
    defaultCombo: { code: 'KeyC', mod: true },
  },
  {
    id: 'edit.cutClip',
    category: 'Editing',
    label: 'Cut Selected Clip(s)',
    description: 'Cut selected clip(s) to Studio clipboard',
    defaultCombo: { code: 'KeyX', mod: true },
  },
  {
    id: 'edit.pasteClip',
    category: 'Editing',
    label: 'Paste Clip(s) at Playhead',
    description: 'Paste copied clip(s) onto the active track at playhead',
    defaultCombo: { code: 'KeyV', mod: true },
  },
  {
    id: 'edit.selectAllClips',
    category: 'Editing',
    label: 'Select All Clips',
    description: 'Highlight every clip in the current Studio session',
    defaultCombo: { code: 'KeyA', mod: true },
  },
  {
    id: 'edit.undo',
    category: 'Editing',
    label: 'Undo',
    description: 'Step backward through deep session edit history',
    defaultCombo: { code: 'KeyZ', mod: true },
  },
  {
    id: 'edit.redo',
    category: 'Editing',
    label: 'Redo',
    description: 'Step forward after an Undo',
    defaultCombo: { code: 'KeyZ', mod: true, shift: true },
  },

  // Tracks
  {
    id: 'track.arm',
    category: 'Tracks',
    label: 'Record-Arm Active Track',
    description: 'Arm or disarm the currently selected track for recording',
    defaultCombo: { code: 'KeyR', shift: true },
  },
  {
    id: 'track.mute',
    category: 'Tracks',
    label: 'Mute Active Track',
    description: 'Toggle mute on the active track',
    defaultCombo: { code: 'KeyM', shift: true },
  },
  {
    id: 'track.solo',
    category: 'Tracks',
    label: 'Solo Active Track',
    description: 'Toggle solo on the active track',
    defaultCombo: { code: 'KeyS', shift: true },
  },
  {
    id: 'track.monitor',
    category: 'Tracks',
    label: 'Toggle Live Mic Monitor (MON)',
    description: 'Toggle real-time input monitoring with FX on active track',
    defaultCombo: { code: 'KeyI', shift: true },
  },
  {
    id: 'track.duplicate',
    category: 'Tracks',
    label: 'Duplicate Active Track',
    description: 'Duplicate active track & FX directly below it',
    defaultCombo: { code: 'KeyD', shift: true },
  },
  {
    id: 'track.delete',
    category: 'Tracks',
    label: 'Delete Active Track',
    description: 'Delete the currently selected track',
    defaultCombo: { code: 'Backspace', shift: true },
  },
  {
    id: 'track.add',
    category: 'Tracks',
    label: 'Add New Track',
    description: 'Insert a new blank vocal/audio track',
    defaultCombo: { code: 'KeyN', shift: true },
  },

  // Panels & View
  {
    id: 'panel.lyrics',
    category: 'Panels & View',
    label: 'Toggle Lyrics Drawer',
    description: 'Show or hide the right-side teleprompter & lyrics drawer',
    defaultCombo: { code: 'KeyL', shift: true },
  },
  {
    id: 'panel.packs',
    category: 'Panels & View',
    label: 'Toggle Beat Packs Sidebar',
    description: 'Show or hide the left Beat Packs drawer',
    defaultCombo: null,
  },
  {
    id: 'panel.fx',
    category: 'Panels & View',
    label: 'Show FX Rack Tab',
    description: 'Focus the FX Rack bottom dock for the active track',
    defaultCombo: null,
  },
  {
    id: 'panel.clipEditor',
    category: 'Panels & View',
    label: 'Show Pitch & Clip Editor',
    description: 'Focus the Pitch & Clip Editor bottom dock',
    defaultCombo: null,
  },
  {
    id: 'panel.micTuner',
    category: 'Panels & View',
    label: 'Show Audio, Mic & Pitch',
    description: 'Focus Audio I/O & AutoPitch Tuner bottom dock',
    defaultCombo: null,
  },
  {
    id: 'view.toggleFollowPlayhead',
    category: 'Panels & View',
    label: 'Toggle Auto-Follow Playhead',
    description: 'Automatically move the timeline horizontally as playback or recording progresses',
    defaultCombo: { code: 'KeyF' },
  },
  {
    id: 'view.zoomIn',
    category: 'Panels & View',
    label: 'Zoom In Timeline',
    description: 'Expand timeline horizontal zoom',
    defaultCombo: { code: 'Equal', mod: true },
  },
  {
    id: 'view.zoomOut',
    category: 'Panels & View',
    label: 'Zoom Out Timeline',
    description: 'Shrink timeline horizontal zoom',
    defaultCombo: { code: 'Minus', mod: true },
  },
  {
    id: 'view.zoomReset',
    category: 'Panels & View',
    label: 'Reset Timeline Zoom (100%)',
    description: 'Reset timeline horizontal zoom to default scale',
    defaultCombo: { code: 'Digit0', mod: true },
  },
];

export function getDefaultKeybindMap(): StudioKeybindMap {
  const map = {} as StudioKeybindMap;
  for (const def of STUDIO_KEYBIND_DEFINITIONS) {
    map[def.id] = def.defaultCombo ? { ...def.defaultCombo } : null;
  }
  return map;
}

export function loadKeybindMap(): StudioKeybindMap {
  const base = getDefaultKeybindMap();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return base;
    for (const def of STUDIO_KEYBIND_DEFINITIONS) {
      if (!Object.prototype.hasOwnProperty.call(parsed, def.id)) continue;
      const val = parsed[def.id];
      if (val === null) {
        base[def.id] = null;
      } else if (
        val &&
        typeof val === 'object' &&
        typeof (val as StudioKeyCombo).code === 'string' &&
        (val as StudioKeyCombo).code.length > 0
      ) {
        const c = val as StudioKeyCombo;
        base[def.id] = {
          code: c.code,
          ...(c.mod ? { mod: true } : {}),
          ...(c.shift ? { shift: true } : {}),
          ...(c.alt ? { alt: true } : {}),
        };
      }
    }
  } catch {
    // ignore corrupt storage
  }
  return base;
}

export function saveKeybindMap(map: StudioKeybindMap): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota failures
  }
}

const MODIFIER_CODES = new Set([
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'CapsLock',
  'Fn',
  'FnLock',
]);

export function isModifierOnlyCode(code: string): boolean {
  return MODIFIER_CODES.has(code);
}

export function normalizeEventCode(code: string): string {
  if (code === 'NumpadEnter') return 'Enter';
  return code;
}

export function comboFromKeyboardEvent(e: KeyboardEvent): StudioKeyCombo | null {
  const code = normalizeEventCode(e.code || '');
  if (!code || isModifierOnlyCode(code)) return null;
  const mod = e.metaKey || e.ctrlKey;
  return {
    code,
    ...(mod ? { mod: true } : {}),
    ...(e.shiftKey ? { shift: true } : {}),
    ...(e.altKey ? { alt: true } : {}),
  };
}

export function combosEqual(a: StudioKeyCombo | null | undefined, b: StudioKeyCombo | null | undefined): boolean {
  if (!a || !b) return false;
  return (
    normalizeEventCode(a.code) === normalizeEventCode(b.code) &&
    Boolean(a.mod) === Boolean(b.mod) &&
    Boolean(a.shift) === Boolean(b.shift) &&
    Boolean(a.alt) === Boolean(b.alt)
  );
}

export function matchActionFromEvent(
  map: StudioKeybindMap,
  e: KeyboardEvent
): StudioActionId | null {
  const evtCombo = comboFromKeyboardEvent(e);
  if (!evtCombo) return null;

  // Pass 1: exact physical code + modifiers match
  for (const def of STUDIO_KEYBIND_DEFINITIONS) {
    const combo = map[def.id];
    if (combo && combosEqual(combo, evtCombo)) {
      return def.id;
    }
  }

  // Pass 2: treat forward Delete key identically to Backspace when Delete isn't bound separately
  if (evtCombo.code === 'Delete') {
    const aliasCombo: StudioKeyCombo = { ...evtCombo, code: 'Backspace' };
    for (const def of STUDIO_KEYBIND_DEFINITIONS) {
      const combo = map[def.id];
      if (combo && combosEqual(combo, aliasCombo)) {
        return def.id;
      }
    }
  }

  return null;
}

const CODE_DISPLAY_LABELS: Record<string, string> = {
  Space: 'Space',
  Enter: '⏎',
  Backspace: '⌫',
  Delete: 'Del',
  Escape: 'Esc',
  Tab: 'Tab',
  Home: 'Home',
  End: 'End',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Equal: '=',
  Minus: '-',
  Backquote: '`',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  NumpadAdd: 'Num +',
  NumpadSubtract: 'Num -',
  NumpadMultiply: 'Num *',
  NumpadDivide: 'Num /',
  NumpadDecimal: 'Num .',
};

export function formatKeyCodeLabel(code: string): string {
  const norm = normalizeEventCode(code);
  if (CODE_DISPLAY_LABELS[norm]) return CODE_DISPLAY_LABELS[norm];
  if (norm.startsWith('Key') && norm.length === 4) return norm.slice(3).toUpperCase();
  if (norm.startsWith('Digit') && norm.length === 6) return norm.slice(5);
  if (norm.startsWith('Numpad') && norm.length === 7) return `Num ${norm.slice(6)}`;
  return norm;
}

export function formatKeyCombo(combo: StudioKeyCombo | null | undefined, compact = false): string {
  if (!combo) return '';
  const parts: string[] = [];
  if (combo.mod) parts.push('⌘');
  if (combo.alt) parts.push('⌥');
  if (combo.shift) parts.push('⇧');
  parts.push(formatKeyCodeLabel(combo.code));
  return compact ? parts.join('') : parts.join(' ');
}

export function formatKeyComboTokens(combo: StudioKeyCombo | null | undefined): string[] {
  if (!combo) return [];
  const tokens: string[] = [];
  if (combo.mod) tokens.push('⌘');
  if (combo.alt) tokens.push('⌥');
  if (combo.shift) tokens.push('⇧');
  tokens.push(formatKeyCodeLabel(combo.code));
  return tokens;
}
