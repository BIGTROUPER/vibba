import React, { useState, useEffect, useRef } from 'react';
import { Howl } from 'howler';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import vibbaLogoUrl from '../assets/vibba.svg';
import LoadingScreen from './LoadingScreen';
import {
  ShuffleIcon,
  RepeatIcon,
  RepeatOneIcon,
  SkipBackIcon,
  SkipForwardIcon,
  PlayIcon,
  PauseIcon,
  PlusIcon,
  ListIcon,
  HeartIcon,
  GridIcon,
  MoreIcon,
  DownloadIcon,
  MicIcon,
  CopyIcon,
} from './Icons';

import DownloadsView from './DownloadsView';
import LyricsStudio from './LyricsStudio';
import RecordingStudio from './RecordingStudio';
import { MediaImage } from './MediaImage';


interface Song {
  id: string;
  title: string;
  artist?: string;
  album?: string;
  duration?: number;
  filePath: string;
  coverArt?: string;
  bpm?: number | null;
  musicalKey?: string | null;
}

type RepeatMode = 'off' | 'all' | 'one';

interface SongRowProps {
  song: Song;
  index: number;
  currentSong: Song | null;
  isPlaying: boolean;
  isSelected?: boolean;
  favorites: Song[];
  songMenuOpen: string | null;
  windowWidth: number;
  onRowClick: (song: Song, index: number, e: React.MouseEvent) => void;
  formatDuration: (seconds?: number) => string;
  handleToggleFavoriteClick: (songId: string, event?: React.MouseEvent) => void;
  setSongMenuOpen: (id: string | null) => void;
  handleRevealInFinder: (filePath: string, e: React.MouseEvent) => void;
  lyricsCount?: number;
  onOpenLyricsStudio?: (song: Song, e?: React.MouseEvent) => void;
  onOpenRecordingStudio?: (song: Song, e?: React.MouseEvent) => void;
  onRemoveFromPlaylist?: (songId: string, e: React.MouseEvent) => void;
  dragHandle?: React.ReactNode;
}

type SortableSongItemProps = SongRowProps;

const SongRow: React.FC<SongRowProps> = ({
  song,
  index,
  currentSong,
  isPlaying,
  isSelected = false,
  favorites,
  songMenuOpen,
  windowWidth,
  onRowClick,
  formatDuration,
  handleToggleFavoriteClick,
  setSongMenuOpen,
  handleRevealInFinder,
  lyricsCount = 0,
  onOpenLyricsStudio,
  onOpenRecordingStudio,
  onRemoveFromPlaylist,
  dragHandle
}) => {
  const isNowPlaying = currentSong?.id === song.id;

  return (
      <div
        data-song-id={song.id}
        className="song-row-item vibba-squircle"
        onClick={(e) => onRowClick(song, index, e)}
        style={{
          padding: '11px 15px',
          background: isSelected ? 'rgba(36, 207, 95, 0.14)' : isNowPlaying ? '#17171c' : 'transparent',
          border: isSelected ? '1px solid rgba(36, 207, 95, 0.55)' : '1px solid transparent',
          borderRadius: '13px',
          cursor: 'pointer',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          transition: 'background 0.15s, border-color 0.15s',
          gap: '12px',
        }}
        onMouseEnter={(e) => {
          if (!isNowPlaying && !isSelected) {
            e.currentTarget.style.background = '#15151a';
          }
        }}
        onMouseLeave={(e) => {
          if (!isNowPlaying && !isSelected) {
            e.currentTarget.style.background = 'transparent';
          }
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
          {dragHandle}

          <div style={{
            width: '40px',
            height: '40px',
            background: '#1c1c22',
            borderRadius: '9px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            position: 'relative',
            overflow: 'hidden',
          }}>
          <MediaImage 
            src={song.coverArt} 
            alt={song.title} 
            iconSize={18}
          />



          
          {isNowPlaying && (
            <div style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(0,0,0,0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
            }}>
              {isPlaying ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
            </div>
          )}
        </div>

        <div style={{ minWidth: 0, flex: 1, overflow: 'hidden' }}>
          <div
            title={song.title}
            style={{
              fontWeight: '500',
              fontSize: '14px',
              color: '#fff',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              marginBottom: '2px',
            }}
          >
            {song.title}
          </div>
          <div
            title={`${song.artist || 'Unknown Artist'}${song.album ? ` • ${song.album}` : ''}`}
            style={{
              fontSize: '13px',
              color: '#888',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {song.artist || 'Unknown Artist'} {song.album && `• ${song.album}`}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: windowWidth < 768 ? '4px' : '8px', flexShrink: 0 }}>
        {lyricsCount > 0 && onOpenLyricsStudio && (
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => onOpenLyricsStudio(song, e)}
            style={{
              padding: '3px 8px',
              background: 'rgba(36,207,95,0.14)',
              border: '1px solid rgba(36,207,95,0.4)',
              borderRadius: '999px',
              color: '#24CF5F',
              fontSize: '11px',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
            title="View attached lyrics in Lyrics Studio"
          >
            <MicIcon size={11} color="#24CF5F" />
            {lyricsCount}
          </button>
        )}
        <span style={{
          fontSize: '13px',
          color: '#888',
          minWidth: '45px',
          textAlign: 'right',
          display: windowWidth < 480 ? 'none' : 'block'
        }}>{formatDuration(song.duration)}</span>
        
        <button
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            handleToggleFavoriteClick(song.id, e);
          }}
          style={{
            background: 'none',
            border: 'none',
            color: '#888',
            cursor: 'pointer',
            padding: '4px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <HeartIcon
            size={18}
            filled={favorites.some(f => f.id === song.id)}
          />
        </button>

        <div style={{ position: 'relative' }}>
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setSongMenuOpen(songMenuOpen === song.id ? null : song.id);
            }}
            style={{
              background: 'none',
              border: 'none',
              color: '#888',
              cursor: 'pointer',
              padding: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <MoreIcon size={18} />
          </button>
          
          {songMenuOpen === song.id && (
            <div className="vibba-squircle" style={{
              position: 'absolute',
              right: 0,
              top: '100%',
              marginTop: '6px',
              background: '#16161b',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '12px',
              padding: '5px',
              minWidth: '188px',
              zIndex: 1000,
              boxShadow: '0 14px 36px rgba(0,0,0,0.72)',
            }}>
              {onOpenRecordingStudio && (
                <button
                  onClick={(e) => onOpenRecordingStudio(song, e)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    background: 'transparent',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#ef4444',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: '600',
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = '#23232c'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                >
                  Record on Beat (Studio)
                </button>
              )}
              {onOpenLyricsStudio && (
                <button
                  onClick={(e) => onOpenLyricsStudio(song, e)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    background: 'transparent',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#24CF5F',
                    cursor: 'pointer',
                    fontSize: '13px',
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = '#222'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                >
                  Open in Lyrics Studio
                </button>
              )}
              {onRemoveFromPlaylist && (
                <button
                  onClick={(e) => onRemoveFromPlaylist(song.id, e)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: 'transparent',
                    border: 'none',
                    borderRadius: '4px',
                    color: '#e57373',
                    cursor: 'pointer',
                    fontSize: '13px',
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = '#222'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                >
                  Remove from Playlist
                </button>
              )}
              <button
                onClick={(e) => handleRevealInFinder(song.filePath, e)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: 'transparent',
                  border: 'none',
                  borderRadius: '4px',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: '13px',
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = '#222'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              >
                Reveal in Finder
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const SortableSongItem: React.FC<SortableSongItemProps> = (props) => {
  const { song } = props;
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: song.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
    opacity: isDragging ? 0.5 : 1,
  };

  const dragHandle = (
    <div 
      data-dnd-handle="1"
      {...attributes}
      {...listeners}
      style={{
        color: '#444',
        cursor: 'grab',
        fontSize: '18px',
        display: 'flex',
        alignItems: 'center',
        padding: '4px',
        borderRadius: '4px',
        transition: 'all 0.2s',
      }}
      onMouseEnter={(e) => e.currentTarget.style.color = '#888'}
      onMouseLeave={(e) => e.currentTarget.style.color = '#444'}
      onClick={(e) => e.stopPropagation()}
    >
      ⋮⋮
    </div>
  );

  return (
    <div ref={setNodeRef} style={style}>
      <SongRow {...props} dragHandle={dragHandle} />
    </div>
  );
};

const App: React.FC = () => {
  const [songs, setSongs] = useState<Song[]>([]);
  const [filteredSongs, setFilteredSongs] = useState<Song[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [currentSongIndex, setCurrentSongIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [musicDir, setMusicDir] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState({ current: 0, total: 0, file: '' });
  const [howl, setHowl] = useState<Howl | null>(null);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [isShuffle, setIsShuffle] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showSidebar, setShowSidebar] = useState(false);
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [showPlaylistMenu, setShowPlaylistMenu] = useState(false);
  const [activeTab, setActiveTab] = useState<'library' | 'playlists' | 'favorites' | 'history' | 'downloads'>('library');
  const [updateStatus, setUpdateStatus] = useState<'none' | 'available' | 'ready'>('none');
  const [appVersion, setAppVersion] = useState<string>('');
  const [currentView, setCurrentView] = useState<'songs' | 'favorites' | 'playlists' | 'downloads' | 'studio'>('songs');

  const [favorites, setFavorites] = useState<Song[]>([]);
  const [studioInitialBeat, setStudioInitialBeat] = useState<Song | null>(null);
  const [studioInitialStems, setStudioInitialStems] = useState<Song[] | null>(null);
  const [studioOpenLyrics, setStudioOpenLyrics] = useState<boolean>(true);
  const [selectedSongIds, setSelectedSongIds] = useState<string[]>([]);
  const [lastClickedSongId, setLastClickedSongId] = useState<string | null>(null);
  const [batchPlaylistMenuOpen, setBatchPlaylistMenuOpen] = useState(false);
  const [modalSelectedIds, setModalSelectedIds] = useState<string[]>([]);
  const [modalLastClickedId, setModalLastClickedId] = useState<string | null>(null);
  const [songMarqueeBox, setSongMarqueeBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const songMarqueeRef = useRef<{
    startX: number;
    startY: number;
    additive: boolean;
    baseIds: string[];
    moved: boolean;
  } | null>(null);
  const suppressSongClickRef = useRef(false);
  const [showCreatePlaylistDialog, setShowCreatePlaylistDialog] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistKind, setNewPlaylistKind] = useState<'general' | 'beats'>('general');
  const [newPlaylistCoverArt, setNewPlaylistCoverArt] = useState<string | null>(null);
  const [playlistViewMode, setPlaylistViewMode] = useState<'list' | 'grid'>('grid');
  const [selectedPlaylist, setSelectedPlaylist] = useState<any | null>(null);
  const [playlistSongs, setPlaylistSongs] = useState<Song[]>([]);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  const [scrubberHover, setScrubberHover] = useState(false);
  const [showEditPlaylistDialog, setShowEditPlaylistDialog] = useState(false);
  const [editPlaylistName, setEditPlaylistName] = useState('');
  const [editPlaylistKind, setEditPlaylistKind] = useState<'general' | 'beats'>('general');
  const [editPlaylistCoverArt, setEditPlaylistCoverArt] = useState<string | null>(null);
  const [studioSongId, setStudioSongId] = useState<string | null>(null);
  const [lyricsCountMap, setLyricsCountMap] = useState<Record<string, number>>({});
  const [showAddSongsModal, setShowAddSongsModal] = useState(false);
  const [addSongsSearch, setAddSongsSearch] = useState('');
  const [playlistExportStatus, setPlaylistExportStatus] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [songMenuOpen, setSongMenuOpen] = useState<string | null>(null);
  const progressIntervalRef = useRef<number | null>(null);
  const repeatModeRef = useRef<RepeatMode>(repeatMode);
  const isShuffleRef = useRef(isShuffle);
  const currentSongRef = useRef(currentSong);
  const currentSongIndexRef = useRef(currentSongIndex);
  const filteredSongsRef = useRef(filteredSongs);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setPlaylistSongs((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);
        const newOrder = arrayMove(items, oldIndex, newIndex);

        // Persist the new order
        if (selectedPlaylist) {
          window.vibba.reorderPlaylist(selectedPlaylist.id, newOrder.map(s => s.id));
        }

        return newOrder;
      });
    }
  };

  // Keep refs in sync with state
  useEffect(() => { repeatModeRef.current = repeatMode; }, [repeatMode]);
  useEffect(() => { isShuffleRef.current = isShuffle; }, [isShuffle]);
  useEffect(() => { currentSongRef.current = currentSong; }, [currentSong]);
  useEffect(() => { currentSongIndexRef.current = currentSongIndex; }, [currentSongIndex]);
  useEffect(() => { filteredSongsRef.current = filteredSongs; }, [filteredSongs]);

  // Close song menu when clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      if (songMenuOpen) {
        setSongMenuOpen(null);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [songMenuOpen]);

  useEffect(() => {
    const initialize = async () => {
      await loadConfig();
      await loadSongs();
      await loadPlaylists();
      await loadFavorites();
      await loadLyricsCounts();
      // Short delay to show the loading screen
      setTimeout(() => setIsLoading(false), 1000);
    };
    initialize();

    // Listen for scan progress
    window.vibba.onScanProgress((data) => {
      setScanProgress(data);
    });

    // Listen for library changes
    window.vibba.onLibraryChanged(() => {
      loadSongs();
    });

    // Handle window resize

    const handleResize = () => {
      setWindowWidth(window.innerWidth);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const loadConfig = async () => {
    // App Update Listeners
    window.vibba.getAppVersion().then(setAppVersion);
    window.vibba.onUpdateAvailable(() => setUpdateStatus('available'));
    window.vibba.onUpdateReady(() => setUpdateStatus('ready'));

    const config = await window.vibba.getConfig();
    setMusicDir(config.musicDirectory || null);
  };

  const loadSongs = async () => {
    const loadedSongs = await window.vibba.getSongs();
    setSongs(loadedSongs);
    setFilteredSongs(loadedSongs);
  };

  const loadPlaylists = async () => {
    const loadedPlaylists = await window.vibba.getPlaylists();
    setPlaylists(loadedPlaylists);
  };

  const loadFavorites = async () => {
    const favs = await window.vibba.getFavorites();
    setFavorites(favs);
  };

  const loadLyricsCounts = async () => {
    try {
      const allLyrics = await window.vibba.getLyrics();
      const counts: Record<string, number> = {};
      for (const l of allLyrics) {
        if (l.songId) {
          counts[l.songId] = (counts[l.songId] || 0) + 1;
        }
      }
      setLyricsCountMap(counts);
    } catch (err) {
      console.error('Failed to load lyrics counts:', err);
    }
  };

  const openLyricsForSong = (song?: Song | null, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSongMenuOpen(null);
    if (howl) howl.pause();
    setStudioSongId(song?.id || null);
    setStudioInitialBeat(song || null);
    setStudioInitialStems(null);
    setStudioOpenLyrics(true);
    setCurrentView('studio');
  };

  const openRecordingOnBeat = (song?: Song | null, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSongMenuOpen(null);
    if (howl) {
      howl.pause();
    }
    setStudioSongId(song?.id || null);
    setStudioInitialBeat(song || null);
    setStudioInitialStems(null);
    setStudioOpenLyrics(true);
    setCurrentView('studio');
  };

  const openMultipleInStudio = (pickedSongs: Song[]) => {
    if (pickedSongs.length === 0) return;
    if (howl) howl.pause();
    setStudioSongId(pickedSongs[0].id);
    setStudioInitialBeat(pickedSongs[0]);
    setStudioInitialStems(pickedSongs);
    setStudioOpenLyrics(false);
    setSelectedSongIds([]);
    setCurrentView('studio');
  };

  const getVisibleLibrarySongs = (): Song[] => {
    if (currentView === 'favorites') return favorites;
    if (currentView === 'playlists' && selectedPlaylist) return playlistSongs;
    if (currentView === 'songs') return filteredSongs;
    return [];
  };

  const handleSongRowClick = (song: Song, index: number, e: React.MouseEvent) => {
    if (suppressSongClickRef.current) {
      suppressSongClickRef.current = false;
      return;
    }
    const visibleList = getVisibleLibrarySongs();
    if (e.metaKey || e.ctrlKey) {
      e.stopPropagation();
      setSelectedSongIds((prev) =>
        prev.includes(song.id) ? prev.filter((id) => id !== song.id) : [...prev, song.id]
      );
      setLastClickedSongId(song.id);
      return;
    }
    if (e.shiftKey) {
      e.stopPropagation();
      const anchor = lastClickedSongId || currentSong?.id || selectedSongIds[0];
      const aIdx = visibleList.findIndex((s) => s.id === anchor);
      const bIdx = visibleList.findIndex((s) => s.id === song.id);
      if (aIdx >= 0 && bIdx >= 0) {
        const [lo, hi] = [Math.min(aIdx, bIdx), Math.max(aIdx, bIdx)];
        const rangeIds = visibleList.slice(lo, hi + 1).map((s) => s.id);
        setSelectedSongIds((prev) => Array.from(new Set([...prev, ...rangeIds])));
      } else {
        setSelectedSongIds((prev) => (prev.includes(song.id) ? prev : [...prev, song.id]));
      }
      setLastClickedSongId(song.id);
      return;
    }
    setSelectedSongIds([]);
    setLastClickedSongId(song.id);
    playSong(song, index);
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const m = songMarqueeRef.current;
      const container = mainScrollRef.current;
      if (!m || !container) return;
      const rect = container.getBoundingClientRect();
      const currX = e.clientX - rect.left + container.scrollLeft;
      const currY = e.clientY - rect.top + container.scrollTop;
      if (!m.moved && Math.hypot(currX - m.startX, currY - m.startY) > 6) {
        m.moved = true;
        document.body.classList.add('is-dragging');
        window.getSelection()?.removeAllRanges();
      }
      if (!m.moved) return;

      const left = Math.min(m.startX, currX);
      const top = Math.min(m.startY, currY);
      const width = Math.abs(currX - m.startX);
      const height = Math.abs(currY - m.startY);
      setSongMarqueeBox({ left, top, width, height });

      const vLeft = left - container.scrollLeft + rect.left;
      const vRight = vLeft + width;
      const vTop = top - container.scrollTop + rect.top;
      const vBottom = vTop + height;

      const hitIds: string[] = [];
      container.querySelectorAll<HTMLElement>('[data-song-id]').forEach((el) => {
        const sid = el.dataset.songId;
        if (!sid) return;
        const r = el.getBoundingClientRect();
        if (r.left < vRight && r.right > vLeft && r.top < vBottom && r.bottom > vTop) {
          hitIds.push(sid);
        }
      });
      setSelectedSongIds(m.additive ? Array.from(new Set([...m.baseIds, ...hitIds])) : hitIds);
    };

    const onUp = () => {
      const m = songMarqueeRef.current;
      if (!m) return;
      songMarqueeRef.current = null;
      document.body.classList.remove('is-dragging');
      setSongMarqueeBox(null);
      if (m.moved) {
        suppressSongClickRef.current = true;
        window.setTimeout(() => {
          suppressSongClickRef.current = false;
        }, 60);
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  useEffect(() => {
    setSelectedSongIds([]);
    setBatchPlaylistMenuOpen(false);
  }, [currentView, selectedPlaylist?.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (currentView === 'studio' || currentView === 'downloads') return;
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        const list =
          currentView === 'favorites'
            ? favorites
            : currentView === 'playlists' && selectedPlaylist
            ? playlistSongs
            : currentView === 'songs'
            ? filteredSongs
            : [];
        if (list.length > 0) {
          e.preventDefault();
          setSelectedSongIds(list.map((s) => s.id));
        }
      } else if (e.key === 'Escape' && selectedSongIds.length > 0) {
        setSelectedSongIds([]);
        setBatchPlaylistMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentView, favorites, filteredSongs, playlistSongs, selectedPlaylist, selectedSongIds.length]);

  const handleExportBeatPlaylist = async () => {
    if (!selectedPlaylist) return;
    try {
      const summary = await window.vibba.exportBeatPlaylistSummary(selectedPlaylist.id);
      await navigator.clipboard.writeText(summary);
      setPlaylistExportStatus('Copied Beat Playlist + Lyrics pack to clipboard!');
      setTimeout(() => setPlaylistExportStatus(null), 2600);
    } catch (err: any) {
      alert(`Failed to export beat playlist: ${err.message}`);
    }
  };

  const handleRemoveFromPlaylist = async (songId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSongMenuOpen(null);
    if (!selectedPlaylist) return;
    await window.vibba.removeFromPlaylist(selectedPlaylist.id, songId);
    await loadPlaylistSongs(selectedPlaylist.id);
    await loadPlaylists();
  };

  const handleCreatePlaylist = async () => {
    setShowCreatePlaylistDialog(true);
    setShowPlaylistMenu(false);
  };

  const handleCreatePlaylistSubmit = async () => {
    if (newPlaylistName.trim()) {
      await window.vibba.createPlaylist(newPlaylistName.trim(), newPlaylistCoverArt, newPlaylistKind);
      await loadPlaylists();
      setNewPlaylistName('');
      setNewPlaylistKind('general');
      setNewPlaylistCoverArt(null);
      setShowCreatePlaylistDialog(false);
    }
  };

  const handleCoverArtSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result;
        if (typeof result === 'string') {
          setNewPlaylistCoverArt(result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEditCoverArtSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result;
        if (typeof result === 'string') {
          setEditPlaylistCoverArt(result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEditPlaylist = () => {
    if (!selectedPlaylist) return;
    setEditPlaylistName(selectedPlaylist.name);
    setEditPlaylistKind(selectedPlaylist.kind === 'beats' ? 'beats' : 'general');
    setEditPlaylistCoverArt(selectedPlaylist.coverArt || null);
    setShowEditPlaylistDialog(true);
  };

  const handleEditPlaylistSubmit = async () => {
    if (!selectedPlaylist || !editPlaylistName.trim()) return;

    await window.vibba.updatePlaylist(selectedPlaylist.id, {
      name: editPlaylistName.trim(),
      kind: editPlaylistKind,
      coverArt: editPlaylistCoverArt,
    });

    // Update local state
    setSelectedPlaylist({
      ...selectedPlaylist,
      name: editPlaylistName.trim(),
      kind: editPlaylistKind,
      coverArt: editPlaylistCoverArt,
    });

    await loadPlaylists();
    setEditPlaylistName('');
    setEditPlaylistCoverArt(null);
    setShowEditPlaylistDialog(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);

    if (isScanning) {
      alert('A scan is already in progress. Please wait for it to finish.');
      return;
    }

    const files = Array.from(e.dataTransfer.files);
    // Recursively getting files from directories is not supported yet via simple drag and drop
    // We only filter for direct files for now
    const audioFiles = files.filter(file => {
      // Check if it's a file by looking for an extension (simple check)
      // or trusting the type if available, though robust file system access needs Electron APIs
      const ext = file.name.toLowerCase().split('.').pop();
      return ['mp3', 'flac', 'wav', 'ogg', 'aac', 'm4a', 'wma', 'opus'].includes(ext || '');
    });

    if (audioFiles.length === 0) {
      // Check if they dropped folders (which might be why no audio files were found directly)
      const hasFolders = files.some(f => !f.name.includes('.'));
      if (hasFolders) {
        alert('Folder import via drag-and-drop is currently limited. Please drop audio files directly, or use "Reveal in Finder" and put files in your music directory.');
      } else {
        alert('No supported audio files found. Please drop MP3, FLAC, WAV, OGG, AAC, M4A, WMA, or OPUS files.');
      }
      return;
    }

    if (!musicDir) {
      alert('Please set a music directory first before adding files.');
      return;
    }

    try {
      setIsScanning(true);
      const filePaths = audioFiles.map(file => window.vibba.getPathForFile(file)).filter(Boolean);
      const result = await window.vibba.importFiles(filePaths);

      alert(`Import complete!\nImported: ${result.imported}\nFailed/Skipped: ${result.failed}`);
      await loadSongs();
    } catch (error: any) {
      console.error('Import error:', error);
      alert(`Error importing files: ${error.message}`);
    } finally {
      setIsScanning(false);
    }
  };

  const handleRevealInFinder = async (filePath: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!filePath) {
      console.warn('Reveal in Finder failed: filePath is missing');
      return;
    }
    console.log(`Revealing in Finder: ${filePath}`);
    try {
      await window.vibba.revealInFinder(filePath);
    } catch (err) {
      console.error('Failed to reveal in Finder:', err);
    }
    setSongMenuOpen(null);
  };


  const handlePlayPlaylist = async (playlistId: string, event: React.MouseEvent) => {
    event.stopPropagation(); // Prevent opening the playlist
    const playlist = await window.vibba.getPlaylist(playlistId);
    if (playlist && playlist.songs && playlist.songs.length > 0) {
      setFilteredSongs(playlist.songs);
      playSong(playlist.songs[0], 0);
    }
  };

  const loadPlaylistSongs = async (playlistId: string) => {
    const playlist = await window.vibba.getPlaylist(playlistId);
    if (playlist && playlist.songs) {
      setPlaylistSongs(playlist.songs);
    } else {
      setPlaylistSongs([]);
    }
  };

  const handleAddToPlaylist = async (playlistId: string) => {
    if (!currentSong) return;
    try {
      await window.vibba.addToPlaylist(playlistId, currentSong.id);
      setShowPlaylistMenu(false);
    } catch (error: any) {
      console.error('Error adding to playlist:', error);
    }
  };

  const handleToggleFavoriteClick = async (songId: string, event?: React.MouseEvent) => {
    if (event) {
      event.stopPropagation();
    }
    await window.vibba.toggleFavorite(songId);
    await loadFavorites();
  };

  // Filter songs based on search query
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredSongs(songs);
    } else {
      const query = searchQuery.toLowerCase();
      const filtered = songs.filter(song =>
        song.title.toLowerCase().includes(query) ||
        song.artist?.toLowerCase().includes(query) ||
        song.album?.toLowerCase().includes(query)
      );
      setFilteredSongs(filtered);
    }
  }, [searchQuery, songs]);

  const handleSelectDirectory = async () => {
    const dir = await window.vibba.selectMusicDirectory();
    if (dir) {
      setMusicDir(dir);
      alert(`Music directory set to: ${dir}\nNow scanning...`);
      handleScan();
    }
  };

  const handleScan = async () => {
    setIsScanning(true);
    try {
      const result = await window.vibba.scanLibrary();
      alert(`Scan complete!\nAdded: ${result.added}\nUpdated: ${result.updated}\nRemoved: ${result.removed}`);
      await loadSongs();
    } catch (error: any) {
      alert(`Error scanning: ${error.message}`);
    } finally {
      setIsScanning(false);
    }
  };

  const handleSync = async () => {
    try {
      await window.vibba.sync();
      alert('Sync complete!');
      await loadSongs();
    } catch (error: any) {
      alert(`Error syncing: ${error.message}`);
    }
  };

  const playSong = (song: Song, songIndex?: number) => {
    // Stop current song if playing
    if (howl) {
      howl.stop();
      howl.unload();
    }

    // Clear existing progress interval
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }

    // Reset progress
    setProgress(0);
    setCurrentTime(0);

    // Find song index if not provided
    const index = songIndex !== undefined ? songIndex : filteredSongs.findIndex(s => s.id === song.id);
    setCurrentSongIndex(index);

    // Create new Howl instance using custom protocol
    const audioUrl = `local-audio://${song.filePath}`;
    const newHowl = new Howl({
      src: [audioUrl],
      html5: true,
      loop: false, // We'll handle looping manually
      onplay: () => {
        setIsPlaying(true);
        window.vibba.recordPlayback(song.id);

        // Start progress tracking
        progressIntervalRef.current = window.setInterval(() => {
          if (newHowl.playing()) {
            const seek = newHowl.seek() as number;
            const duration = newHowl.duration();
            setCurrentTime(seek);
            setProgress(duration > 0 ? (seek / duration) * 100 : 0);
          }
        }, 100);
      },
      onpause: () => setIsPlaying(false),
      onend: () => {
        setIsPlaying(false);
        window.vibba.recordPlayback(song.id, song.duration, true);

        // Clear progress interval
        if (progressIntervalRef.current) {
          clearInterval(progressIntervalRef.current);
        }

        // Handle auto-play next based on repeat mode - using refs for current values
        setTimeout(() => {
          const mode = repeatModeRef.current;
          const shuffle = isShuffleRef.current;
          const currentIdx = currentSongIndexRef.current;
          const songs = filteredSongsRef.current;
          const currentTrack = currentSongRef.current;

          if (mode === 'one') {
            // Repeat one - replay the same song
            if (currentTrack) {
              playSong(currentTrack, currentIdx);
            }
          } else {
            // Check if we should play next song
            const hasNextSong = shuffle || currentIdx < songs.length - 1;

            if (hasNextSong || mode === 'all') {
              let nextIndex: number;

              if (shuffle) {
                nextIndex = Math.floor(Math.random() * songs.length);
              } else {
                nextIndex = currentIdx + 1;
                if (nextIndex >= songs.length) {
                  if (mode === 'all') {
                    nextIndex = 0; // Loop back to start
                  } else {
                    return; // End of playlist, don't continue
                  }
                }
              }

              playSong(songs[nextIndex], nextIndex);
            }
          }
        }, 100);
      },
    });

    newHowl.play();
    setHowl(newHowl);
    setCurrentSong(song);
  };

  const playNext = () => {
    if (filteredSongs.length === 0) return;

    let nextIndex: number;

    if (isShuffle) {
      // Random next song
      nextIndex = Math.floor(Math.random() * filteredSongs.length);
    } else {
      // Sequential next
      nextIndex = currentSongIndex + 1;
      if (nextIndex >= filteredSongs.length) {
        if (repeatMode === 'all') {
          nextIndex = 0;
        } else {
          return; // End of playlist
        }
      }
    }

    playSong(filteredSongs[nextIndex], nextIndex);
  };

  const playPrevious = () => {
    if (filteredSongs.length === 0) return;

    // If more than 3 seconds into song, restart it
    if (currentTime > 3 && currentSong) {
      if (howl) {
        howl.seek(0);
        setCurrentTime(0);
        setProgress(0);
      }
      return;
    }

    let prevIndex: number;

    if (isShuffle) {
      // Random previous song
      prevIndex = Math.floor(Math.random() * filteredSongs.length);
    } else {
      // Sequential previous
      prevIndex = currentSongIndex - 1;
      if (prevIndex < 0) {
        if (repeatMode === 'all') {
          prevIndex = filteredSongs.length - 1;
        } else {
          return; // Start of playlist
        }
      }
    }

    playSong(filteredSongs[prevIndex], prevIndex);
  };

  const toggleRepeat = () => {
    const modes: RepeatMode[] = ['off', 'all', 'one'];
    const currentIndex = modes.indexOf(repeatMode);
    const nextIndex = (currentIndex + 1) % modes.length;
    setRepeatMode(modes[nextIndex]);
  };

  const toggleShuffle = () => {
    setIsShuffle(!isShuffle);
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!howl || !currentSong?.duration) return;

    const bounds = e.currentTarget.getBoundingClientRect();
    const percent = (e.clientX - bounds.left) / bounds.width;
    const seekTime = percent * currentSong.duration;

    howl.seek(seekTime);
    setCurrentTime(seekTime);
    setProgress(percent * 100);
  };

  const togglePlayPause = () => {
    if (!howl) return;

    if (isPlaying) {
      howl.pause();
    } else {
      howl.play();
    }
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (isLoading) {
    return <LoadingScreen />;
  }

  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      background: '#060608',
      color: 'white',
      position: 'relative',
    }}>
      {/* Update Banner */}
      {updateStatus !== 'none' && (
        <div style={{
          position: 'fixed',
          top: '38px', // Below title bar
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 9999,
          width: 'calc(100% - 60px)',
          maxWidth: '400px',
          background: '#1c1c1c',
          border: '1px solid #333',
          borderRadius: '12px',
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
          animation: 'slideDown 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ 
              width: '8px', 
              height: '8px', 
              borderRadius: '50%', 
              background: updateStatus === 'ready' ? '#4CAF50' : '#2196F3' 
            }} />
            <span style={{ fontSize: '13px', fontWeight: '500', color: '#fff' }}>
              {updateStatus === 'ready' ? 'Update ready to install' : 'Downloading update...'}
            </span>
          </div>
          {updateStatus === 'ready' && (
            <button
              onClick={() => window.vibba.restartAndInstall()}
              style={{
                background: '#fff',
                color: '#000',
                border: 'none',
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Restart & Update
            </button>
          )}
        </div>
      )}
      {/* Header */}
      <div style={{
        padding: currentView === 'studio'
          ? '10px 14px 4px'
          : (windowWidth < 768 ? '12px 14px 10px' : '14px 18px 12px'),
        background: '#060608',
        WebkitAppRegion: 'drag',
      } as React.CSSProperties}>
        <div style={{
          display: 'flex',
          flexDirection: windowWidth < 768 ? 'column' : 'row',
          justifyContent: 'space-between',
          alignItems: windowWidth < 768 ? 'stretch' : 'center',
          marginBottom: currentView !== 'studio' && musicDir ? '12px' : '0px',
          gap: windowWidth < 768 ? '12px' : '12px',
          background: '#111115',
          border: '1px solid rgba(255,255,255,0.055)',
          borderRadius: '18px',
          padding: '8px 12px',
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: windowWidth < 768 ? '10px' : '14px',
            WebkitAppRegion: 'no-drag',
            flexWrap: 'wrap',
          } as React.CSSProperties}>
            <img src={vibbaLogoUrl} alt="Vibba" style={{ height: '26px', marginLeft: '4px' }} />

            {/* View Switcher */}
            {musicDir && (
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', padding: '4px', background: '#09090c', borderRadius: '14px' }}>
                <button
                  onClick={() => {
                    setCurrentView('songs');
                    setFilteredSongs(songs);
                    setSelectedPlaylist(null);
                  }}
                  style={{
                    padding: '7px 14px',
                    background: currentView === 'songs' ? '#222229' : 'transparent',
                    border: 'none',
                    borderRadius: '11px',
                    color: currentView === 'songs' ? '#fff' : '#a1a1aa',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: '600',
                    transition: 'all 0.2s',
                  }}
                >
                  Songs
                </button>
                <button
                  onClick={() => {
                    setCurrentView('favorites');
                    setFilteredSongs(favorites);
                    setSelectedPlaylist(null);
                  }}
                  style={{
                    padding: '7px 14px',
                    background: currentView === 'favorites' ? '#222229' : 'transparent',
                    border: 'none',
                    borderRadius: '11px',
                    color: currentView === 'favorites' ? '#fff' : '#a1a1aa',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: '600',
                    transition: 'all 0.2s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <HeartIcon size={14} />
                  Favorites
                </button>
                <button
                  onClick={() => setCurrentView('playlists')}
                  style={{
                    padding: '7px 14px',
                    background: currentView === 'playlists' ? '#222229' : 'transparent',
                    border: 'none',
                    borderRadius: '11px',
                    color: currentView === 'playlists' ? '#fff' : '#a1a1aa',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: '600',
                    transition: 'all 0.2s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <ListIcon size={14} />
                  Playlists
                </button>
                <button
                  onClick={() => {
                    setCurrentView('downloads');
                    setSelectedPlaylist(null);
                  }}
                  style={{
                    padding: '7px 14px',
                    background: currentView === 'downloads' ? '#222229' : 'transparent',
                    border: 'none',
                    borderRadius: '11px',
                    color: currentView === 'downloads' ? '#fff' : '#a1a1aa',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: '600',
                    transition: 'all 0.2s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <DownloadIcon size={14} />
                  Downloads
                </button>
                <button
                  onClick={() => {
                    if (howl) howl.pause();
                    setStudioInitialBeat(null);
                    setStudioSongId(currentSong?.id || null);
                    setStudioOpenLyrics(true);
                    setCurrentView('studio');
                    setSelectedPlaylist(null);
                  }}
                  style={{
                    padding: '7px 15px',
                    background: currentView === 'studio' ? '#24CF5F' : 'transparent',
                    border: 'none',
                    borderRadius: '11px',
                    color: currentView === 'studio' ? '#000' : '#d4d4d8',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: currentView === 'studio' ? '700' : '600',
                    transition: 'all 0.2s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <MicIcon size={14} color={currentView === 'studio' ? '#000' : '#24CF5F'} />
                  Studio
                </button>
              </div>

            )}
            {!musicDir && (
              <button
                onClick={() => {
                  setStudioInitialBeat(null);
                  setStudioOpenLyrics(true);
                  setCurrentView('studio');
                }}
                style={{
                  padding: '8px 16px',
                  background: currentView === 'studio' ? '#24CF5F' : '#1b1b22',
                  border: 'none',
                  borderRadius: '12px',
                  color: currentView === 'studio' ? '#000' : '#fff',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: currentView === 'studio' ? '700' : '600',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <MicIcon size={14} color={currentView === 'studio' ? '#000' : '#24CF5F'} />
                Studio
              </button>
            )}
          </div>
          <div style={{
            display: 'flex',
            gap: '6px',
            WebkitAppRegion: 'no-drag',
            flexWrap: 'wrap',
          } as React.CSSProperties}>
            <button
              onClick={handleSelectDirectory}
              style={{
                padding: '9px 15px',
                background: '#1c1c23',
                border: 'none',
                borderRadius: '12px',
                color: '#e4e4e7',
                cursor: 'pointer',
                fontWeight: '600',
                fontSize: '12.5px',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = '#26262f'}
              onMouseLeave={(e) => e.currentTarget.style.background = '#1c1c23'}
            >
              {!musicDir ? 'Select Music Directory' : 'Change Directory'}
            </button>
            {musicDir && (
              <>
                <button
                  onClick={handleScan}
                  disabled={isScanning}
                  style={{
                    padding: '9px 15px',
                    background: '#1c1c23',
                    border: 'none',
                    borderRadius: '12px',
                    color: '#e4e4e7',
                    cursor: isScanning ? 'not-allowed' : 'pointer',
                    fontWeight: '600',
                    fontSize: '12.5px',
                    opacity: isScanning ? 0.5 : 1,
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => !isScanning && (e.currentTarget.style.background = '#26262f')}
                  onMouseLeave={(e) => !isScanning && (e.currentTarget.style.background = '#1c1c23')}
                >
                  {isScanning ? 'Scanning...' : 'Scan Library'}
                </button>
                <button
                  onClick={handleSync}
                  style={{
                    padding: '9px 15px',
                    background: '#1c1c23',
                    border: 'none',
                    borderRadius: '12px',
                    color: '#e4e4e7',
                    cursor: 'pointer',
                    fontWeight: '600',
                    fontSize: '12.5px',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = '#26262f'}
                  onMouseLeave={(e) => e.currentTarget.style.background = '#1c1c23'}
                >
                  Sync
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search Bar */}
        {musicDir && currentView !== 'studio' && (
          <input
            type="text"
            placeholder="Search songs, artists, albums..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '12px 16px',
              background: '#111115',
              border: '1px solid rgba(255,255,255,0.06)',
              borderRadius: '14px',
              color: '#fff',
              fontSize: '14px',
              outline: 'none',
              WebkitAppRegion: 'no-drag',
            } as React.CSSProperties}
          />
        )}
      </div>

      {/* Scan Progress */}
      {isScanning && (
        <div style={{
          margin: '0 18px 8px',
          padding: '10px 16px',
          background: '#111115',
          borderRadius: '12px',
          fontSize: '13px',
          color: '#888',
          border: '1px solid rgba(255,255,255,0.055)',
        }}>
          Scanning: {scanProgress.current} / {scanProgress.total} - {scanProgress.file}
        </div>
      )}

      {/* Main Content Area with Sidebar */}
      <div style={{
        display: 'flex',
        flex: 1,
        overflow: 'hidden',
        padding: currentView === 'studio' ? '4px 14px 12px' : '0 18px 14px',
        gap: '12px',
      }}>
        {/* Center Content Wrapper (anchors bottom action dock flush to bottom edge with zero margin) */}
        <div
          className={currentView !== 'studio' ? 'vibba-squircle' : undefined}
          style={{
            flex: 1,
            minWidth: 0,
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            background: currentView === 'studio' ? 'transparent' : '#101014',
            borderRadius: currentView === 'studio' ? '0px' : '20px',
            border: currentView === 'studio' ? 'none' : '1px solid rgba(255,255,255,0.055)',
          }}
        >
        {/* Song List */}
        <div
          ref={mainScrollRef}
          onMouseDown={(e) => {
            if (e.button !== 0) return;
            if (currentView !== 'songs' && currentView !== 'favorites' && !(currentView === 'playlists' && selectedPlaylist)) {
              return;
            }
            const target = e.target as HTMLElement;
            if (target.closest('button, input, textarea, select, [data-dnd-handle]')) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - rect.left + e.currentTarget.scrollLeft;
            const y = e.clientY - rect.top + e.currentTarget.scrollTop;
            songMarqueeRef.current = {
              startX: x,
              startY: y,
              additive: e.metaKey || e.ctrlKey || e.shiftKey,
              baseIds: selectedSongIds,
              moved: false,
            };
          }}
          onDragOver={currentView === 'studio' ? undefined : handleDragOver}
          onDragLeave={currentView === 'studio' ? undefined : handleDragLeave}
          onDrop={currentView === 'studio' ? undefined : handleDrop}
          style={{
            flex: 1,
            overflowY: currentView === 'studio' ? 'hidden' : 'auto',
            padding: currentView === 'studio' ? '0px' : (windowWidth < 768 ? '14px' : '18px 20px'),
            position: 'relative',
            display: currentView === 'studio' ? 'flex' : 'block',
            flexDirection: 'column',
          }}
        >
          {songMarqueeBox && currentView !== 'studio' && (
            <div
              style={{
                position: 'absolute',
                left: `${songMarqueeBox.left}px`,
                top: `${songMarqueeBox.top}px`,
                width: `${songMarqueeBox.width}px`,
                height: `${songMarqueeBox.height}px`,
                border: '1.5px solid #24CF5F',
                background: 'rgba(36, 207, 95, 0.14)',
                borderRadius: '4px',
                pointerEvents: 'none',
                zIndex: 900,
              }}
            />
          )}
          {/* Drag overlay */}
          {isDraggingOver && currentView !== 'studio' && (
            <div style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(36, 207, 95, 0.1)',
              border: '3px dashed #24CF5F',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              pointerEvents: 'none',
            }}>
              <div style={{
                background: 'rgba(0, 0, 0, 0.9)',
                padding: '30px 40px',
                borderRadius: '12px',
                border: '2px solid #24CF5F',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: '48px', marginBottom: '10px' }}>🎵</div>
                <div style={{ fontSize: '18px', fontWeight: '600', color: '#24CF5F' }}>
                  Drop audio files here
                </div>
                <div style={{ fontSize: '14px', color: '#888', marginTop: '8px' }}>
                  MP3, FLAC, WAV, OGG, AAC, M4A, WMA, OPUS
                </div>
              </div>
            </div>
          )}
          {(() => {
            // Unified Studio DAW + Lyrics View
            if (currentView === 'studio') {
              return (
                <RecordingStudio
                  songs={songs}
                  playlists={playlists}
                  favorites={favorites}
                  initialBeatSong={studioInitialBeat}
                  initialStems={studioInitialStems}
                  initialLyricsOpen={studioOpenLyrics}
                  initialLyricSongId={studioSongId}
                  onLibraryChanged={loadSongs}
                  onLyricsChanged={loadLyricsCounts}
                />
              );
            }
            // Downloads View
            if (currentView === 'downloads') {
              return <DownloadsView />;
            }
            // Playlists View
            if (currentView === 'playlists') {

              return (
                <div>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '20px',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <h2 style={{ fontSize: '24px', fontWeight: '600', margin: 0 }}>
                        {selectedPlaylist ? selectedPlaylist.name : 'Playlists'}
                      </h2>
                      {playlistExportStatus && (
                        <span style={{ fontSize: '12px', color: '#24CF5F' }}>{playlistExportStatus}</span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                      {selectedPlaylist ? (
                        <>
                          <button
                            onClick={() => {
                              setAddSongsSearch('');
                              setModalSelectedIds([]);
                              setModalLastClickedId(null);
                              setShowAddSongsModal(true);
                            }}
                            style={{
                              padding: '9px 16px',
                              background: '#24CF5F',
                              border: 'none',
                              borderRadius: '11px',
                              color: '#000',
                              cursor: 'pointer',
                              fontSize: '13px',
                              fontWeight: '700',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                          >
                            <PlusIcon size={15} color="#000" />
                            Add Songs
                          </button>
                          <button
                            onClick={handleExportBeatPlaylist}
                            style={{
                              padding: '9px 16px',
                              background: '#19191f',
                              border: '1px solid rgba(255,255,255,0.1)',
                              borderRadius: '11px',
                              color: '#fff',
                              cursor: 'pointer',
                              fontSize: '13px',
                              fontWeight: '600',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                            title="Copy all beat file paths + attached lyrics so you can share for feedback & suggestions"
                          >
                            <CopyIcon size={14} />
                            Export Pack
                          </button>
                          <button
                            onClick={handleEditPlaylist}
                            style={{
                              padding: '9px 16px',
                              background: '#19191f',
                              border: '1px solid rgba(255,255,255,0.1)',
                              borderRadius: '11px',
                              color: '#fff',
                              cursor: 'pointer',
                              fontSize: '13px',
                              fontWeight: '600',
                            }}
                          >
                            Edit Playlist
                          </button>
                          <button
                            onClick={() => {
                              setSelectedPlaylist(null);
                              setPlaylistSongs([]);
                            }}
                            style={{
                              padding: '9px 18px',
                              background: '#19191f',
                              border: '1px solid rgba(255,255,255,0.1)',
                              borderRadius: '11px',
                              color: '#fff',
                              cursor: 'pointer',
                              fontSize: '13px',
                              fontWeight: '600',
                            }}
                          >
                            Back to Playlists
                          </button>
                        </>
                      ) : (
                        <>
                          {/* View Toggle */}
                          <div style={{ display: 'flex', gap: '4px', background: '#131317', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '11px', padding: '3px' }}>
                            <button
                              onClick={() => setPlaylistViewMode('grid')}
                              style={{
                                padding: '6px 10px',
                                background: playlistViewMode === 'grid' ? '#24242c' : 'transparent',
                                border: 'none',
                                borderRadius: '8px',
                                color: '#fff',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                transition: 'background 0.2s',
                              }}
                              title="Grid View"
                            >
                              <GridIcon size={16} />
                            </button>
                            <button
                              onClick={() => setPlaylistViewMode('list')}
                              style={{
                                padding: '6px 10px',
                                background: playlistViewMode === 'list' ? '#24242c' : 'transparent',
                                border: 'none',
                                borderRadius: '8px',
                                color: '#fff',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                transition: 'background 0.2s',
                              }}
                              title="List View"
                            >
                              <ListIcon size={16} />
                            </button>
                          </div>
                          <button
                            onClick={() => setShowCreatePlaylistDialog(true)}
                            style={{
                              padding: '9px 18px',
                              background: '#19191f',
                              border: '1px solid rgba(255,255,255,0.1)',
                              borderRadius: '11px',
                              color: '#fff',
                              cursor: 'pointer',
                              fontSize: '13px',
                              fontWeight: '600',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                            }}
                          >
                            <PlusIcon size={16} />
                            Create Playlist
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {selectedPlaylist ? (
                    // Playlist Songs View
                    playlistSongs.length === 0 ? (
                      <div style={{
                        textAlign: 'center',
                        padding: '60px 20px',
                        color: '#666',
                        fontSize: '14px',
                      }}>
                        This playlist is empty. Add songs from the player controls.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <DndContext
                          sensors={sensors}
                          collisionDetection={closestCenter}
                          onDragEnd={handleDragEnd}
                        >
                          <SortableContext
                            items={playlistSongs.map(s => s.id)}
                            strategy={verticalListSortingStrategy}
                          >
                            {playlistSongs.map((s: Song, i: number) => (
                              <SortableSongItem
                                key={s.id}
                                song={s}
                                index={i}
                                currentSong={currentSong}
                                isPlaying={isPlaying}
                                isSelected={selectedSongIds.includes(s.id)}
                                favorites={favorites}
                                songMenuOpen={songMenuOpen}
                                windowWidth={windowWidth}
                                onRowClick={handleSongRowClick}
                                formatDuration={formatDuration}
                                handleToggleFavoriteClick={handleToggleFavoriteClick}
                                setSongMenuOpen={setSongMenuOpen}
                                handleRevealInFinder={handleRevealInFinder}
                                lyricsCount={lyricsCountMap[s.id] || 0}
                                onOpenLyricsStudio={openLyricsForSong}
                                onOpenRecordingStudio={openRecordingOnBeat}
                                onRemoveFromPlaylist={handleRemoveFromPlaylist}
                              />
                            ))}
                          </SortableContext>
                        </DndContext>
                      </div>

                    )
                  ) : (
                    // Playlists List View
                    playlists.length === 0 ? (
                      <div style={{
                        textAlign: 'center',
                        padding: '60px 20px',
                        color: '#666',
                        fontSize: '14px',
                      }}>
                        No playlists yet. Create one to get started!
                      </div>
                    ) : playlistViewMode === 'grid' ? (
                      // Grid View
                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                        gap: '16px',
                      }}>
                        {playlists.map((playlist) => (
                          <div
                            key={playlist.id}
                            className="vibba-squircle"
                            onClick={async () => {
                              setSelectedPlaylist(playlist);
                              await loadPlaylistSongs(playlist.id);
                            }}
                            style={{
                              background: '#131317',
                              border: '1px solid rgba(255,255,255,0.07)',
                              borderRadius: '16px',
                              cursor: 'pointer',
                              transition: 'all 0.2s',
                              padding: '14px',
                              display: 'flex',
                              flexDirection: 'column',
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = '#1a1a20'}
                            onMouseLeave={(e) => e.currentTarget.style.background = '#131317'}
                          >
                            <div style={{
                              width: '100%',
                              aspectRatio: '1',
                              borderRadius: '11px',
                              marginBottom: '12px',
                              overflow: 'hidden',
                              position: 'relative',
                              border: '1px solid rgba(255,255,255,0.06)',
                            }}>
                              <MediaImage 
                                src={playlist.coverArt || undefined} 
                                alt={playlist.name} 
                                iconSize={48} 
                              />
                              {/* Play button overlay */}
                              <div
                                onClick={(e) => handlePlayPlaylist(playlist.id, e)}
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  background: 'rgba(0,0,0,0.45)',
                                  borderRadius: '11px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  opacity: 0,
                                  transition: 'opacity 0.2s',
                                }}
                                onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
                                onMouseLeave={(e) => e.currentTarget.style.opacity = '0'}
                              >
                                <div style={{
                                  width: '48px',
                                  height: '48px',
                                  borderRadius: '14px',
                                  background: '#24CF5F',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: '#000',
                                  boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
                                }}>
                                  <PlayIcon size={24} color="#000" />
                                </div>
                              </div>
                            </div>
                            <div style={{
                              fontSize: '15px',
                              fontWeight: '600',
                              marginBottom: '4px',
                              color: '#fff',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}>
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{playlist.name}</span>
                              {playlist.kind === 'beats' && (
                                <span style={{
                                  fontSize: '10px',
                                  padding: '2px 7px',
                                  borderRadius: '6px',
                                  background: 'rgba(36,207,95,0.16)',
                                  color: '#24CF5F',
                                  fontWeight: '700',
                                  flexShrink: 0,
                                }}>
                                  BEATS
                                </span>
                              )}
                            </div>
                            <div style={{
                              fontSize: '12px',
                              color: '#71717a',
                            }}>
                              {playlist.songCount || 0} songs
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      // List View
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {playlists.map((playlist) => (
                          <div
                            key={playlist.id}
                            className="vibba-squircle"
                            onClick={async () => {
                              setSelectedPlaylist(playlist);
                              await loadPlaylistSongs(playlist.id);
                            }}
                            style={{
                              padding: '12px 14px',
                              background: '#131317',
                              border: '1px solid rgba(255,255,255,0.07)',
                              borderRadius: '13px',
                              cursor: 'pointer',
                              transition: 'all 0.2s',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '14px',
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = '#1a1a20'}
                            onMouseLeave={(e) => e.currentTarget.style.background = '#131317'}
                          >
                            <div style={{
                              width: '52px',
                              height: '52px',
                              borderRadius: '9px',
                              overflow: 'hidden',
                              flexShrink: 0,
                              border: '1px solid rgba(255,255,255,0.06)',
                            }}>
                              <MediaImage 
                                src={playlist.coverArt || undefined} 
                                alt={playlist.name} 
                                iconSize={22} 
                              />
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{
                                fontSize: '15px',
                                fontWeight: '600',
                                marginBottom: '2px',
                                color: '#fff',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}>
                                {playlist.name}
                              </div>
                              <div style={{
                                fontSize: '12px',
                                color: '#71717a',
                              }}>
                                {playlist.songCount || 0} songs
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  )}
                </div>
              );
            }

            // Songs/Favorites View
            const displaySongs = currentView === 'favorites' ? favorites : filteredSongs;

            if (currentView === 'songs' && songs.length === 0) {
              return (
                <div style={{
                  textAlign: 'center',
                  padding: '60px 20px',
                  color: '#666',
                  fontSize: '14px',
                }}>
                  {!musicDir
                    ? 'Select a music directory to get started'
                    : 'No songs found. Click "Scan Library" to index your music.'}
                </div>
              );
            }

            if (displaySongs.length === 0) {
              return (
                <div style={{
                  textAlign: 'center',
                  padding: '60px 20px',
                  color: '#666',
                  fontSize: '14px',
                }}>
                  {currentView === 'favorites'
                    ? 'No favorites yet. Click the heart icon on songs to add them here.'
                    : 'No songs match your search.'}
                </div>
              );
            }

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                {displaySongs.map((song, index) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    index={index}
                    currentSong={currentSong}
                    isPlaying={isPlaying}
                    isSelected={selectedSongIds.includes(song.id)}
                    favorites={favorites}
                    songMenuOpen={songMenuOpen}
                    windowWidth={windowWidth}
                    onRowClick={handleSongRowClick}
                    formatDuration={formatDuration}
                    handleToggleFavoriteClick={handleToggleFavoriteClick}
                    setSongMenuOpen={setSongMenuOpen}
                    handleRevealInFinder={handleRevealInFinder}
                    lyricsCount={lyricsCountMap[song.id] || 0}
                    onOpenLyricsStudio={openLyricsForSong}
                    onOpenRecordingStudio={openRecordingOnBeat}
                  />
                ))}
              </div>
            );

          })()}
        </div>

          {selectedSongIds.length > 0 && currentView !== 'studio' && currentView !== 'downloads' && (() => {
            const visible = getVisibleLibrarySongs();
            const picked = visible.filter((s) => selectedSongIds.includes(s.id));
            if (picked.length === 0) return null;
            return (
              <div
                className="vibba-bottom-action-dock"
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  bottom: '18px',
                  left: '50%',
                  width: 'fit-content',
                  maxWidth: '94%',
                  background: '#050507',
                  border: '1px solid rgba(255,255,255,0.14)',
                  borderRadius: '16px',
                  padding: '8px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                  boxShadow: '0 16px 40px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.06)',
                  zIndex: 950,
                }}
              >
                <span style={{ fontSize: '12px', fontWeight: '700', color: '#24CF5F', padding: '0 4px' }}>
                  {picked.length} selected
                </span>

                <button
                  onClick={() => openMultipleInStudio(picked)}
                  style={{
                    padding: '6px 13px',
                    background: '#24CF5F',
                    border: '1px solid #24CF5F',
                    borderRadius: '10px',
                    color: '#000',
                    fontSize: '11.5px',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  Open in Studio ({picked.length})
                </button>

                <div style={{ position: 'relative' }}>
                  <button
                    onClick={() => setBatchPlaylistMenuOpen((v) => !v)}
                    style={{
                      padding: '6px 13px',
                      background: '#141419',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '10px',
                      color: '#fff',
                      fontSize: '11.5px',
                      fontWeight: '600',
                      cursor: 'pointer',
                    }}
                  >
                    + Add to Playlist
                  </button>
                  {batchPlaylistMenuOpen && (
                    <div
                      className="vibba-squircle"
                      style={{
                        position: 'absolute',
                        bottom: 'calc(100% + 8px)',
                        left: 0,
                        background: '#131317',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        padding: '5px',
                        minWidth: '195px',
                        maxHeight: '240px',
                        overflowY: 'auto',
                        boxShadow: '0 14px 36px rgba(0,0,0,0.85)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                      }}
                    >
                      {playlists.length === 0 ? (
                        <div style={{ padding: '8px 10px', fontSize: '11px', color: '#71717a' }}>No playlists yet</div>
                      ) : (
                        playlists.map((pl) => (
                          <button
                            key={pl.id}
                            onClick={async () => {
                              for (const s of picked) {
                                await window.vibba.addToPlaylist(pl.id, s.id);
                              }
                              await loadPlaylists();
                              if (selectedPlaylist?.id === pl.id) {
                                await loadPlaylistSongs(pl.id);
                              }
                              setBatchPlaylistMenuOpen(false);
                              setSelectedSongIds([]);
                            }}
                            style={{
                              width: '100%',
                              textAlign: 'left',
                              padding: '7px 10px',
                              background: 'transparent',
                              border: 'none',
                              borderRadius: '5px',
                              color: '#fff',
                              fontSize: '12px',
                              cursor: 'pointer',
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = '#1b1b22')}
                            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                          >
                            {pl.name}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <button
                  onClick={async () => {
                    for (const s of picked) {
                      if (!favorites.some((f) => f.id === s.id)) {
                        await window.vibba.toggleFavorite(s.id);
                      }
                    }
                    await loadFavorites();
                    setSelectedSongIds([]);
                  }}
                  style={{
                    padding: '6px 12px',
                    background: '#141419',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '11.5px',
                    cursor: 'pointer',
                  }}
                >
                  Favorite All
                </button>

                {currentView === 'playlists' && selectedPlaylist && (
                  <button
                    onClick={async () => {
                      for (const s of picked) {
                        await window.vibba.removeFromPlaylist(selectedPlaylist.id, s.id);
                      }
                      await loadPlaylistSongs(selectedPlaylist.id);
                      await loadPlaylists();
                      setSelectedSongIds([]);
                    }}
                    style={{
                      padding: '6px 12px',
                      background: '#160d0e',
                      border: '1px solid rgba(248,113,113,0.45)',
                      borderRadius: '10px',
                      color: '#f87171',
                      fontSize: '11.5px',
                      fontWeight: '600',
                      cursor: 'pointer',
                    }}
                  >
                    Remove ({picked.length})
                  </button>
                )}

                <button
                  onClick={() => {
                    setSelectedSongIds([]);
                    setBatchPlaylistMenuOpen(false);
                  }}
                  style={{
                    padding: '6px 11px',
                    background: '#141419',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: '#a1a1aa',
                    fontSize: '11.5px',
                    cursor: 'pointer',
                  }}
                >
                  Clear
                </button>
              </div>
            );
          })()}
        </div>

        {/* Right Sidebar */}
        {currentSong && windowWidth >= 900 && currentView !== 'studio' && (
          <div className="vibba-squircle" style={{
            width: '328px',
            background: '#111115',
            border: '1px solid rgba(255,255,255,0.055)',
            borderRadius: '20px',
            padding: '18px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}>
            {/* Album Art with Play/Pause Overlay (flexShrink: 0 prevents chopping) */}
            <div className="vibba-squircle" style={{
              width: '100%',
              aspectRatio: '1 / 1',
              flexShrink: 0,
              background: '#18181d',
              borderRadius: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              cursor: 'pointer',
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.06)',
            }}
              onClick={togglePlayPause}
            >
              <MediaImage 
                src={currentSong.coverArt} 
                alt={currentSong.title} 
                iconSize={80}
              />

              {/* Play/Pause Overlay */}
              <div style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(0,0,0,0.48)',
                borderRadius: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: 0,
                transition: 'opacity 0.2s',
              }}
                onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
                onMouseLeave={(e) => e.currentTarget.style.opacity = '0'}
              >
                <div style={{
                  width: '54px',
                  height: '54px',
                  borderRadius: '16px',
                  background: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#000',
                }}>
                  {isPlaying ? <PauseIcon size={22} /> : <PlayIcon size={22} />}
                </div>
              </div>
            </div>

            {/* Song Details + Bento Icon Action Strip */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    title={currentSong.title}
                    style={{
                      fontSize: '18px',
                      fontWeight: '700',
                      color: '#fff',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      marginBottom: '4px',
                    }}
                  >
                    {currentSong.title}
                  </div>
                  <div style={{ fontSize: '13px', color: '#888', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {currentSong.artist || 'Unknown Artist'}{currentSong.album ? ` • ${currentSong.album}` : ''}
                  </div>
                </div>
              </div>

              {/* Borderless Matte Bento Icon Action Bar */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', position: 'relative' }}>
                <button
                  onClick={() => handleToggleFavoriteClick(currentSong.id)}
                  title={favorites.some(f => f.id === currentSong.id) ? 'Remove from Favorites' : 'Add to Favorites'}
                  style={{
                    height: '44px',
                    borderRadius: '14px',
                    background: favorites.some(f => f.id === currentSong.id) ? 'rgba(36,207,95,0.18)' : '#1c1c23',
                    border: 'none',
                    color: '#fff',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <HeartIcon size={17} filled={favorites.some(f => f.id === currentSong.id)} />
                </button>

                <button
                  onClick={() => setShowPlaylistMenu(!showPlaylistMenu)}
                  title="Add to Playlist"
                  style={{
                    height: '44px',
                    borderRadius: '14px',
                    background: showPlaylistMenu ? '#282832' : '#1c1c23',
                    border: 'none',
                    color: '#fff',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <ListIcon size={17} />
                </button>

                <button
                  onClick={() => openLyricsForSong(currentSong)}
                  title="Lyrics in Studio"
                  style={{
                    height: '44px',
                    borderRadius: '14px',
                    background: (lyricsCountMap[currentSong.id] || 0) > 0 ? 'rgba(36,207,95,0.18)' : '#1c1c23',
                    border: 'none',
                    color: (lyricsCountMap[currentSong.id] || 0) > 0 ? '#24CF5F' : '#d4d4d8',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                  }}
                >
                  <MicIcon size={16} color={(lyricsCountMap[currentSong.id] || 0) > 0 ? '#24CF5F' : '#d4d4d8'} />
                  {(lyricsCountMap[currentSong.id] || 0) > 0 && (
                    <span style={{
                      position: 'absolute',
                      top: '-4px',
                      right: '-4px',
                      minWidth: '16px',
                      height: '16px',
                      borderRadius: '6px',
                      background: '#24CF5F',
                      color: '#000',
                      fontSize: '9px',
                      fontWeight: '800',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0 4px',
                    }}>
                      {lyricsCountMap[currentSong.id]}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => openRecordingOnBeat(currentSong)}
                  title="Record on Beat in Studio"
                  style={{
                    height: '44px',
                    borderRadius: '14px',
                    background: 'rgba(239,68,68,0.18)',
                    border: 'none',
                    color: '#ef4444',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ef4444' }} />
                </button>

                {showPlaylistMenu && (
                  <div style={{
                    position: 'absolute',
                    top: '52px',
                    left: 0,
                    right: 0,
                    background: '#131317',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '12px',
                    padding: '6px',
                    maxHeight: '220px',
                    overflowY: 'auto',
                    zIndex: 1000,
                    boxShadow: '0 12px 32px rgba(0,0,0,0.72)',
                  }}>
                    <button
                      onClick={handleCreatePlaylist}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        background: 'transparent',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#24CF5F',
                        cursor: 'pointer',
                        fontSize: '12px',
                        fontWeight: '600',
                        textAlign: 'left',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = '#202026'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                    >
                      <PlusIcon size={13} color="#24CF5F" />
                      Create New Playlist
                    </button>

                    {playlists.length > 0 && (
                      <div style={{ height: '1px', background: 'rgba(255,255,255,0.07)', margin: '4px 0' }} />
                    )}

                    {playlists.map((playlist) => (
                      <button
                        key={playlist.id}
                        onClick={() => handleAddToPlaylist(playlist.id)}
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          background: 'transparent',
                          border: 'none',
                          borderRadius: '8px',
                          color: '#fff',
                          cursor: 'pointer',
                          fontSize: '12px',
                          textAlign: 'left',
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = '#202026'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        {playlist.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Song Info */}
            <div style={{
              padding: '12px 14px',
              background: '#131317',
              border: '1px solid rgba(255,255,255,0.07)',
              borderRadius: '12px',
              fontSize: '12px',
              color: '#888',
              flexShrink: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#666' }}>Duration</span>
                <span style={{ color: '#ccc', fontVariantNumeric: 'tabular-nums' }}>{formatDuration(currentSong.duration)}</span>
              </div>
              {(currentSong.bpm || currentSong.musicalKey) && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#666' }}>Tempo / Key</span>
                  <span style={{ color: '#24CF5F', fontWeight: '600' }}>
                    {currentSong.bpm ? `${currentSong.bpm} BPM` : ''}{currentSong.bpm && currentSong.musicalKey ? ' · ' : ''}{currentSong.musicalKey || ''}
                  </span>
                </div>
              )}
              <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                <span style={{ color: '#666' }}>File: </span>
                <span style={{ color: '#aaa' }}>{currentSong.filePath.split('/').pop()}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Now Playing Bar */}
      {currentSong && currentView !== 'studio' && (
        <div className="vibba-squircle" style={{
          margin: '0 18px 14px',
          padding: windowWidth < 768 ? '12px 16px' : '14px 22px',
          background: '#111115',
          border: '1px solid rgba(255,255,255,0.06)',
          borderRadius: '18px',
        }}>
          {/* Progress Bar */}
          <div
            onClick={handleSeek}
            onMouseEnter={() => setScrubberHover(true)}
            onMouseLeave={() => setScrubberHover(false)}
            style={{
              width: '100%',
              height: '4px',
              background: '#2a2a2a',
              borderRadius: '2px',
              marginBottom: '16px',
              cursor: 'pointer',
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            {/* Progress fill */}
            <div style={{
              width: `${progress}%`,
              height: '100%',
              background: scrubberHover ? '#24CF5F' : '#fff',
              borderRadius: '2px',
              transition: 'width 0.1s linear, background 0.2s ease',
              position: 'relative',
            }}>
              {/* Scrubber thumb - always visible */}
              <div style={{
                position: 'absolute',
                right: '-6px',
                top: '50%',
                transform: `translateY(-50%) scale(${scrubberHover ? 1 : 0.8})`,
                width: '12px',
                height: '12px',
                background: '#fff',
                borderRadius: '50%',
                boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                cursor: 'pointer',
                transition: 'transform 0.2s ease',
                opacity: scrubberHover ? 1 : 0.9,
              }} />
            </div>
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '20px',
          }}>
            {/* Song Thumbnail */}
            <div style={{
              width: '56px',
              height: '56px',
              background: '#18181d',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '11px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              overflow: 'hidden',
            }}>
              <MediaImage 
                src={currentSong.coverArt} 
                alt={currentSong.title} 
                iconSize={18}
              />



            </div>

            {/* Song Info */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{
                fontWeight: '500',
                fontSize: '15px',
                color: '#fff',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                marginBottom: '4px',
              }}>
                {currentSong.title}
              </div>
              <div style={{
                fontSize: '13px',
                color: '#888',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}>
                {currentSong.artist || 'Unknown Artist'}
              </div>
            </div>

            {/* Playback Controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {/* Shuffle */}
              <button
                onClick={toggleShuffle}
                style={{
                  background: 'none',
                  border: 'none',
                  color: isShuffle ? '#fff' : '#666',
                  cursor: 'pointer',
                  padding: '8px',
                  transition: 'color 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title={isShuffle ? 'Shuffle On' : 'Shuffle Off'}
              >
                <ShuffleIcon size={18} />
              </button>

              {/* Previous */}
              <button
                onClick={playPrevious}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#fff',
                  cursor: 'pointer',
                  padding: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title="Previous"
              >
                <SkipBackIcon size={22} />
              </button>

              {/* Play/Pause */}
              <button
                onClick={togglePlayPause}
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '14px',
                  background: '#fff',
                  color: '#000',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'transform 0.2s',
                }}
                onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
                onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
              >
                {isPlaying ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
              </button>

              {/* Next */}
              <button
                onClick={playNext}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#fff',
                  cursor: 'pointer',
                  padding: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title="Next"
              >
                <SkipForwardIcon size={22} />
              </button>

              {/* Repeat */}
              <button
                onClick={toggleRepeat}
                style={{
                  background: 'none',
                  border: 'none',
                  color: repeatMode !== 'off' ? '#fff' : '#666',
                  cursor: 'pointer',
                  padding: '8px',
                  transition: 'color 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title={
                  repeatMode === 'off' ? 'Repeat Off' :
                    repeatMode === 'all' ? 'Repeat All' :
                      'Repeat One'
                }
              >
                {repeatMode === 'one' ? <RepeatOneIcon size={18} /> : <RepeatIcon size={18} />}
              </button>
            </div>

            {/* Time */}
            <div style={{
              fontSize: '13px',
              color: '#888',
              minWidth: '100px',
              textAlign: 'right',
            }}>
              {formatDuration(currentTime)} / {formatDuration(currentSong.duration)}
            </div>
          </div>
        </div>
      )}

      {/* Edit Playlist Dialog */}
      {showEditPlaylistDialog && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
          }}
          onClick={() => {
            setShowEditPlaylistDialog(false);
            setEditPlaylistName('');
            setEditPlaylistCoverArt(null);
          }}
        >
          <div
            className="vibba-squircle"
            style={{
              background: '#131317',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '18px',
              boxShadow: '0 24px 64px rgba(0,0,0,0.82)',
              padding: '28px',
              width: '450px',
              maxWidth: '90vw',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{
              fontSize: '20px',
              fontWeight: '600',
              marginBottom: '20px',
              marginTop: 0,
            }}>
              Edit Playlist
            </h2>

            {/* Album Art Upload */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{
                display: 'block',
                fontSize: '13px',
                color: '#888',
                marginBottom: '10px',
              }}>
                Cover Art
              </label>
              <div style={{
                display: 'flex',
                gap: '16px',
                alignItems: 'center',
              }}>
                <div
                  onClick={() => document.getElementById('edit-cover-art-input')?.click()}
                  style={{
                    width: '100px',
                    height: '100px',
                    background: editPlaylistCoverArt ? `url(${editPlaylistCoverArt})` : '#18181e',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    borderRadius: '14px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '34px',
                    border: '1.5px dashed rgba(255,255,255,0.18)',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.35)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.18)';
                  }}
                >
                  {!editPlaylistCoverArt && '♫'}
                </div>
                <input
                  id="edit-cover-art-input"
                  type="file"
                  accept="image/*"
                  onChange={handleEditCoverArtSelect}
                  style={{ display: 'none' }}
                />
                <div style={{ flex: 1 }}>
                  <button
                    onClick={() => document.getElementById('edit-cover-art-input')?.click()}
                    style={{
                      padding: '10px 16px',
                      background: '#19191f',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '10px',
                      color: '#fff',
                      cursor: 'pointer',
                      fontSize: '13px',
                      fontWeight: '600',
                      width: '100%',
                      marginBottom: '8px',
                    }}
                  >
                    {editPlaylistCoverArt ? 'Change Image' : 'Upload Image'}
                  </button>
                  {editPlaylistCoverArt && (
                    <button
                      onClick={() => setEditPlaylistCoverArt(null)}
                      style={{
                        padding: '10px 16px',
                        background: '#15151a',
                        border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: '10px',
                        color: '#a1a1aa',
                        cursor: 'pointer',
                        fontSize: '13px',
                        fontWeight: '600',
                        width: '100%',
                      }}
                    >
                      Remove Image
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Playlist Type Toggle */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{
                display: 'block',
                fontSize: '13px',
                color: '#888',
                marginBottom: '8px',
              }}>
                Playlist Type
              </label>
              <div style={{ display: 'flex', gap: '4px', background: '#0e0e12', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '4px' }}>
                {(['general', 'beats'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setEditPlaylistKind(k)}
                    style={{
                      flex: 1,
                      padding: '9px 12px',
                      background: editPlaylistKind === k ? 'rgba(36,207,95,0.16)' : 'transparent',
                      border: editPlaylistKind === k ? '1px solid rgba(36,207,95,0.45)' : '1px solid transparent',
                      borderRadius: '9px',
                      color: editPlaylistKind === k ? '#24CF5F' : '#a1a1aa',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer',
                    }}
                  >
                    {k === 'beats' ? 'Beat Pack (Beats)' : 'General Playlist'}
                  </button>
                ))}
              </div>
            </div>

            {/* Playlist Name Input */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{
                display: 'block',
                fontSize: '13px',
                color: '#888',
                marginBottom: '10px',
              }}>
                Playlist Name
              </label>
              <input
                type="text"
                placeholder="Enter playlist name"
                value={editPlaylistName}
                onChange={(e) => setEditPlaylistName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleEditPlaylistSubmit();
                  } else if (e.key === 'Escape') {
                    setShowEditPlaylistDialog(false);
                    setEditPlaylistName('');
                    setEditPlaylistCoverArt(null);
                  }
                }}
                autoFocus
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  background: '#0b0b0e',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '11px',
                  color: '#fff',
                  fontSize: '14px',
                  outline: 'none',
                }}
              />
            </div>
            <div style={{
              display: 'flex',
              gap: '10px',
              justifyContent: 'flex-end',
            }}>
              <button
                onClick={() => {
                  setShowEditPlaylistDialog(false);
                  setEditPlaylistName('');
                  setEditPlaylistCoverArt(null);
                }}
                style={{
                  padding: '10px 20px',
                  background: '#19191f',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '11px',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '600',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleEditPlaylistSubmit}
                disabled={!editPlaylistName.trim()}
                style={{
                  padding: '10px 22px',
                  background: editPlaylistName.trim() ? '#24CF5F' : '#1e1e24',
                  border: 'none',
                  borderRadius: '11px',
                  color: editPlaylistName.trim() ? '#000' : '#666',
                  cursor: editPlaylistName.trim() ? 'pointer' : 'not-allowed',
                  fontSize: '14px',
                  fontWeight: '700',
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Playlist Dialog */}
      {showCreatePlaylistDialog && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
          }}
          onClick={() => {
            setShowCreatePlaylistDialog(false);
            setNewPlaylistName('');
          }}
        >
          <div
            className="vibba-squircle"
            style={{
              background: '#131317',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '18px',
              boxShadow: '0 24px 64px rgba(0,0,0,0.82)',
              padding: '28px',
              width: '450px',
              maxWidth: '90vw',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{
              fontSize: '20px',
              fontWeight: '600',
              marginBottom: '20px',
              marginTop: 0,
            }}>
              Create New Playlist
            </h2>

            {/* Album Art Upload */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{
                display: 'block',
                fontSize: '13px',
                color: '#888',
                marginBottom: '10px',
              }}>
                Cover Art (optional)
              </label>
              <div style={{
                display: 'flex',
                gap: '16px',
                alignItems: 'center',
              }}>
                <div
                  onClick={() => document.getElementById('cover-art-input')?.click()}
                  style={{
                    width: '100px',
                    height: '100px',
                    background: newPlaylistCoverArt ? `url(${newPlaylistCoverArt})` : '#18181e',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    borderRadius: '14px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '34px',
                    border: '1.5px dashed rgba(255,255,255,0.18)',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.35)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.18)';
                  }}
                >
                  {!newPlaylistCoverArt && '+'}
                </div>
                <input
                  id="cover-art-input"
                  type="file"
                  accept="image/*"
                  onChange={handleCoverArtSelect}
                  style={{ display: 'none' }}
                />
                <div style={{ flex: 1 }}>
                  <button
                    onClick={() => document.getElementById('cover-art-input')?.click()}
                    style={{
                      padding: '10px 16px',
                      background: '#19191f',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '10px',
                      color: '#fff',
                      cursor: 'pointer',
                      fontSize: '13px',
                      fontWeight: '600',
                      width: '100%',
                      marginBottom: '8px',
                    }}
                  >
                    {newPlaylistCoverArt ? 'Change Image' : 'Upload Image'}
                  </button>
                  {newPlaylistCoverArt && (
                    <button
                      onClick={() => setNewPlaylistCoverArt(null)}
                      style={{
                        padding: '10px 16px',
                        background: '#15151a',
                        border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: '10px',
                        color: '#a1a1aa',
                        cursor: 'pointer',
                        fontSize: '13px',
                        fontWeight: '600',
                        width: '100%',
                      }}
                    >
                      Remove Image
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Playlist Type Toggle */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{
                display: 'block',
                fontSize: '13px',
                color: '#888',
                marginBottom: '8px',
              }}>
                Playlist Type
              </label>
              <div style={{ display: 'flex', gap: '4px', background: '#0e0e12', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '4px' }}>
                {(['general', 'beats'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setNewPlaylistKind(k)}
                    style={{
                      flex: 1,
                      padding: '9px 12px',
                      background: newPlaylistKind === k ? 'rgba(36,207,95,0.16)' : 'transparent',
                      border: newPlaylistKind === k ? '1px solid rgba(36,207,95,0.45)' : '1px solid transparent',
                      borderRadius: '9px',
                      color: newPlaylistKind === k ? '#24CF5F' : '#a1a1aa',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer',
                    }}
                  >
                    {k === 'beats' ? 'Beat Pack (Beats)' : 'General Playlist'}
                  </button>
                ))}
              </div>
            </div>

            {/* Playlist Name Input */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{
                display: 'block',
                fontSize: '13px',
                color: '#888',
                marginBottom: '10px',
              }}>
                Playlist Name
              </label>
              <input
                type="text"
                placeholder="Enter playlist name"
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleCreatePlaylistSubmit();
                  } else if (e.key === 'Escape') {
                    setShowCreatePlaylistDialog(false);
                    setNewPlaylistName('');
                    setNewPlaylistCoverArt(null);
                  }
                }}
                autoFocus
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  background: '#0b0b0e',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '11px',
                  color: '#fff',
                  fontSize: '14px',
                  outline: 'none',
                }}
              />
            </div>
            <div style={{
              display: 'flex',
              gap: '10px',
              justifyContent: 'flex-end',
            }}>
              <button
                onClick={() => {
                  setShowCreatePlaylistDialog(false);
                  setNewPlaylistName('');
                  setNewPlaylistCoverArt(null);
                }}
                style={{
                  padding: '10px 20px',
                  background: '#19191f',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '11px',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '600',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleCreatePlaylistSubmit}
                disabled={!newPlaylistName.trim()}
                style={{
                  padding: '10px 22px',
                  background: newPlaylistName.trim() ? '#24CF5F' : '#1e1e24',
                  border: 'none',
                  borderRadius: '11px',
                  color: newPlaylistName.trim() ? '#000' : '#666',
                  cursor: newPlaylistName.trim() ? 'pointer' : 'not-allowed',
                  fontSize: '14px',
                  fontWeight: '700',
                }}
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Add Beats / Songs to Playlist Modal */}
      {showAddSongsModal && selectedPlaylist && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
          }}
          onClick={() => setShowAddSongsModal(false)}
        >
          <div
            className="vibba-squircle"
            style={{
              background: '#131317',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '18px',
              boxShadow: '0 24px 64px rgba(0,0,0,0.82)',
              padding: '24px',
              width: '540px',
              maxWidth: '92vw',
              maxHeight: '80vh',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: '600', margin: 0 }}>
                  Add to {selectedPlaylist.name}
                </h2>
                <div style={{ fontSize: '11px', color: '#71717a', marginTop: '2px' }}>
                  Click or ⌘/Shift+click multiple songs to batch add
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {modalSelectedIds.length > 0 && (
                  <button
                    onClick={async () => {
                      for (const sid of modalSelectedIds) {
                        await window.vibba.addToPlaylist(selectedPlaylist.id, sid);
                      }
                      await loadPlaylistSongs(selectedPlaylist.id);
                      await loadPlaylists();
                      setModalSelectedIds([]);
                    }}
                    style={{
                      background: '#24CF5F',
                      border: 'none',
                      borderRadius: '10px',
                      color: '#000',
                      padding: '8px 14px',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer',
                    }}
                  >
                    Add Selected ({modalSelectedIds.length})
                  </button>
                )}
                <button
                  onClick={() => setShowAddSongsModal(false)}
                  style={{
                    background: '#19191f',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: '#fff',
                    padding: '8px 14px',
                    fontSize: '12px',
                    fontWeight: '600',
                    cursor: 'pointer',
                  }}
                >
                  Done
                </button>
              </div>
            </div>
            <input
              type="text"
              value={addSongsSearch}
              onChange={(e) => setAddSongsSearch(e.target.value)}
              placeholder="Search beats or songs in library..."
              style={{
                width: '100%',
                padding: '10px 14px',
                background: '#0b0b0e',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '11px',
                color: '#fff',
                fontSize: '13px',
                outline: 'none',
              }}
            />
            <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {(() => {
                const modalList = songs.filter(
                  (s) =>
                    !addSongsSearch.trim() ||
                    s.title.toLowerCase().includes(addSongsSearch.toLowerCase()) ||
                    (s.artist || '').toLowerCase().includes(addSongsSearch.toLowerCase())
                );
                return modalList.map((s) => {
                  const alreadyIn = playlistSongs.some((ps) => ps.id === s.id);
                  const isChecked = modalSelectedIds.includes(s.id);
                  return (
                    <div
                      key={s.id}
                      onClick={(e) => {
                        if (alreadyIn) return;
                        if (e.shiftKey && modalLastClickedId) {
                          const aIdx = modalList.findIndex((x) => x.id === modalLastClickedId);
                          const bIdx = modalList.findIndex((x) => x.id === s.id);
                          if (aIdx >= 0 && bIdx >= 0) {
                            const [lo, hi] = [Math.min(aIdx, bIdx), Math.max(aIdx, bIdx)];
                            const addIds = modalList
                              .slice(lo, hi + 1)
                              .filter((x) => !playlistSongs.some((ps) => ps.id === x.id))
                              .map((x) => x.id);
                            setModalSelectedIds((prev) => Array.from(new Set([...prev, ...addIds])));
                          }
                        } else {
                          setModalSelectedIds((prev) =>
                            prev.includes(s.id) ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                          );
                        }
                        setModalLastClickedId(s.id);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '10px 12px',
                        background: isChecked ? 'rgba(36, 207, 95, 0.14)' : '#18181d',
                        border: isChecked ? '1px solid rgba(36, 207, 95, 0.45)' : '1px solid rgba(255,255,255,0.06)',
                        borderRadius: '11px',
                        cursor: alreadyIn ? 'default' : 'pointer',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{
                          fontSize: '13px',
                          fontWeight: '500',
                          color: '#fff',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}>
                          {s.title}
                        </div>
                        <div style={{ fontSize: '11px', color: '#777' }}>
                          {s.artist || 'Unknown'} · {formatDuration(s.duration)}
                        </div>
                      </div>
                      <button
                        disabled={alreadyIn}
                        onClick={async (e) => {
                          e.stopPropagation();
                          await window.vibba.addToPlaylist(selectedPlaylist.id, s.id);
                          await loadPlaylistSongs(selectedPlaylist.id);
                          await loadPlaylists();
                        }}
                        style={{
                          padding: '7px 13px',
                          background: alreadyIn ? '#1f1f25' : '#24CF5F',
                          color: alreadyIn ? '#666' : '#000',
                          border: 'none',
                          borderRadius: '9px',
                          fontSize: '12px',
                          fontWeight: '700',
                          cursor: alreadyIn ? 'default' : 'pointer',
                        }}
                      >
                        {alreadyIn ? 'Added' : '+ Add'}
                      </button>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
