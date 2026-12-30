import {
  type Database,
  lyrics,
  styleDictionary,
  songs,
  playlists,
  playlistItems,
  eq,
  desc,
  and,
  type StyleDictionaryEntry,
} from '@vibba/db';
import { generateId } from './utils';

export type StyleLane =
  | 'dark-carti'
  | 'luxury-chrome'
  | 'save-me-melodic'
  | 'mantra-greats'
  | 'purple-chaos'
  | 'gothic-future';

export type DictionaryCategory = 'hook_line' | 'verse_line' | 'adlib' | 'echo_word';

export interface GenerateLyricsOptions {
  lane?: StyleLane | 'all';
  structure?: 'hook-verse' | 'full-song' | 'hook-only' | 'verse-only';
  bpm?: number | null;
  musicalKey?: string | null;
  seedWords?: string;
  customTitle?: string;
}

export interface SaveLyricInput {
  id?: string;
  title: string;
  content: string;
  lane?: string;
  bpm?: number | null;
  musicalKey?: string | null;
  tags?: string[];
  songId?: string | null;
}

export interface AddDictionaryEntryInput {
  category: DictionaryCategory;
  lane: StyleLane;
  text: string;
  rhymeGroup: string;
  syllables?: number | null;
}

interface SeedEntry {
  category: DictionaryCategory;
  lane: StyleLane;
  text: string;
  rhymeGroup: string;
  syllables: number;
}

export const LANE_LABELS: Record<StyleLane, { name: string; description: string }> = {
  'dark-carti': {
    name: 'Dark Carti Chants',
    description: 'Staccato 7-hit bounces, echo words, empty space for 808s',
  },
  'luxury-chrome': {
    name: 'Rickies & Chrome',
    description: 'Black Roves, Benz, Masi, Aventador, BBs, 4 pockets',
  },
  'save-me-melodic': {
    name: 'Save Me / Angelic',
    description: 'Dark Weeknd falsetto, halos, mirrors, (oh yeah) echoes',
  },
  'mantra-greats': {
    name: 'BIGTROUPER Mantra',
    description: 'On my time, Twin, Team, Greats vs. Fakes, no flinch',
  },
  'purple-chaos': {
    name: 'Purple Night & Strobe',
    description: 'Cup stay purple & pink, pour a .4, slow walk, strobe',
  },
  'gothic-future': {
    name: 'Prince of Darkness',
    description: 'Upside-down cross, off-world steel, black rain, 2093',
  },
};

const DEFAULT_DICTIONARY_SEEDS: SeedEntry[] = [
  // ---- RHYME GROUP: -one (phone / own / gone / zone / throne / alone / bone) ----
  { category: 'hook_line', lane: 'dark-carti', text: "Stop hittin' my phone", rhymeGroup: 'one', syllables: 5 },
  { category: 'hook_line', lane: 'dark-carti', text: 'Step on my own', rhymeGroup: 'one', syllables: 4 },
  { category: 'hook_line', lane: 'dark-carti', text: "Pull up, I'm gone", rhymeGroup: 'one', syllables: 4 },
  { category: 'hook_line', lane: 'dark-carti', text: 'In my own zone', rhymeGroup: 'one', syllables: 4 },
  { category: 'verse_line', lane: 'luxury-chrome', text: 'Chrome Hearts tatted in my bones', rhymeGroup: 'one', syllables: 7 },
  { category: 'verse_line', lane: 'luxury-chrome', text: 'Still cut like chrome, all alone', rhymeGroup: 'one', syllables: 7 },
  { category: 'verse_line', lane: 'save-me-melodic', text: 'Red lights blur on the road back home', rhymeGroup: 'one', syllables: 8 },
  { category: 'verse_line', lane: 'gothic-future', text: 'Carved out of dark, I sit on the throne', rhymeGroup: 'one', syllables: 9 },

  // ---- RHYME GROUP: -ink (pink / rich / bitch / blink / think / sink) ----
  { category: 'hook_line', lane: 'purple-chaos', text: 'Cup stay purple and pink', rhymeGroup: 'ink', syllables: 6 },
  { category: 'hook_line', lane: 'purple-chaos', text: "Stay in my Bentley, I'm rich", rhymeGroup: 'ink', syllables: 7 },
  { category: 'hook_line', lane: 'purple-chaos', text: "Ain't stayin' wit' my bitch", rhymeGroup: 'ink', syllables: 6 },
  { category: 'hook_line', lane: 'purple-chaos', text: 'Too cold, I barely blink', rhymeGroup: 'ink', syllables: 6 },
  { category: 'verse_line', lane: 'mantra-greats', text: "Move wit' the giants, nobody blink", rhymeGroup: 'ink', syllables: 8 },
  { category: 'verse_line', lane: 'mantra-greats', text: "Big dog shit, don't care what they think", rhymeGroup: 'ink', syllables: 8 },
  { category: 'verse_line', lane: 'luxury-chrome', text: '200 for the glaze, no blink', rhymeGroup: 'ink', syllables: 7 },
  { category: 'verse_line', lane: 'luxury-chrome', text: 'Whole neck wet like a sink', rhymeGroup: 'ink', syllables: 6 },

  // ---- RHYME GROUP: -ake (fakes / greats / face / weight / rain / name / break) ----
  { category: 'hook_line', lane: 'mantra-greats', text: 'I done seen so many fakes', rhymeGroup: 'ake', syllables: 7 },
  { category: 'hook_line', lane: 'mantra-greats', text: "I been hangin' wit' the greats", rhymeGroup: 'ake', syllables: 7 },
  { category: 'verse_line', lane: 'dark-carti', text: 'Whole lot cap up in my face', rhymeGroup: 'ake', syllables: 7 },
  { category: 'verse_line', lane: 'dark-carti', text: "Tell 'em all get out my way", rhymeGroup: 'ake', syllables: 7 },
  { category: 'verse_line', lane: 'mantra-greats', text: 'Took the hits, I carried weight', rhymeGroup: 'ake', syllables: 7 },
  { category: 'verse_line', lane: 'mantra-greats', text: "Still came back, can't break what's great", rhymeGroup: 'ake', syllables: 7 },
  { category: 'verse_line', lane: 'gothic-future', text: 'Black rain fallin’ on my face', rhymeGroup: 'ake', syllables: 7 },
  { category: 'hook_line', lane: 'gothic-future', text: 'Thunder hit hard, call my name', rhymeGroup: 'ake', syllables: 7 },

  // ---- RHYME GROUP: -end (Benz / pretend / friends / ascend / descend / bend) ----
  { category: 'hook_line', lane: 'luxury-chrome', text: "We move wit' black roves, wit' the Benz", rhymeGroup: 'end', syllables: 8 },
  { category: 'hook_line', lane: 'mantra-greats', text: "BIGTROUPER mantra, we ain't doin' pretend", rhymeGroup: 'end', syllables: 10 },
  { category: 'verse_line', lane: 'luxury-chrome', text: 'Same dark fleet, we never bend', rhymeGroup: 'end', syllables: 7 },
  { category: 'verse_line', lane: 'mantra-greats', text: 'Fake ass niggas never been friends', rhymeGroup: 'end', syllables: 8 },
  { category: 'hook_line', lane: 'gothic-future', text: "I'm on a trip, I ascend", rhymeGroup: 'end', syllables: 7 },
  { category: 'hook_line', lane: 'gothic-future', text: "Bitch, I can't descend", rhymeGroup: 'end', syllables: 5 },
  { category: 'verse_line', lane: 'save-me-melodic', text: "Don't ask me to slow or bend", rhymeGroup: 'end', syllables: 7 },
  { category: 'verse_line', lane: 'save-me-melodic', text: 'Love her hard, still choose the end', rhymeGroup: 'end', syllables: 7 },

  // ---- RHYME GROUP: -osen (chosen / frozen / ghosting / boasting / coasting / hosting) ----
  { category: 'hook_line', lane: 'dark-carti', text: "In the block they trollin', we steady chosen", rhymeGroup: 'osen', syllables: 11 },
  { category: 'hook_line', lane: 'dark-carti', text: 'Rickies on feet, heart stay frozen', rhymeGroup: 'osen', syllables: 8 },
  { category: 'verse_line', lane: 'dark-carti', text: "She stopped textin' for days, I'm ghosting", rhymeGroup: 'osen', syllables: 9 },
  { category: 'verse_line', lane: 'dark-carti', text: "Steppin' outside, yeah, I'm boasting", rhymeGroup: 'osen', syllables: 8 },
  { category: 'verse_line', lane: 'dark-carti', text: "Pool full of baddies, I'm hosting", rhymeGroup: 'osen', syllables: 8 },
  { category: 'verse_line', lane: 'mantra-greats', text: "Steady choosin' myself, I'm coasting", rhymeGroup: 'osen', syllables: 8 },

  // ---- RHYME GROUP: -it (shit / flinch / trip / slip / switch / glitch / quit / lit) ----
  { category: 'hook_line', lane: 'mantra-greats', text: 'BIGTROUPER mantra my shit', rhymeGroup: 'it', syllables: 7 },
  { category: 'hook_line', lane: 'dark-carti', text: "Move like a king, don't flinch", rhymeGroup: 'it', syllables: 6 },
  { category: 'hook_line', lane: 'dark-carti', text: "Move like a king, don't trip", rhymeGroup: 'it', syllables: 6 },
  { category: 'verse_line', lane: 'dark-carti', text: 'Incredible grip, never slip', rhymeGroup: 'it', syllables: 8 },
  { category: 'verse_line', lane: 'dark-carti', text: 'Talk too wild, might flip the switch', rhymeGroup: 'it', syllables: 8 },
  { category: 'verse_line', lane: 'dark-carti', text: "Too much glitch, can't call my bitch", rhymeGroup: 'it', syllables: 8 },
  { category: 'hook_line', lane: 'purple-chaos', text: "BIGTROUPER, I'm off the shits", rhymeGroup: 'it', syllables: 7 },
  { category: 'verse_line', lane: 'purple-chaos', text: 'I just caught a blitz, whole room lit', rhymeGroup: 'it', syllables: 8 },

  // ---- RHYME GROUP: -ow (strobe / glow / road / cold / go / slow / halo) ----
  { category: 'hook_line', lane: 'purple-chaos', text: 'I poured a .4 on the road', rhymeGroup: 'ow', syllables: 7 },
  { category: 'hook_line', lane: 'purple-chaos', text: 'Watch how the purple glow', rhymeGroup: 'ow', syllables: 6 },
  { category: 'verse_line', lane: 'purple-chaos', text: 'Lights flash like a strobe', rhymeGroup: 'ow', syllables: 5 },
  { category: 'verse_line', lane: 'purple-chaos', text: 'Diamonds got that icy glow', rhymeGroup: 'ow', syllables: 7 },
  { category: 'hook_line', lane: 'save-me-melodic', text: "She tryna wash my sins wit' her halo", rhymeGroup: 'ow', syllables: 10 },
  { category: 'hook_line', lane: 'save-me-melodic', text: "In the dark wit' my shadows low", rhymeGroup: 'ow', syllables: 8 },
  { category: 'verse_line', lane: 'save-me-melodic', text: "Red lights blur when I lean too close", rhymeGroup: 'ow', syllables: 8 },
  { category: 'verse_line', lane: 'gothic-future', text: "Whole frame iron, stay cold", rhymeGroup: 'ow', syllables: 6 },

  // ---- RHYME GROUP: -ee (me / feet / tree / free / see / weak / speak / repeat) ----
  { category: 'hook_line', lane: 'save-me-melodic', text: 'You gotta show me you need me', rhymeGroup: 'ee', syllables: 7 },
  { category: 'hook_line', lane: 'save-me-melodic', text: 'Even when you cold, baby, need me', rhymeGroup: 'ee', syllables: 9 },
  { category: 'verse_line', lane: 'save-me-melodic', text: 'I been on this shit on repeat', rhymeGroup: 'ee', syllables: 8 },
  { category: 'verse_line', lane: 'purple-chaos', text: "This drank is sippin' me, can't feel my feet", rhymeGroup: 'ee', syllables: 10 },
  { category: 'verse_line', lane: 'purple-chaos', text: "Bad bitch fuck for free, shawty roll this tree", rhymeGroup: 'ee', syllables: 11 },
  { category: 'verse_line', lane: 'gothic-future', text: 'Rain on the glass, barely can see', rhymeGroup: 'ee', syllables: 8 },
  { category: 'verse_line', lane: 'mantra-greats', text: "No seat for the weak, don't even gotta speak", rhymeGroup: 'ee', syllables: 11 },

  // ---- RHYME GROUP: -ave (save / change / fade / blaze / maze / way) ----
  { category: 'hook_line', lane: 'save-me-melodic', text: 'Change me, she say she tryna save me', rhymeGroup: 'ave', syllables: 9 },
  { category: 'hook_line', lane: 'save-me-melodic', text: 'Save me, she say she tryna change me', rhymeGroup: 'ave', syllables: 9 },
  { category: 'verse_line', lane: 'save-me-melodic', text: "Told her I don't need no savin'", rhymeGroup: 'ave', syllables: 7 },
  { category: 'verse_line', lane: 'save-me-melodic', text: 'I been high, I been faded', rhymeGroup: 'ave', syllables: 6 },
  { category: 'verse_line', lane: 'save-me-melodic', text: 'Heart cold, chain still blazin’', rhymeGroup: 'ave', syllables: 7 },
  { category: 'verse_line', lane: 'save-me-melodic', text: "Too rich in my mind, can't play me", rhymeGroup: 'ave', syllables: 8 },

  // ---- RHYME GROUP: -ore (ore / war / door / roar / raw / far / hard / card) ----
  { category: 'hook_line', lane: 'gothic-future', text: "Off on a rock, diggin' the ore", rhymeGroup: 'ore', syllables: 8 },
  { category: 'hook_line', lane: 'gothic-future', text: 'Heavy ass steel, built for the war', rhymeGroup: 'ore', syllables: 8 },
  { category: 'verse_line', lane: 'luxury-chrome', text: 'Rickies on me, Chrome Hearts', rhymeGroup: 'ore', syllables: 6 },
  { category: 'verse_line', lane: 'luxury-chrome', text: 'Left my plane in France, no card', rhymeGroup: 'ore', syllables: 7 },
  { category: 'verse_line', lane: 'luxury-chrome', text: 'Walk in the store, sign turn hard', rhymeGroup: 'ore', syllables: 7 },
  { category: 'verse_line', lane: 'save-me-melodic', text: 'Hit my phone, know you want it raw', rhymeGroup: 'ore', syllables: 8 },

  // ---- RHYME GROUP: -ack (black / crack / back / stacks / check / track) ----
  { category: 'hook_line', lane: 'luxury-chrome', text: "We move wit' the Benz, all black", rhymeGroup: 'ack', syllables: 7 },
  { category: 'hook_line', lane: 'mantra-greats', text: 'BIGTROUPER heavy, make the floor crack', rhymeGroup: 'ack', syllables: 9 },
  { category: 'verse_line', lane: 'mantra-greats', text: "All gas, no lookin' back", rhymeGroup: 'ack', syllables: 6 },
  { category: 'verse_line', lane: 'mantra-greats', text: "Keep the bros in check, keep holdin' stacks", rhymeGroup: 'ack', syllables: 9 },
  { category: 'verse_line', lane: 'gothic-future', text: 'Hit like a hammer, no crack', rhymeGroup: 'ack', syllables: 7 },
  { category: 'verse_line', lane: 'gothic-future', text: 'Built from the dark, all black', rhymeGroup: 'ack', syllables: 6 },

  // ---- RHYME GROUP: -ime (time / mine / climb / line / shine) ----
  { category: 'hook_line', lane: 'mantra-greats', text: "I'm on my mufuckin' time", rhymeGroup: 'ime', syllables: 7 },
  { category: 'hook_line', lane: 'mantra-greats', text: 'Everything built up is mine', rhymeGroup: 'ime', syllables: 7 },
  { category: 'verse_line', lane: 'mantra-greats', text: 'No handout, straight climb', rhymeGroup: 'ime', syllables: 5 },
  { category: 'verse_line', lane: 'gothic-future', text: 'BIGTROUPER, end of line', rhymeGroup: 'ime', syllables: 6 },
  { category: 'verse_line', lane: 'luxury-chrome', text: 'Diamonds flash, blind shine', rhymeGroup: 'ime', syllables: 5 },

  // ---- ADLIBS & ECHO WORDS ----
  { category: 'adlib', lane: 'dark-carti', text: 'What', rhymeGroup: 'adlib', syllables: 1 },
  { category: 'adlib', lane: 'dark-carti', text: 'Yeah', rhymeGroup: 'adlib', syllables: 1 },
  { category: 'adlib', lane: 'dark-carti', text: 'Huh', rhymeGroup: 'adlib', syllables: 1 },
  { category: 'adlib', lane: 'dark-carti', text: 'Hmm, HM, HM', rhymeGroup: 'adlib', syllables: 3 },
  { category: 'adlib', lane: 'purple-chaos', text: 'Eh', rhymeGroup: 'adlib', syllables: 1 },
  { category: 'adlib', lane: 'save-me-melodic', text: '(oh yeah)', rhymeGroup: 'adlib', syllables: 2 },
  { category: 'adlib', lane: 'mantra-greats', text: 'Ha!', rhymeGroup: 'adlib', syllables: 1 },
  { category: 'adlib', lane: 'gothic-future', text: 'For real', rhymeGroup: 'adlib', syllables: 2 },
  { category: 'echo_word', lane: 'dark-carti', text: 'Gone', rhymeGroup: 'one', syllables: 1 },
  { category: 'echo_word', lane: 'dark-carti', text: 'Chosen', rhymeGroup: 'osen', syllables: 2 },
  { category: 'echo_word', lane: 'dark-carti', text: 'Ghosting', rhymeGroup: 'osen', syllables: 2 },
  { category: 'echo_word', lane: 'mantra-greats', text: 'BIGTROUPER', rhymeGroup: 'tag', syllables: 3 },
];

const TITLE_PREFIXES: Record<StyleLane, string[]> = {
  'dark-carti': ['NO FLINCH', 'GONE', 'CHOSEN', 'GLITCH', 'PULL UP', 'GHOSTING'],
  'luxury-chrome': ['BLACK ROVES', 'CHROME HEARTS', 'MASI', 'RICKIES', '4 POCKETS', 'ALL BLACK'],
  'save-me-melodic': ['SAVE ME', 'NEED ME', 'HALO', 'MIRROR TALK', 'NOT PERFECT', 'COLD HEART'],
  'mantra-greats': ['THE GREATS', 'ON MY TIME', 'MANTRA', 'BE IT TWIN', 'SUPERSTAR', 'NO HANDOUT'],
  'purple-chaos': ['PURPLE & PINK', 'POUR A .4', 'STROBE', 'OFF THE SHITS', 'BLAZE', 'RED LIGHTS'],
  'gothic-future': ['PRINCE OF DARKNESS', 'BLACK RAIN', 'OFF-WORLD ORE', 'IRON FRAME', 'ASCEND', 'DOOM'],
};

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class LyricsManager {
  private db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  /**
   * Seeds the style dictionary on first run so Randomize works out of the box.
   */
  async ensureSeeded(): Promise<void> {
    const existing = await this.db.select().from(styleDictionary).limit(1).all();
    if (existing.length > 0) return;

    const now = new Date();
    for (const seed of DEFAULT_DICTIONARY_SEEDS) {
      await this.db.insert(styleDictionary).values({
        id: generateId(),
        category: seed.category,
        lane: seed.lane,
        text: seed.text,
        rhymeGroup: seed.rhymeGroup,
        syllables: seed.syllables,
        isActive: true,
        createdAt: now,
      });
    }
  }

  async getDictionary(lane?: string): Promise<StyleDictionaryEntry[]> {
    await this.ensureSeeded();
    const all = await this.db.select().from(styleDictionary).orderBy(desc(styleDictionary.createdAt)).all();
    if (lane && lane !== 'all') {
      return all.filter((entry) => entry.lane === lane);
    }
    return all;
  }

  async addDictionaryEntry(input: AddDictionaryEntryInput): Promise<StyleDictionaryEntry> {
    const cleanText = input.text.trim();
    if (!cleanText) throw new Error('Dictionary entry text cannot be empty');

    const entry = {
      id: generateId(),
      category: input.category,
      lane: input.lane,
      text: cleanText,
      rhymeGroup: input.rhymeGroup.trim().toLowerCase() || 'custom',
      syllables: input.syllables ?? cleanText.split(/\s+/).length,
      isActive: true,
      createdAt: new Date(),
    };

    await this.db.insert(styleDictionary).values(entry);
    return entry;
  }

  async toggleDictionaryEntry(id: string): Promise<boolean> {
    const existing = await this.db.select().from(styleDictionary).where(eq(styleDictionary.id, id)).get();
    if (!existing) throw new Error('Dictionary entry not found');
    const next = !existing.isActive;
    await this.db.update(styleDictionary).set({ isActive: next }).where(eq(styleDictionary.id, id));
    return next;
  }

  async deleteDictionaryEntry(id: string): Promise<void> {
    await this.db.delete(styleDictionary).where(eq(styleDictionary.id, id));
  }

  /**
   * Generates short, catchy, rhyme-locked lyrics from the user's style dictionary.
   */
  async generateLyrics(options: GenerateLyricsOptions = {}) {
    await this.ensureSeeded();
    const allEntries = await this.db.select().from(styleDictionary).where(eq(styleDictionary.isActive, true)).all();

    const targetLane: StyleLane =
      options.lane && options.lane !== 'all'
        ? options.lane
        : pickRandom(Object.keys(LANE_LABELS) as StyleLane[]);

    const lanePool = allEntries.filter(
      (e) => e.category !== 'adlib' && e.category !== 'echo_word' && (options.lane === 'all' || e.lane === targetLane)
    );
    const fullLinePool =
      lanePool.length >= 6
        ? lanePool
        : allEntries.filter((e) => e.category !== 'adlib' && e.category !== 'echo_word');

    const adlibs = allEntries.filter((e) => e.category === 'adlib');
    const adlibStrings = adlibs.length > 0 ? adlibs.map((a) => a.text) : ['Yeah', 'What', 'Huh', 'Eh'];

    // Group lines by rhymeGroup so every generated block clicks musically when sung
    const byRhyme = new Map<string, StyleDictionaryEntry[]>();
    for (const entry of fullLinePool) {
      const list = byRhyme.get(entry.rhymeGroup) || [];
      list.push(entry);
      byRhyme.set(entry.rhymeGroup, list);
    }

    // Score rhyme groups: prefer groups with >= 2 lines and matching seedWords
    const seedTokens = (options.seedWords || '')
      .toLowerCase()
      .split(/[\s,]+/)
      .filter(Boolean);

    const candidateGroups = Array.from(byRhyme.entries())
      .filter(([, list]) => list.length >= 2)
      .sort((a, b) => {
        if (seedTokens.length === 0) return Math.random() - 0.5;
        const score = (list: StyleDictionaryEntry[]) =>
          list.reduce(
            (acc, item) =>
              acc + seedTokens.filter((tok) => item.text.toLowerCase().includes(tok)).length * 5,
            0
          ) + Math.random();
        return score(b[1]) - score(a[1]);
      });

    const pickGroupBlock = (groupIndex: number, maxLines: number, preferredCategory?: 'hook_line' | 'verse_line') => {
      if (candidateGroups.length === 0) return [];
      const [, rawLines] = candidateGroups[groupIndex % candidateGroups.length];
      const sorted = shuffleArray(rawLines).sort((a, b) => {
        if (!preferredCategory) return 0;
        return (a.category === preferredCategory ? -1 : 1) - (b.category === preferredCategory ? -1 : 1);
      });
      return sorted.slice(0, Math.min(maxLines, sorted.length));
    };

    const decorateLine = (line: StyleDictionaryEntry, index: number): string => {
      const text = line.text;
      // If it's a melodic lane, occasionally tag (oh yeah); otherwise echo last word or adlib
      if (targetLane === 'save-me-melodic' && index % 2 === 1 && !text.includes('(oh yeah)')) {
        return `${text} (oh yeah)`;
      }
      if (index === 0 && adlibStrings.length > 0 && Math.random() > 0.45) {
        return `${text} (${pickRandom(adlibStrings).replace(/[()]/g, '').toLowerCase()})`;
      }
      if (index % 2 === 1 && Math.random() > 0.4) {
        const lastWord = text
          .replace(/[^\w\s']/g, '')
          .trim()
          .split(/\s+/)
          .pop();
        if (lastWord && lastWord.length >= 3) {
          return `${text} (${lastWord.toLowerCase()})`;
        }
      }
      return text;
    };

    const structure = options.structure || 'hook-verse';
    const sections: string[] = [];

    if (structure === 'hook-only' || structure === 'hook-verse' || structure === 'full-song') {
      const hookLines = pickGroupBlock(0, 4, 'hook_line');
      const opener = pickRandom(adlibStrings);
      sections.push(
        ['[HOOK]', opener, ...hookLines.map((l, i) => decorateLine(l, i))].join('\n')
      );
    }

    if (structure === 'verse-only' || structure === 'hook-verse' || structure === 'full-song') {
      const verseA = pickGroupBlock(1, 4, 'verse_line');
      const verseB = pickGroupBlock(2, 2, 'verse_line');
      const verseLines = [...verseA, ...verseB];
      sections.push(
        ['[VERSE]', ...verseLines.map((l, i) => decorateLine(l, i))].join('\n')
      );
    }

    if (structure === 'full-song') {
      const bridgeLines = pickGroupBlock(3, 2, 'hook_line');
      const closerWord = pickRandom(['Gone', 'Chosen', 'BIGTROUPER', 'Ghosting']);
      sections.push(
        ['[OUTRO]', ...bridgeLines.map((l, i) => decorateLine(l, i)), closerWord].join('\n')
      );
    }

    const titleBase = options.customTitle?.trim() || pickRandom(TITLE_PREFIXES[targetLane]);
    const content = sections.join('\n\n');

    return {
      title: titleBase,
      lane: targetLane,
      bpm: options.bpm ?? null,
      musicalKey: options.musicalKey ?? null,
      content,
      usedRhymeGroups: candidateGroups.slice(0, 3).map(([g]) => g),
    };
  }

  /**
   * Analyzes a beat/song's metadata and generates tailored lane recommendations + 3 lyric drafts.
   */
  async suggestLyricsForBeat(songId: string) {
    await this.ensureSeeded();
    const song = await this.db.select().from(songs).where(eq(songs.id, songId)).get();
    if (!song) throw new Error('Beat / song not found');

    const haystack = [song.title, song.artist, song.album, song.genre, song.filePath]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const matchedLanes: { lane: StyleLane; reason: string; score: number }[] = [
      { lane: 'dark-carti', reason: 'Short staccato 7-hit Carti bounce fits heavy 808 pockets', score: 1 },
      { lane: 'luxury-chrome', reason: 'Clean luxury flex bars lock cleanly on trap bounce', score: 1 },
      { lane: 'save-me-melodic', reason: 'Angelic falsetto echoes cut through wide synth pads', score: 1 },
      { lane: 'mantra-greats', reason: 'BIGTROUPER anthem repetition works for arena drops', score: 1 },
      { lane: 'purple-chaos', reason: 'Late-night hazy/rage cadence fits distorted bass', score: 1 },
      { lane: 'gothic-future', reason: '2093 dark industrial steel imagery fits futuristic synths', score: 1 },
    ];

    const boost = (lane: StyleLane, points: number, reason: string) => {
      const target = matchedLanes.find((m) => m.lane === lane);
      if (target) {
        target.score += points;
        target.reason = reason;
      }
    };

    if (/2093|yeat|bnyx|industrial|space|sci|metal|cyber|dark|batman/.test(haystack)) {
      boost('gothic-future', 6, 'Matched futuristic/2093 dark-synth keywords in beat metadata');
      boost('mantra-greats', 4, 'Colossal dark beat suits larger-than-life BIGTROUPER chants');
    }
    if (/carti|opium|ken|carson|lonely|rage|vamp|wlr|f1lthy/.test(haystack)) {
      boost('dark-carti', 7, 'Matched Opium/rage signature → ultra-short staccato Carti pocket');
      boost('purple-chaos', 4, 'High-energy rage beat fits turnt strobe hooks');
    }
    if (/weeknd|r&b|melodic|rain|untiljapan|sad|soul|pad|night|ambient|slow/.test(haystack)) {
      boost('save-me-melodic', 7, 'Matched melodic/ambient atmosphere → angelic Weeknd echo hooks');
    }
    if (/future|metro|atl|trap|benz|chrome|luxury|gucci|rich/.test(haystack)) {
      boost('luxury-chrome', 6, 'Matched ATL trap/luxury energy → Rickies, Chrome & Benz lines');
      boost('mantra-greats', 3, 'ATL pocket fits cold repetitive BIGTROUPER mantras');
    }

    // Parse BPM from title if not already stored
    let detectedBpm = song.bpm;
    if (!detectedBpm) {
      const bpmMatch = haystack.match(/\b(8\d|9\d|1[0-7]\d)\s*bpm\b/i);
      if (bpmMatch) detectedBpm = parseInt(bpmMatch[1], 10);
    }

    if (detectedBpm) {
      if (detectedBpm >= 132) {
        boost('dark-carti', 3, `${detectedBpm} BPM favors rapid 4–6 syllable staccato hits`);
        boost('purple-chaos', 2, `${detectedBpm} BPM fits high-energy rage phrasing`);
      } else if (detectedBpm <= 118) {
        boost('save-me-melodic', 3, `${detectedBpm} BPM leaves wide space for sung melodic echoes`);
      }
    }

    matchedLanes.sort((a, b) => b.score - a.score);
    const topLanes = matchedLanes.slice(0, 3);

    const suggestions = await Promise.all(
      topLanes.map(async (rec) => {
        const generated = await this.generateLyrics({
          lane: rec.lane,
          structure: 'hook-verse',
          bpm: detectedBpm,
          musicalKey: song.musicalKey,
        });
        return {
          ...generated,
          reason: rec.reason,
        };
      })
    );

    const existingLyrics = await this.db
      .select()
      .from(lyrics)
      .where(eq(lyrics.songId, songId))
      .orderBy(desc(lyrics.updatedAt))
      .all();

    return {
      song,
      detectedBpm,
      recommendations: suggestions,
      attachedLyrics: existingLyrics,
      aiShareSnippet: [
        `Beat: ${song.title}`,
        `File: ${song.filePath}`,
        `Duration: ${song.duration ? `${Math.round(song.duration)}s` : 'unknown'} | BPM: ${detectedBpm ?? 'auto'} | Key: ${song.musicalKey ?? 'unknown'}`,
        `Recommended Lanes: ${topLanes.map((t) => LANE_LABELS[t.lane].name).join(', ')}`,
      ].join('\n'),
    };
  }

  // ---- LYRICS CRUD ----

  async getAllLyrics(songId?: string) {
    if (songId) {
      return await this.db
        .select()
        .from(lyrics)
        .where(eq(lyrics.songId, songId))
        .orderBy(desc(lyrics.updatedAt))
        .all();
    }

    const allLyrics = await this.db.select().from(lyrics).orderBy(desc(lyrics.updatedAt)).all();
    const allSongs = await this.db.select().from(songs).all();
    const songMap = new Map(allSongs.map((s) => [s.id, s]));

    return allLyrics.map((item) => ({
      ...item,
      tags: item.tags ? JSON.parse(item.tags) : [],
      attachedSong: item.songId ? songMap.get(item.songId) || null : null,
    }));
  }

  async saveLyric(input: SaveLyricInput) {
    const title = input.title.trim() || 'Untitled Hook';
    const content = input.content;
    const now = new Date();
    const tagsJson = JSON.stringify(input.tags || []);

    if (input.id) {
      const existing = await this.db.select().from(lyrics).where(eq(lyrics.id, input.id)).get();
      if (existing) {
        await this.db
          .update(lyrics)
          .set({
            title,
            content,
            lane: input.lane ?? existing.lane,
            bpm: input.bpm !== undefined ? input.bpm : existing.bpm,
            musicalKey: input.musicalKey !== undefined ? input.musicalKey : existing.musicalKey,
            tags: input.tags ? tagsJson : existing.tags,
            songId: input.songId !== undefined ? input.songId : existing.songId,
            updatedAt: now,
          })
          .where(eq(lyrics.id, input.id));

        return await this.db.select().from(lyrics).where(eq(lyrics.id, input.id)).get();
      }
    }

    const record = {
      id: generateId(),
      title,
      content,
      lane: input.lane || 'dark-carti',
      bpm: input.bpm ?? null,
      musicalKey: input.musicalKey ?? null,
      tags: tagsJson,
      songId: input.songId ?? null,
      createdAt: now,
      updatedAt: now,
    };

    await this.db.insert(lyrics).values(record);
    return record;
  }

  async attachLyricToSong(lyricId: string, songId: string | null) {
    await this.db
      .update(lyrics)
      .set({ songId, updatedAt: new Date() })
      .where(eq(lyrics.id, lyricId));
    return await this.db.select().from(lyrics).where(eq(lyrics.id, lyricId)).get();
  }

  async deleteLyric(lyricId: string) {
    await this.db.delete(lyrics).where(eq(lyrics.id, lyricId));
  }

  /**
   * Builds a clean Markdown summary of a Beat Playlist (songs + file paths + attached lyrics)
   * so the user can drop it into an AI session for beat listening and custom lyric writing.
   */
  async exportBeatPlaylistSummary(playlistId: string) {
    const playlist = await this.db.select().from(playlists).where(eq(playlists.id, playlistId)).get();
    if (!playlist) throw new Error('Playlist not found');

    const items = await this.db
      .select()
      .from(playlistItems)
      .where(eq(playlistItems.playlistId, playlistId))
      .orderBy(playlistItems.position)
      .all();

    const lines: string[] = [
      `# Beat Playlist: ${playlist.name}`,
      playlist.description ? `> ${playlist.description}` : '',
      `Total Beats: ${items.length}`,
      '',
    ];

    for (let i = 0; i < items.length; i++) {
      const song = await this.db.select().from(songs).where(eq(songs.id, items[i].songId)).get();
      if (!song) continue;
      const attached = await this.db
        .select()
        .from(lyrics)
        .where(and(eq(lyrics.songId, song.id)))
        .all();

      lines.push(`## ${i + 1}. ${song.title}`);
      lines.push(`- File: ${song.filePath}`);
      lines.push(
        `- Meta: ${song.duration ? `${Math.round(song.duration)}s` : '--'} | BPM: ${song.bpm ?? 'unset'} | Key: ${song.musicalKey ?? 'unset'}`
      );
      if (attached.length > 0) {
        for (const l of attached) {
          lines.push(`### Attached Lyrics: ${l.title} (${l.lane})`);
          lines.push('```text');
          lines.push(l.content);
          lines.push('```');
        }
      } else {
        lines.push('- Attached Lyrics: (none yet — ready for lyric suggestions)');
      }
      lines.push('');
    }

    return lines.filter((l) => l !== undefined).join('\n');
  }
}
