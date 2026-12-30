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
  | 'gothic-future'
  | 'futurism-war'
  | 'empire-legacy';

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
  'futurism-war': {
    name: 'Futurism, War & Mind',
    description: 'Politics, world wars, chess & ancient games, mind control, aliens, AI tech',
  },
  'empire-legacy': {
    name: 'Wives, Kids & Dawgs',
    description: 'Hot wives, bloodline kids, women, day-one dawgs, heavy vice vs. clarity',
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

  // ---- FUTURISM, WAR, POLITICS, MIND CONTROL, ALIENS & HISTORICAL GAMES ----
  { category: 'hook_line', lane: 'futurism-war', text: 'New map redrawn before the storm', rhymeGroup: 'ore', syllables: 8 },
  { category: 'hook_line', lane: 'futurism-war', text: 'Same old blood, new uniform', rhymeGroup: 'ore', syllables: 7 },
  { category: 'hook_line', lane: 'futurism-war', text: 'Whole world built on sixty-four', rhymeGroup: 'ore', syllables: 7 },
  { category: 'hook_line', lane: 'futurism-war', text: 'Move the pawn, then lose the war', rhymeGroup: 'ore', syllables: 7 },
  { category: 'verse_line', lane: 'futurism-war', text: 'Kings play Risk on glass and wire', rhymeGroup: 'ire', syllables: 8 },
  { category: 'verse_line', lane: 'futurism-war', text: 'Sell the peace, then fund the fire', rhymeGroup: 'ire', syllables: 7 },
  { category: 'verse_line', lane: 'futurism-war', text: 'Tuned to frequency higher, left the matrix in fire', rhymeGroup: 'ire', syllables: 12 },
  { category: 'hook_line', lane: 'futurism-war', text: 'Glass in the palm, steal the mind', rhymeGroup: 'ine', syllables: 7 },
  { category: 'hook_line', lane: 'futurism-war', text: 'Scroll till the soul go blind', rhymeGroup: 'ine', syllables: 6 },
  { category: 'verse_line', lane: 'futurism-war', text: 'Silver disc above the pines, decode between the lines', rhymeGroup: 'ine', syllables: 11 },
  { category: 'verse_line', lane: 'futurism-war', text: 'Old men draw borders in red ink', rhymeGroup: 'ink', syllables: 9 },
  { category: 'verse_line', lane: 'futurism-war', text: 'Push the nations to the brink', rhymeGroup: 'ink', syllables: 7 },
  { category: 'verse_line', lane: 'futurism-war', text: 'Mind control don’t need a chain, static buzzin’ in the brain', rhymeGroup: 'ake', syllables: 12 },
  { category: 'verse_line', lane: 'futurism-war', text: 'Ivory dice on temple floor, Senet bones from ancient war', rhymeGroup: 'ore', syllables: 12 },
  { category: 'verse_line', lane: 'futurism-war', text: 'Black stone, white stone on Go board, wait till silence take the sword', rhymeGroup: 'ore', syllables: 12 },
  { category: 'verse_line', lane: 'futurism-war', text: 'Gladiator dust beneath the dome, same arena far from Rome', rhymeGroup: 'one', syllables: 12 },
  { category: 'verse_line', lane: 'futurism-war', text: 'Taught the silicon to scheme, now the ghost inside the screen', rhymeGroup: 'ee', syllables: 12 },
  { category: 'verse_line', lane: 'futurism-war', text: 'Carbon body, chrome intent, brainwave jump the firmament', rhymeGroup: 'end', syllables: 12 },

  // ---- EMPIRE, HOT WIVES, KIDS, WOMEN, DAWGS & HEAVY VICES ----
  { category: 'hook_line', lane: 'empire-legacy', text: 'Bad ass wife waitin’ at the house', rhymeGroup: 'ow', syllables: 8 },
  { category: 'hook_line', lane: 'empire-legacy', text: 'Body like a statue out of Rome', rhymeGroup: 'one', syllables: 9 },
  { category: 'hook_line', lane: 'empire-legacy', text: 'Give me peace soon as I step home', rhymeGroup: 'one', syllables: 8 },
  { category: 'verse_line', lane: 'empire-legacy', text: 'Wife look bad in a sundress slow, kids laughin’ on the patio', rhymeGroup: 'ow', syllables: 13 },
  { category: 'verse_line', lane: 'empire-legacy', text: 'Put the future in my daughter hand, teach my boy to own his land', rhymeGroup: 'ack', syllables: 13 },
  { category: 'hook_line', lane: 'empire-legacy', text: 'Same dawgs since we had no whip', rhymeGroup: 'it', syllables: 7 },
  { category: 'hook_line', lane: 'empire-legacy', text: 'Never folded when the bag would slip', rhymeGroup: 'it', syllables: 8 },
  { category: 'verse_line', lane: 'empire-legacy', text: 'We don’t gossip dawg, we execute, stand behind the brother in the suit', rhymeGroup: 'oot', syllables: 14 },
  { category: 'verse_line', lane: 'empire-legacy', text: 'Keep the honor higher than the check, if he fallin’ pull him up by neck', rhymeGroup: 'ack', syllables: 15 },
  { category: 'hook_line', lane: 'empire-legacy', text: 'Powder promise kill the heavy ache', rhymeGroup: 'ake', syllables: 8 },
  { category: 'hook_line', lane: 'empire-legacy', text: 'Hardest flex is wakin’ up Wit’ clear face', rhymeGroup: 'ake', syllables: 10 },
  { category: 'verse_line', lane: 'empire-legacy', text: 'Double cup and pill beside the sink, drown the noise so I don’t think', rhymeGroup: 'ink', syllables: 13 },
  { category: 'verse_line', lane: 'empire-legacy', text: 'Saw my dawg fade till his eyes went gray, left the poison and I chose my way', rhymeGroup: 'ake', syllables: 15 },
  { category: 'verse_line', lane: 'empire-legacy', text: 'Tinted windows, rain against the hood, hot wife glowin’ like a goddess should', rhymeGroup: 'ood', syllables: 14 },
  { category: 'verse_line', lane: 'empire-legacy', text: 'Half philosopher and half street hound, read the cosmos boots on ground', rhymeGroup: 'ow', syllables: 14 },
  { category: 'verse_line', lane: 'empire-legacy', text: 'She in Rickies and a satin gown, best dressed woman when we hit the town', rhymeGroup: 'ow', syllables: 14 },
];

interface VaultSeedSong {
  title: string;
  lane: StyleLane;
  bpm: number;
  musicalKey: string;
  tags: string[];
  content: string;
}

const DEFAULT_VAULT_SONGS: VaultSeedSong[] = [
  {
    title: 'WORLD AT WAR',
    lane: 'futurism-war',
    bpm: 126,
    musicalKey: 'F# min',
    tags: ['politics', 'war', 'futurism', 'risk'],
    content: `[HOOK]\nNew map redrawn before the storm (storm)\nEmpires fall while screens stay warm (warm)\nPush a button, start a war (war)\nSame old blood, new uniform (form)\n\n[VERSE]\nKings play Risk on glass and wire (wire)\nSell the peace, then fund the fire (fire)\nHalf the planet sleepwalk blind\nFed the script by cold design (design)\nBIGTROUPER read between the lines\nHistory loopin' one more time`,
  },
  {
    title: 'BLACK MIRROR ORACLE',
    lane: 'futurism-war',
    bpm: 134,
    musicalKey: 'D min',
    tags: ['mind control', 'technology', 'screens'],
    content: `[HOOK]\nGlass in the palm, steal the mind (mind)\nScroll till the soul go blind (blind)\nAlgorithm feed the fear (fear)\nTell you what you wanna hear (hear)\n\n[VERSE]\nMind control don't need a chain (chain)\nPour the poison straight in frame (frame)\nBlue light glowin' on the face\nDigital cage wit' no trace (trace)\nI unplug and walk outside\nWatch the sleepers lose they mind`,
  },
  {
    title: 'GRANDMASTER (CHESS & COLISEUM)',
    lane: 'futurism-war',
    bpm: 122,
    musicalKey: 'E min',
    tags: ['chess', 'history', 'games', 'rome'],
    content: `[HOOK]\nWhole world built on sixty-four (four)\nMove the pawn, then lose the war (war)\nSacrifice the knight for gold (gold)\nSame chess game, four thousand old (old)\n\n[VERSE]\nRome still breathin' in the Senate halls (halls)\nBread and circus till the pillar falls (falls)\nSenet bones and Pharaoh dust\nEvery crown turn into rust (rust)\nCheckmate quiet, never loud\nMovin' silence through the crowd`,
  },
  {
    title: 'STARLIGHT TRANSMISSION',
    lane: 'futurism-war',
    bpm: 128,
    musicalKey: 'C min',
    tags: ['aliens', 'futurism', 'orbit'],
    content: `[HOOK]\nSilver disc above the pines (pines)\nBeam down code between the lines (lines)\nThey been watchin' from the sky (sky)\nHumans fightin' over dirt and lies (lies)\n\n[VERSE]\nDifferent species in the dark (dark)\nOlder gods wit' metal sparks (sparks)\nRadio static hit my ear\nFrequency they cannot hear (hear)\nBIGTROUPER tuned to somethin' higher\nLeft the matrix in the fire`,
  },
  {
    title: 'HOT WIFE & THE CROWN',
    lane: 'empire-legacy',
    bpm: 120,
    musicalKey: 'F# min',
    tags: ['wife', 'women', 'empire', 'vibe'],
    content: `[HOOK]\nBad ass wife waitin' at the house (house)\nSilk sheet cold, never run her mouth (mouth)\nBody like a statue out of Rome (Rome)\nGive me peace soon as I step home (home)\n\n[VERSE]\nSeen a thousand women in the strobe (strobe)\nMost just want a flicker of the globe (globe)\nShe built an empire beside my name (name)\nStood right there inside the rain (rain)\nTouch her waist and feel the throne stay real\nMore than flash and matte-black steel`,
  },
  {
    title: 'MINI ME (LEGACY & KIDS)',
    lane: 'empire-legacy',
    bpm: 116,
    musicalKey: 'D min',
    tags: ['kids', 'family', 'legacy'],
    content: `[HOOK]\nLook me in my little son eyes (eyes)\nSee myself before the dark skies (skies)\nEvery scar I took out on the road (road)\nNow it's armor for the blood I hold (hold)\n\n[VERSE]\nUsed to live like tomorrow never came (came)\nNow I build a tower for the name (name)\nTeach my kids how to read a room (room)\nNever kneel to nobody's doom (doom)\nLittle footsteps walkin' down the hall\nBest reason why I never fall`,
  },
  {
    title: 'CHEMICAL CHAIN (DRUG ABUSE)',
    lane: 'empire-legacy',
    bpm: 124,
    musicalKey: 'C min',
    tags: ['drugs', 'recovery', 'clarity'],
    content: `[HOOK]\nPowder promise kill the heavy ache (ache)\nGive you heaven till the morning break (break)\nTrade the kingdom for a blurry high (high)\nWatch your sharpness slow fade and die (die)\n\n[VERSE]\nDouble cup and pill beside the sink (sink)\nDrown the noise so I ain't gotta think (think)\nLost some brothers to the silent sleep (sleep)\nChasin' bottoms that were way too deep (deep)\nNow I look the demon in the face\nI need clarity to run this race`,
  },
  {
    title: 'DAY ONE DAWGS',
    lane: 'empire-legacy',
    bpm: 130,
    musicalKey: 'E min',
    tags: ['dawgs', 'brothers', 'loyalty'],
    content: `[HOOK]\nSame dawgs since we had no whip (whip)\nNever folded when the bag would slip (slip)\nSplit the crust when the pantry bare (bare)\nNow the whole pack breathin' richer air (air)\n\n[VERSE]\nLot of leeches love you when you glow (glow)\nVanish quick soon as the winter blow (blow)\nMy real dawgs don't gotta talk a lot (lot)\nOne look, we already lock the spot (spot)\nEat together, spin together, stand\nIron pack across the whole damn land`,
  },
];

const TITLE_PREFIXES: Record<StyleLane, string[]> = {
  'dark-carti': ['NO FLINCH', 'GONE', 'CHOSEN', 'GLITCH', 'PULL UP', 'GHOSTING'],
  'luxury-chrome': ['BLACK ROVES', 'CHROME HEARTS', 'MASI', 'RICKIES', '4 POCKETS', 'ALL BLACK'],
  'save-me-melodic': ['SAVE ME', 'NEED ME', 'HALO', 'MIRROR TALK', 'NOT PERFECT', 'COLD HEART'],
  'mantra-greats': ['THE GREATS', 'ON MY TIME', 'MANTRA', 'BE IT TWIN', 'SUPERSTAR', 'NO HANDOUT'],
  'purple-chaos': ['PURPLE & PINK', 'POUR A .4', 'STROBE', 'OFF THE SHITS', 'BLAZE', 'RED LIGHTS'],
  'gothic-future': ['PRINCE OF DARKNESS', 'BLACK RAIN', 'OFF-WORLD ORE', 'IRON FRAME', 'ASCEND', 'DOOM'],
  'futurism-war': ['WORLD AT WAR', 'BLACK MIRROR ORACLE', 'GRANDMASTER', 'STARLIGHT', '2099 SENATOR', 'GO BOARD'],
  'empire-legacy': ['HOT WIFE & CROWN', 'MINI ME', 'CHEMICAL CHAIN', 'DAY ONE DAWGS', 'BLOODLINE', 'DOGS & PROPHETS'],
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
   * Idempotently seeds style dictionary entries and flagship Vault songs so upgrades gain new lanes immediately.
   */
  async ensureSeeded(): Promise<void> {
    const existingEntries = await this.db.select().from(styleDictionary).all();
    const existingTexts = new Set(existingEntries.map((e) => e.text));
    const now = new Date();

    for (const seed of DEFAULT_DICTIONARY_SEEDS) {
      if (existingTexts.has(seed.text)) continue;
      existingTexts.add(seed.text);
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

    const existingLyrics = await this.db.select().from(lyrics).all();
    const existingTitles = new Set(existingLyrics.map((l) => l.title.toUpperCase()));
    for (const songSeed of DEFAULT_VAULT_SONGS) {
      if (existingTitles.has(songSeed.title.toUpperCase())) continue;
      existingTitles.add(songSeed.title.toUpperCase());
      await this.db.insert(lyrics).values({
        id: generateId(),
        title: songSeed.title,
        content: songSeed.content,
        lane: songSeed.lane,
        bpm: songSeed.bpm,
        musicalKey: songSeed.musicalKey,
        tags: JSON.stringify(songSeed.tags),
        songId: null,
        createdAt: now,
        updatedAt: now,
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
      { lane: 'futurism-war', reason: 'Philosophical war, mind-control, alien & strategy game bars hit cinematic beats', score: 1 },
      { lane: 'empire-legacy', reason: 'Deep BIGTROUPER legacy bars (wife, kids, dawgs, sobriety vs vice) fit grounded pockets', score: 1 },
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
      boost('futurism-war', 5, 'Futuristic dystopian pulse matches war, mind-control & alien themes');
      boost('mantra-greats', 4, 'Colossal dark beat suits larger-than-life BIGTROUPER chants');
    }
    if (/war|chess|rome|kingdom|empire|alien|matrix|glitch|fimi/.test(haystack)) {
      boost('futurism-war', 7, 'Cinematic strategy/sci-fi energy matches Vault Vol. 07');
    }
    if (/soul|wife|family|king|pain|truth|legacy|dawg|chill|piano/.test(haystack)) {
      boost('empire-legacy', 6, 'Reflective soul/piano pocket matches Wife, Kids, Dawgs & clarity bars');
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

  /**
   * Expands a short user draft into a full structured song OR cross-remixes multiple songs from the Vault.
   */
  async expandDraftOrRemix(options: {
    mode: 'expand-draft' | 'remix-vault';
    draft?: string;
    title?: string;
    lane?: StyleLane | 'all';
    bpm?: number | null;
    musicalKey?: string | null;
  }) {
    await this.ensureSeeded();
    const targetLane: StyleLane =
      options.lane && options.lane !== 'all' ? options.lane : 'futurism-war';
    const rawDraftLines = (options.draft || '')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('['));

    if (options.mode === 'remix-vault') {
      const vaultSongs = await this.db.select().from(lyrics).all();
      const picked = shuffleArray(vaultSongs).slice(0, 3);
      const extractSection = (content: string, tag: string) => {
        const re = new RegExp(`\\[${tag}\\]([\\s\\S]*?)(?=\\n\\[|$)`, 'i');
        const m = content.match(re);
        return m ? m[1].trim() : '';
      };

      const hookSrc = picked[0] ? extractSection(picked[0].content, 'HOOK') : '';
      const v1Src = picked[1] ? extractSection(picked[1].content, 'VERSE') : '';
      const v2Src = picked[2] ? extractSection(picked[2].content, 'HOOK') : '';

      const fallback = await this.generateLyrics({ lane: targetLane, structure: 'full-song', bpm: options.bpm, musicalKey: options.musicalKey });
      const hookBody = hookSrc || extractSection(fallback.content, 'HOOK');
      const v1Body = v1Src || extractSection(fallback.content, 'VERSE');
      const v2Body = v2Src ? v2Src.split('\n').slice(0, 4).join('\n') : extractSection(fallback.content, 'OUTRO');

      return {
        title: options.title?.trim() || `${picked[0]?.title || 'VAULT'} × REMIX`,
        lane: targetLane,
        bpm: options.bpm ?? null,
        musicalKey: options.musicalKey ?? null,
        content: [
          `[HOOK]\n${hookBody}`,
          `[VERSE 1]\n${v1Body}`,
          `[VERSE 2 — VAULT SWITCH]\n${v2Body}`,
          `[OUTRO]\nHa...\n${(v2Body.split('\n')[0] || 'BIGTROUPER')}\n(${pickRandom(picked)?.title || 'Archive'})`,
        ].join('\n\n'),
        sourceTitles: picked.map((s) => s.title),
      };
    }

    // Expand draft mode: keep the user's draft lines as the centerpiece anchor + weave dictionary/vault bars around matching keywords
    const keywords = rawDraftLines.join(' ');
    const verse1Gen = await this.generateLyrics({
      lane: targetLane,
      structure: 'verse-only',
      seedWords: keywords,
      bpm: options.bpm,
      musicalKey: options.musicalKey,
    });
    const verse2Gen = await this.generateLyrics({
      lane: options.lane && options.lane !== 'all' ? options.lane : 'empire-legacy',
      structure: 'hook-verse',
      seedWords: keywords,
      bpm: options.bpm,
      musicalKey: options.musicalKey,
    });
    const v2Clean = verse2Gen.content.replace(/^\[HOOK\]\n?/i, '').replace(/\[VERSE\]/i, '').trim();

    const hookAnchor =
      rawDraftLines.length > 0
        ? `[HOOK — DRAFT CORE]\n${rawDraftLines.slice(0, 4).join('\n')}`
        : verse2Gen.content.split('\n\n')[0];

    const v1Block = verse1Gen.content.startsWith('[VERSE]') ? verse1Gen.content.replace('[VERSE]', '[VERSE 1]') : `[VERSE 1]\n${verse1Gen.content}`;
    const tailAnchor = rawDraftLines.length > 4 ? rawDraftLines.slice(4).join('\n') : rawDraftLines[rawDraftLines.length - 1] || 'BIGTROUPER';

    return {
      title: options.title?.trim() || `${TITLE_PREFIXES[targetLane][0]} (EXPANDED)`,
      lane: targetLane,
      bpm: options.bpm ?? null,
      musicalKey: options.musicalKey ?? null,
      content: [
        `[INTRO]\nHa...\n${tailAnchor}`,
        hookAnchor,
        v1Block,
        hookAnchor.replace('[HOOK — DRAFT CORE]', '[CHORUS]'),
        `[VERSE 2]\n${v2Clean.split('\n').slice(0, 6).join('\n')}`,
        `[OUTRO]\n${tailAnchor}\nGone.`,
      ].join('\n\n'),
      sourceTitles: [],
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
