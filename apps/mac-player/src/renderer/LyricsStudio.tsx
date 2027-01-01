import React, { useState, useEffect, useCallback } from 'react';
import { SparklesIcon, CopyIcon, TrashIcon, PlusIcon, CheckIcon, PlayIcon, MicIcon } from './Icons';

export interface SongSummary {
  id: string;
  title: string;
  artist?: string;
  album?: string;
  duration?: number;
  filePath: string;
  bpm?: number | null;
  musicalKey?: string | null;
  isBeat?: boolean;
}

export interface LyricRecord {
  id: string;
  title: string;
  content: string;
  lane: string;
  bpm?: number | null;
  musicalKey?: string | null;
  tags?: string[];
  songId?: string | null;
  attachedSong?: SongSummary | null;
  updatedAt: string | number | Date;
}

export interface DictionaryEntry {
  id: string;
  category: 'hook_line' | 'verse_line' | 'adlib' | 'echo_word';
  lane: string;
  text: string;
  rhymeGroup: string;
  syllables?: number | null;
  isActive: boolean;
}

export interface BeatSuggestion {
  title: string;
  lane: string;
  content: string;
  reason: string;
  bpm?: number | null;
}

interface LyricsStudioProps {
  songs: SongSummary[];
  selectedSong?: SongSummary | null;
  compact?: boolean;
  initialSongId?: string | null;
  onOpenFullStudio?: (songId?: string | null) => void;
  onPlaySong?: (song: SongSummary) => void;
  onLyricsChanged?: () => void;
}

const LANES = [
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

const STRUCTURES = [
  { id: 'hook-verse', label: 'Hook + Verse' },
  { id: 'full-song', label: 'Full Song' },
  { id: 'hook-only', label: 'Hook Only' },
  { id: 'verse-only', label: 'Verse Only' },
] as const;

export const LyricsStudio: React.FC<LyricsStudioProps> = ({
  songs,
  selectedSong,
  compact = false,
  initialSongId = null,
  onOpenFullStudio,
  onPlaySong,
  onLyricsChanged,
}) => {
  const [tab, setTab] = useState<'editor' | 'dictionary' | 'suggest'>('editor');
  const [savedLyrics, setSavedLyrics] = useState<LyricRecord[]>([]);
  const [dictionary, setDictionary] = useState<DictionaryEntry[]>([]);

  // Active editor state
  const [activeId, setActiveId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [lane, setLane] = useState<string>('dark-carti');
  const [structure, setStructure] = useState<'hook-verse' | 'full-song' | 'hook-only' | 'verse-only'>('hook-verse');
  const [bpm, setBpm] = useState<string>('');
  const [musicalKey, setMusicalKey] = useState<string>('');
  const [attachedSongId, setAttachedSongId] = useState<string>(initialSongId || selectedSong?.id || '');
  const [seedWords, setSeedWords] = useState('');

  // Status / feedback
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Beat suggestions state
  const [suggestions, setSuggestions] = useState<BeatSuggestion[]>([]);
  const [aiShareSnippet, setAiShareSnippet] = useState<string>('');
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  // Dictionary add form
  const [newEntryText, setNewEntryText] = useState('');
  const [newEntryCategory, setNewEntryCategory] = useState<'hook_line' | 'verse_line' | 'adlib' | 'echo_word'>('hook_line');
  const [newEntryLane, setNewEntryLane] = useState<string>('dark-carti');
  const [newEntryRhymeGroup, setNewEntryRhymeGroup] = useState<string>('one');

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 2400);
  };

  const loadLyrics = useCallback(async () => {
    try {
      const list = await window.vibba.getLyrics(compact && selectedSong ? selectedSong.id : undefined);
      setSavedLyrics(list);
      return list as LyricRecord[];
    } catch (err) {
      console.error('Failed to load lyrics:', err);
      return [];
    }
  }, [compact, selectedSong]);

  const loadDictionary = useCallback(async () => {
    try {
      const list = await window.vibba.getStyleDictionary();
      setDictionary(list);
    } catch (err) {
      console.error('Failed to load style dictionary:', err);
    }
  }, []);

  useEffect(() => {
    loadLyrics();
    if (!compact) {
      loadDictionary();
    }
  }, [loadLyrics, loadDictionary, compact]);

  // Sync attached song when parent selects or plays a beat
  useEffect(() => {
    const targetId = initialSongId || selectedSong?.id;
    if (!targetId) return;

    setAttachedSongId(targetId);
    const matchedSong = songs.find((s) => s.id === targetId) || selectedSong;
    if (matchedSong?.bpm) setBpm(String(matchedSong.bpm));
    if (matchedSong?.musicalKey) setMusicalKey(matchedSong.musicalKey);

    // Auto-load latest lyric attached to this beat if editor is currently clean
    window.vibba.getLyrics(targetId).then((list) => {
      if (list.length > 0 && (!content.trim() || compact)) {
        const latest = list[0];
        setActiveId(latest.id);
        setTitle(latest.title);
        setContent(latest.content);
        setLane(latest.lane || 'dark-carti');
        setBpm(latest.bpm ? String(latest.bpm) : matchedSong?.bpm ? String(matchedSong.bpm) : '');
        setMusicalKey(latest.musicalKey || matchedSong?.musicalKey || '');
      } else if (compact && list.length === 0) {
        setActiveId(undefined);
        setTitle(matchedSong ? `${matchedSong.title} (Draft)` : '');
        setContent('');
      }
    });
  }, [initialSongId, selectedSong?.id]);

  const handleRandomize = async (overrideStructure?: 'hook-verse' | 'full-song' | 'hook-only' | 'verse-only') => {
    setIsGenerating(true);
    try {
      const result = await window.vibba.generateLyrics({
        lane,
        structure: overrideStructure || structure,
        bpm: bpm ? parseInt(bpm, 10) : null,
        musicalKey: musicalKey || null,
        seedWords,
      });

      if (overrideStructure === 'hook-only' && content.trim()) {
        // Replace only [HOOK] block or prepend if missing
        const hookBlock = result.content.trim();
        if (content.includes('[HOOK]')) {
          setContent(content.replace(/\[HOOK\][\s\S]*?(?=\n\[|$)/, hookBlock));
        } else {
          setContent(`${hookBlock}\n\n${content}`);
        }
      } else if (overrideStructure === 'verse-only' && content.trim()) {
        const verseBlock = result.content.trim();
        if (content.includes('[VERSE]')) {
          setContent(content.replace(/\[VERSE\][\s\S]*?(?=\n\[|$)/, verseBlock));
        } else {
          setContent(`${content}\n\n${verseBlock}`);
        }
      } else {
        setActiveId(undefined);
        setTitle(result.title);
        setContent(result.content);
      }
      flashStatus('Randomized from style dictionary');
    } catch (err: any) {
      alert(`Failed to generate lyrics: ${err.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!content.trim()) {
      flashStatus('Write or randomize lyrics first');
      return;
    }
    setIsSaving(true);
    try {
      const saved = await window.vibba.saveLyric({
        id: activeId,
        title: title.trim() || 'Untitled Hook',
        content,
        lane: lane === 'all' ? 'dark-carti' : lane,
        bpm: bpm ? parseInt(bpm, 10) : null,
        musicalKey: musicalKey.trim() || null,
        songId: attachedSongId || null,
      });
      setActiveId(saved.id);
      setTitle(saved.title);
      await loadLyrics();
      onLyricsChanged?.();
      flashStatus(attachedSongId ? 'Saved & attached to beat' : 'Saved to vault');
    } catch (err: any) {
      alert(`Failed to save lyric: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleNewDraft = () => {
    setActiveId(undefined);
    setTitle('');
    setContent('');
    flashStatus('Fresh draft ready');
  };

  const handleLoadLyric = (item: LyricRecord) => {
    setActiveId(item.id);
    setTitle(item.title);
    setContent(item.content);
    setLane(item.lane || 'dark-carti');
    setBpm(item.bpm ? String(item.bpm) : '');
    setMusicalKey(item.musicalKey || '');
    setAttachedSongId(item.songId || '');
    setTab('editor');
  };

  const handleDeleteLyric = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await window.vibba.deleteLyric(id);
    if (activeId === id) {
      setActiveId(undefined);
      setTitle('');
      setContent('');
    }
    await loadLyrics();
    onLyricsChanged?.();
    flashStatus('Deleted draft');
  };

  const handleCopy = async (textToCopy = content) => {
    if (!textToCopy.trim()) return;
    await navigator.clipboard.writeText(textToCopy);
    flashStatus('Copied to clipboard');
  };

  const handleSuggestForBeat = async (targetSongId?: string) => {
    const id = targetSongId || attachedSongId || selectedSong?.id;
    if (!id) {
      flashStatus('Select or play a beat first');
      return;
    }
    setLoadingSuggestions(true);
    try {
      const res = await window.vibba.suggestLyricsForBeat(id);
      setSuggestions(res.recommendations || []);
      setAiShareSnippet(res.aiShareSnippet || '');
      if (!compact) setTab('suggest');
      if (compact && res.recommendations?.length > 0) {
        setActiveId(undefined);
        setTitle(res.recommendations[0].title);
        setContent(res.recommendations[0].content);
        setLane(res.recommendations[0].lane);
        flashStatus(`Matched ${res.recommendations[0].lane} for beat`);
      }
    } catch (err: any) {
      alert(`Could not analyze beat: ${err.message}`);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const handleAddDictionaryEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntryText.trim()) return;
    await window.vibba.addStyleDictionaryEntry({
      category: newEntryCategory,
      lane: newEntryLane,
      text: newEntryText.trim(),
      rhymeGroup: newEntryRhymeGroup.trim() || 'custom',
    });
    setNewEntryText('');
    await loadDictionary();
    flashStatus('Added to style dictionary');
  };

  // Compact sidebar mode — embedded directly under the active beat/song
  if (compact) {
    return (
      <div className="vibba-squircle" style={{
        background: '#141414',
        border: '1px solid rgba(255,255,255,0.09)',
        borderRadius: '14px',
        padding: '14px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: '600', color: '#fff' }}>
            <MicIcon size={15} color="#24CF5F" />
            <span>Lyrics Studio</span>
          </div>
          {onOpenFullStudio && (
            <button
              onClick={() => onOpenFullStudio(attachedSongId || selectedSong?.id)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#24CF5F',
                fontSize: '12px',
                cursor: 'pointer',
                fontWeight: '600',
              }}
            >
              Full Studio →
            </button>
          )}
        </div>

        <select
          value={lane}
          onChange={(e) => setLane(e.target.value)}
          style={{
            width: '100%',
            padding: '8px 10px',
            background: '#0c0c0c',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '10px',
            color: '#fff',
            fontSize: '12px',
            outline: 'none',
          }}
        >
          {LANES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </select>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            onClick={() => handleRandomize()}
            disabled={isGenerating}
            style={{
              flex: 1,
              padding: '8px 10px',
              background: '#fff',
              color: '#000',
              border: 'none',
              borderRadius: '10px',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
            }}
          >
            <SparklesIcon size={14} color="#000" />
            {isGenerating ? '...' : 'Randomize'}
          </button>
          <button
            onClick={() => handleSuggestForBeat(selectedSong?.id)}
            disabled={loadingSuggestions || !selectedSong}
            style={{
              padding: '8px 10px',
              background: '#1c1c1c',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '10px',
              fontSize: '12px',
              fontWeight: '600',
              cursor: selectedSong ? 'pointer' : 'not-allowed',
              opacity: selectedSong ? 1 : 0.5,
            }}
            title="Match beat keywords & BPM to style lane"
          >
            Match Beat
          </button>
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Hook / Track title..."
          style={{
            width: '100%',
            padding: '8px 10px',
            background: '#0c0c0c',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '10px',
            color: '#fff',
            fontSize: '12px',
            outline: 'none',
          }}
        />

        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Click Randomize or write short bars here..."
          rows={8}
          style={{
            width: '100%',
            padding: '10px',
            background: '#0d0d0d',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '10px',
            color: '#eee',
            fontSize: '12px',
            lineHeight: '1.5',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            resize: 'vertical',
            outline: 'none',
          }}
        />

        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            onClick={handleSave}
            disabled={isSaving}
            style={{
              flex: 1,
              padding: '8px 10px',
              background: '#24CF5F',
              color: '#000',
              border: 'none',
              borderRadius: '10px',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            {isSaving ? 'Saving...' : selectedSong ? 'Save to Beat' : 'Save Draft'}
          </button>
          <button
            onClick={() => handleCopy()}
            style={{
              padding: '8px 10px',
              background: '#1c1c1c',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '10px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
            }}
            title="Copy lyrics for BandLab"
          >
            <CopyIcon size={14} />
          </button>
        </div>

        {statusMessage && (
          <div style={{ fontSize: '11px', color: '#24CF5F', textAlign: 'center' }}>{statusMessage}</div>
        )}
      </div>
    );
  }

  const filteredSaved = savedLyrics.filter((item) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.content.toLowerCase().includes(q) ||
      item.attachedSong?.title.toLowerCase().includes(q)
    );
  });

  const rhymeGroups = Array.from(new Set(dictionary.map((d) => d.rhymeGroup))).sort();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', height: '100%' }}>
      {/* Top Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: '600', margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <SparklesIcon size={22} color="#24CF5F" />
            Lyrics Studio
          </h1>
          <p style={{ color: '#888', fontSize: '13px', marginTop: '4px' }}>
            Randomize rhyme-locked hooks from your style dictionary, edit, and attach to beats.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {statusMessage && (
            <span style={{
              fontSize: '12px',
              color: '#24CF5F',
              background: 'rgba(36,207,95,0.12)',
              padding: '6px 12px',
              borderRadius: '999px',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
            }}>
              <CheckIcon size={13} color="#24CF5F" />
              {statusMessage}
            </span>
          )}

          <div style={{ display: 'flex', gap: '4px', padding: '3px', background: '#0f0f0f', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)' }}>
          {(['editor', 'suggest', 'dictionary'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                padding: '7px 14px',
                background: tab === t ? '#242424' : 'transparent',
                border: tab === t ? '1px solid rgba(255,255,255,0.12)' : '1px solid transparent',
                borderRadius: '9px',
                color: '#fff',
                fontSize: '12.5px',
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              {t === 'editor' ? 'Generator & Editor' : t === 'suggest' ? 'Beat Suggestions' : `Style Dictionary (${dictionary.length})`}
            </button>
          ))}
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: '20px', flex: 1, minHeight: 0 }}>
        {/* Left Sidebar: Saved Lyrics Vault */}
        <div className="vibba-squircle" style={{
          background: '#111111',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '16px',
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          minHeight: 0,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: '600', color: '#ccc' }}>
              Saved Drafts ({savedLyrics.length})
            </span>
            <button
              onClick={handleNewDraft}
              style={{
                padding: '5px 10px',
                background: '#1b1b1b',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '9px',
                color: '#fff',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <PlusIcon size={13} />
              New
            </button>
          </div>

          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter drafts or beats..."
            style={{
              width: '100%',
              padding: '8px 11px',
              background: '#0a0a0a',
              border: '1px solid rgba(255,255,255,0.09)',
              borderRadius: '10px',
              color: '#fff',
              fontSize: '12px',
              outline: 'none',
            }}
          />

          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {filteredSaved.length === 0 ? (
              <div style={{ color: '#666', fontSize: '12px', textAlign: 'center', padding: '24px 8px' }}>
                No saved lyrics yet. Hit Randomize and Save.
              </div>
            ) : (
              filteredSaved.map((item) => (
                <div
                  key={item.id}
                  className="vibba-squircle"
                  onClick={() => handleLoadLyric(item)}
                  style={{
                    padding: '10px 11px',
                    background: activeId === item.id ? '#1e1e1e' : '#181818',
                    border: activeId === item.id ? '1px solid #24CF5F' : '1px solid rgba(255,255,255,0.06)',
                    borderRadius: '12px',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <span style={{
                      fontSize: '13px',
                      fontWeight: '600',
                      color: '#fff',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}>
                      {item.title}
                    </span>
                    <button
                      onClick={(e) => handleDeleteLyric(item.id, e)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#666',
                        cursor: 'pointer',
                        padding: '2px',
                      }}
                      title="Delete draft"
                    >
                      <TrashIcon size={13} />
                    </button>
                  </div>
                  <div style={{ fontSize: '11px', color: '#888', marginTop: '4px' }}>
                    {LANES.find((l) => l.id === item.lane)?.label || item.lane}
                    {item.bpm ? ` · ${item.bpm} BPM` : ''}
                  </div>
                  {item.attachedSong && (
                    <div style={{
                      fontSize: '11px',
                      color: '#24CF5F',
                      marginTop: '4px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}>
                      Beat: {item.attachedSong.title}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Panel: Generator / Beat Suggestions / Style Dictionary */}
        <div className="vibba-squircle" style={{
          background: '#111111',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '16px',
          padding: '20px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}>
          {tab === 'editor' && (
            <>
              {/* Lane Pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {LANES.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => setLane(l.id)}
                    style={{
                      padding: '6px 13px',
                      borderRadius: '10px',
                      border: lane === l.id ? '1px solid #24CF5F' : '1px solid rgba(255,255,255,0.09)',
                      background: lane === l.id ? 'rgba(36,207,95,0.16)' : '#181818',
                      color: lane === l.id ? '#24CF5F' : '#ccc',
                      fontSize: '12px',
                      fontWeight: '600',
                      cursor: 'pointer',
                    }}
                  >
                    {l.label}
                  </button>
                ))}
              </div>

              {/* Randomizer Controls */}
              <div className="vibba-squircle" style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '10px',
                alignItems: 'center',
                background: '#0d0d0d',
                padding: '12px',
                borderRadius: '14px',
                border: '1px solid rgba(255,255,255,0.08)',
              }}>
                <select
                  value={structure}
                  onChange={(e) => setStructure(e.target.value as any)}
                  style={{
                    padding: '8px 12px',
                    background: '#181818',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '13px',
                  }}
                >
                  {STRUCTURES.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>

                <input
                  type="text"
                  value={seedWords}
                  onChange={(e) => setSeedWords(e.target.value)}
                  placeholder="Optional keywords (e.g. black roves, chrome, storm)..."
                  style={{
                    flex: 1,
                    minWidth: '180px',
                    padding: '8px 12px',
                    background: '#181818',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />

                <button
                  onClick={() => handleRandomize()}
                  disabled={isGenerating}
                  style={{
                    padding: '9px 18px',
                    background: '#fff',
                    color: '#000',
                    border: 'none',
                    borderRadius: '10px',
                    fontSize: '13px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <SparklesIcon size={15} color="#000" />
                  {isGenerating ? 'Rolling...' : 'Randomize'}
                </button>

                <button
                  onClick={() => handleRandomize('hook-only')}
                  style={{
                    padding: '9px 13px',
                    background: '#1a1a1a',
                    color: '#fff',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    fontWeight: '600',
                    cursor: 'pointer',
                  }}
                >
                  Re-roll Hook
                </button>

                <button
                  onClick={() => handleRandomize('verse-only')}
                  style={{
                    padding: '9px 13px',
                    background: '#1a1a1a',
                    color: '#fff',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    fontWeight: '600',
                    cursor: 'pointer',
                  }}
                >
                  Re-roll Verse
                </button>
              </div>

              {/* Metadata + Beat Attachment Row */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 90px 100px 1.6fr', gap: '10px' }}>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Song Title (e.g. BLACK ROVES)"
                  style={{
                    padding: '10px 12px',
                    background: '#0a0a0a',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '14px',
                    fontWeight: '600',
                    outline: 'none',
                  }}
                />
                <input
                  type="number"
                  value={bpm}
                  onChange={(e) => setBpm(e.target.value)}
                  placeholder="BPM"
                  style={{
                    padding: '10px 12px',
                    background: '#0a0a0a',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
                <input
                  type="text"
                  value={musicalKey}
                  onChange={(e) => setMusicalKey(e.target.value)}
                  placeholder="Key (Dm)"
                  style={{
                    padding: '10px 12px',
                    background: '#0a0a0a',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
                <select
                  value={attachedSongId}
                  onChange={(e) => setAttachedSongId(e.target.value)}
                  style={{
                    padding: '10px 12px',
                    background: '#0a0a0a',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: attachedSongId ? '#24CF5F' : '#aaa',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                >
                  <option value="">Attach to Beat / Song (optional)</option>
                  {songs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Main Lyrics Editor */}
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={'[HOOK]\nCup stay purple and pink\nStay in my Bentley, I\'m rich (what)...'}
                style={{
                  flex: 1,
                  minHeight: '300px',
                  width: '100%',
                  padding: '16px',
                  background: '#0a0a0a',
                  border: '1px solid rgba(255,255,255,0.09)',
                  borderRadius: '14px',
                  color: '#f5f5f5',
                  fontSize: '14px',
                  lineHeight: '1.65',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  outline: 'none',
                  resize: 'vertical',
                }}
              />

              {/* Bottom Actions */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {attachedSongId && onPlaySong && (
                    <button
                      onClick={() => {
                        const target = songs.find((s) => s.id === attachedSongId);
                        if (target) onPlaySong(target);
                      }}
                      style={{
                        padding: '9px 15px',
                        background: '#1a1a1a',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '11px',
                        color: '#fff',
                        fontSize: '13px',
                        fontWeight: '600',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <PlayIcon size={14} />
                      Play Beat
                    </button>
                  )}
                  {attachedSongId && (
                    <button
                      onClick={() => handleSuggestForBeat(attachedSongId)}
                      disabled={loadingSuggestions}
                      style={{
                        padding: '9px 15px',
                        background: '#1a1a1a',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '11px',
                        color: '#fff',
                        fontSize: '13px',
                        fontWeight: '600',
                        cursor: 'pointer',
                      }}
                    >
                      {loadingSuggestions ? 'Analyzing Beat...' : 'Suggest Lyrics for Beat'}
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={() => handleCopy()}
                    style={{
                      padding: '10px 16px',
                      background: '#1a1a1a',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '11px',
                      color: '#fff',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <CopyIcon size={15} />
                    Copy for BandLab
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={isSaving}
                    style={{
                      padding: '10px 22px',
                      background: '#24CF5F',
                      border: 'none',
                      borderRadius: '11px',
                      color: '#000',
                      fontSize: '13px',
                      fontWeight: '700',
                      cursor: 'pointer',
                    }}
                  >
                    {isSaving ? 'Saving...' : activeId ? 'Update Draft' : 'Save Lyric'}
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'suggest' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <select
                  value={attachedSongId}
                  onChange={(e) => setAttachedSongId(e.target.value)}
                  style={{
                    flex: 1,
                    padding: '10px 12px',
                    background: '#0a0a0a',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '11px',
                    color: '#fff',
                    fontSize: '13px',
                  }}
                >
                  <option value="">Choose a beat from your library...</option>
                  {songs.map((s) => (
                    <option key={s.id} value={s.id}>{s.title}</option>
                  ))}
                </select>
                <button
                  onClick={() => handleSuggestForBeat(attachedSongId)}
                  disabled={!attachedSongId || loadingSuggestions}
                  style={{
                    padding: '10px 18px',
                    background: '#24CF5F',
                    border: 'none',
                    borderRadius: '11px',
                    color: '#000',
                    fontSize: '13px',
                    fontWeight: '700',
                    cursor: attachedSongId ? 'pointer' : 'not-allowed',
                  }}
                >
                  {loadingSuggestions ? 'Analyzing...' : 'Analyze & Suggest'}
                </button>
              </div>

              {aiShareSnippet && (
                <div className="vibba-squircle" style={{
                  background: '#0d0d0d',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '14px',
                  padding: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                }}>
                  <pre style={{ margin: 0, fontSize: '12px', color: '#aaa', whiteSpace: 'pre-wrap' }}>{aiShareSnippet}</pre>
                  <button
                    onClick={() => handleCopy(aiShareSnippet)}
                    style={{
                      padding: '8px 13px',
                      background: '#1a1a1a',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '10px',
                      color: '#fff',
                      fontSize: '12px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    Copy Beat Info
                  </button>
                </div>
              )}

              {suggestions.length === 0 ? (
                <div style={{ color: '#666', fontSize: '13px', textAlign: 'center', padding: '40px 20px' }}>
                  Pick any beat and click <strong>Analyze & Suggest</strong> to generate 3 rhyme-locked lyric fits.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
                  {suggestions.map((sug, idx) => (
                    <div
                      key={idx}
                      className="vibba-squircle"
                      style={{
                        background: '#181818',
                        border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: '16px',
                        padding: '15px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '14px', fontWeight: '700', color: '#fff' }}>{sug.title}</div>
                        <div style={{ fontSize: '11px', color: '#24CF5F', marginTop: '2px' }}>
                          {LANES.find((l) => l.id === sug.lane)?.label || sug.lane}
                        </div>
                        <div style={{ fontSize: '11px', color: '#888', marginTop: '4px' }}>{sug.reason}</div>
                      </div>
                      <pre style={{
                        margin: 0,
                        flex: 1,
                        padding: '11px',
                        background: '#0d0d0d',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#ddd',
                        whiteSpace: 'pre-wrap',
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      }}>
                        {sug.content}
                      </pre>
                      <button
                        onClick={() => {
                          setActiveId(undefined);
                          setTitle(sug.title);
                          setContent(sug.content);
                          setLane(sug.lane);
                          setTab('editor');
                          flashStatus('Loaded suggestion into editor');
                        }}
                        style={{
                          padding: '9px 14px',
                          background: '#fff',
                          color: '#000',
                          border: 'none',
                          borderRadius: '10px',
                          fontSize: '12px',
                          fontWeight: '700',
                          cursor: 'pointer',
                        }}
                      >
                        Use in Editor
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'dictionary' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <form
                onSubmit={handleAddDictionaryEntry}
                className="vibba-squircle"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 120px 140px 100px auto',
                  gap: '8px',
                  background: '#0d0d0d',
                  padding: '12px',
                  borderRadius: '14px',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <input
                  type="text"
                  value={newEntryText}
                  onChange={(e) => setNewEntryText(e.target.value)}
                  placeholder="Add your own line, flex, or ad-lib..."
                  style={{
                    padding: '8px 11px',
                    background: '#181818',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
                <select
                  value={newEntryCategory}
                  onChange={(e) => setNewEntryCategory(e.target.value as any)}
                  style={{
                    padding: '8px 10px',
                    background: '#181818',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                >
                  <option value="hook_line">Hook Line</option>
                  <option value="verse_line">Verse Line</option>
                  <option value="adlib">Ad-lib</option>
                  <option value="echo_word">Echo Word</option>
                </select>
                <select
                  value={newEntryLane}
                  onChange={(e) => setNewEntryLane(e.target.value)}
                  style={{
                    padding: '8px 10px',
                    background: '#181818',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                >
                  {LANES.filter((l) => l.id !== 'all').map((l) => (
                    <option key={l.id} value={l.id}>{l.label}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newEntryRhymeGroup}
                  onChange={(e) => setNewEntryRhymeGroup(e.target.value)}
                  list="rhyme-groups-list"
                  placeholder="Rhyme (ink)"
                  style={{
                    padding: '8px 10px',
                    background: '#181818',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <datalist id="rhyme-groups-list">
                  {rhymeGroups.map((g) => (
                    <option key={g} value={g} />
                  ))}
                </datalist>
                <button
                  type="submit"
                  style={{
                    padding: '8px 15px',
                    background: '#24CF5F',
                    border: 'none',
                    borderRadius: '10px',
                    color: '#000',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  Add
                </button>
              </form>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {dictionary.map((entry) => (
                  <div
                    key={entry.id}
                    className="vibba-squircle"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      padding: '10px 13px',
                      background: '#151515',
                      border: '1px solid rgba(255,255,255,0.06)',
                      borderRadius: '12px',
                      opacity: entry.isActive ? 1 : 0.45,
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '13px', color: '#fff', fontWeight: '500' }}>{entry.text}</div>
                      <div style={{ fontSize: '11px', color: '#888', marginTop: '2px' }}>
                        {entry.category} · {entry.lane} · rhyme: <span style={{ color: '#24CF5F' }}>-{entry.rhymeGroup}</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        onClick={async () => {
                          await window.vibba.toggleStyleDictionaryEntry(entry.id);
                          await loadDictionary();
                        }}
                        style={{
                          padding: '5px 11px',
                          background: entry.isActive ? '#1e1e1e' : '#252525',
                          border: '1px solid rgba(255,255,255,0.09)',
                          borderRadius: '8px',
                          color: '#fff',
                          fontSize: '11px',
                          fontWeight: '600',
                          cursor: 'pointer',
                        }}
                      >
                        {entry.isActive ? 'Active' : 'Muted'}
                      </button>
                      <button
                        onClick={async () => {
                          await window.vibba.deleteStyleDictionaryEntry(entry.id);
                          await loadDictionary();
                        }}
                        style={{
                          padding: '5px 9px',
                          background: '#1a1a1a',
                          border: '1px solid rgba(255,255,255,0.08)',
                          borderRadius: '8px',
                          color: '#888',
                          cursor: 'pointer',
                        }}
                      >
                        <TrashIcon size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LyricsStudio;
