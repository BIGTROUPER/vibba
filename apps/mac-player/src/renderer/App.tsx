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
} from './Icons';

interface Song {
  id: string;
  title: string;
  artist?: string;
  album?: string;
  duration?: number;
  filePath: string;
  coverArt?: string;
}

type RepeatMode = 'off' | 'all' | 'one';


interface SortableSongItemProps {
  song: Song;
  index: number;
  currentSong: Song | null;
  isPlaying: boolean;
  favorites: Song[];
  songMenuOpen: string | null;
  windowWidth: number;
  playSong: (song: Song, index: number) => void;
  formatDuration: (seconds?: number) => string;
  handleToggleFavoriteClick: (songId: string, event?: React.MouseEvent) => void;
  setSongMenuOpen: (id: string | null) => void;
  handleRevealInFinder: (filePath: string, e: React.MouseEvent) => void;
}

const SortableSongItem: React.FC<SortableSongItemProps> = ({
  song,
  index,
  currentSong,
  isPlaying,
  favorites,
  songMenuOpen,
  windowWidth,
  playSong,
  formatDuration,
  handleToggleFavoriteClick,
  setSongMenuOpen,
  handleRevealInFinder
}) => {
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

  return (
    <div
      ref={setNodeRef}
      style={{ ...style, outline: 'none' }}
      {...attributes}
      {...listeners}
    >
      <div
        onClick={() => playSong(song, index)}
        style={{
          padding: '12px 16px',
          background: currentSong?.id === song.id ? '#1a1a1a' : 'transparent',
          borderRadius: '6px',
          cursor: 'pointer',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          transition: 'all 0.2s',
          gap: '12px',
        }}
        onMouseEnter={(e) => {
          if (currentSong?.id !== song.id) {
            e.currentTarget.style.background = '#151515';
          }
        }}
        onMouseLeave={(e) => {
          if (currentSong?.id !== song.id) {
            e.currentTarget.style.background = 'transparent';
          }
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
          {/* Drag Handle */}
          <div style={{
            color: '#444',
            cursor: 'grab',
            fontSize: '18px',
            display: 'flex',
            alignItems: 'center',
          }}>
            ⋮⋮
          </div>

          <div style={{
            width: '40px',
            height: '40px',
            background: '#222',
            borderRadius: '4px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            fontSize: '18px',
          }}>
            {currentSong?.id === song.id && isPlaying ? '▶' : '♫'}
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
              // Stop propagation to prevent drag start on button click if listener is on parent
              // But here listeners are on parent div.
              // We need to make sure buttons don't trigger drag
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
              <div style={{
                position: 'absolute',
                right: 0,
                top: '100%',
                marginTop: '4px',
                background: '#1a1a1a',
                border: '1px solid #333',
                borderRadius: '6px',
                padding: '4px',
                minWidth: '180px',
                zIndex: 1000,
                boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
              }}>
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
  const [currentView, setCurrentView] = useState<'songs' | 'favorites' | 'playlists'>('songs');
  const [favorites, setFavorites] = useState<Song[]>([]);
  const [showCreatePlaylistDialog, setShowCreatePlaylistDialog] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistCoverArt, setNewPlaylistCoverArt] = useState<string | null>(null);
  const [playlistViewMode, setPlaylistViewMode] = useState<'list' | 'grid'>('grid');
  const [selectedPlaylist, setSelectedPlaylist] = useState<any | null>(null);
  const [playlistSongs, setPlaylistSongs] = useState<Song[]>([]);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  const [scrubberHover, setScrubberHover] = useState(false);
  const [showEditPlaylistDialog, setShowEditPlaylistDialog] = useState(false);
  const [editPlaylistName, setEditPlaylistName] = useState('');
  const [editPlaylistCoverArt, setEditPlaylistCoverArt] = useState<string | null>(null);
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

  // ... rest of the file ... (Wait, I need to check where I am starting replacing)
  // I will start replacing from line 1 of App.tsx but that is too much.
  // I can only replace sections.
  // I need to be careful with the instruction "Use this tool ONLY when you are making a SINGLE CONTIGUOUS block of edits".
  // I need to add imports, the SortableSongItem component, and modify the App component state/sensors, AND modify the render method for playlist songs.
  // This is not a single contiguous block. I should use multi_replace_file_content.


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
      // Short delay to show the loading screen
      setTimeout(() => setIsLoading(false), 1000);
    };
    initialize();

    // Listen for scan progress
    window.vibba.onScanProgress((data) => {
      setScanProgress(data);
    });

    // Handle window resize
    const handleResize = () => {
      setWindowWidth(window.innerWidth);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const loadConfig = async () => {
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

  const handleCreatePlaylist = async () => {
    setShowCreatePlaylistDialog(true);
    setShowPlaylistMenu(false);
  };

  const handleCreatePlaylistSubmit = async () => {
    if (newPlaylistName.trim()) {
      await window.vibba.createPlaylist(newPlaylistName.trim(), newPlaylistCoverArt);
      await loadPlaylists();
      setNewPlaylistName('');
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
    setEditPlaylistCoverArt(selectedPlaylist.coverArt || null);
    setShowEditPlaylistDialog(true);
  };

  const handleEditPlaylistSubmit = async () => {
    if (!selectedPlaylist || !editPlaylistName.trim()) return;

    await window.vibba.updatePlaylist(selectedPlaylist.id, {
      name: editPlaylistName.trim(),
      coverArt: editPlaylistCoverArt,
    });

    // Update local state
    setSelectedPlaylist({
      ...selectedPlaylist,
      name: editPlaylistName.trim(),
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

    const files = Array.from(e.dataTransfer.files);
    const audioFiles = files.filter(file => {
      const ext = file.name.toLowerCase().split('.').pop();
      return ['mp3', 'flac', 'wav', 'ogg', 'aac', 'm4a', 'wma', 'opus'].includes(ext || '');
    });

    if (audioFiles.length === 0) {
      alert('No audio files found. Please drop MP3, FLAC, WAV, OGG, AAC, M4A, WMA, or OPUS files.');
      return;
    }

    if (!musicDir) {
      alert('Please set a music directory first before adding files.');
      return;
    }

    try {
      setIsScanning(true);
      const filePaths = audioFiles.map(file => file.path);
      const result = await window.vibba.importFiles(filePaths);

      alert(`Import complete!\nImported: ${result.imported}\nFailed/Skipped: ${result.failed}`);
      await loadSongs();
    } catch (error: any) {
      alert(`Error importing files: ${error.message}`);
    } finally {
      setIsScanning(false);
    }
  };

  const handleRevealInFinder = async (filePath: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await window.vibba.revealInFinder(filePath);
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
      fontFamily: 'system-ui, -apple-system, sans-serif',
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      background: '#0a0a0a',
      color: 'white',
    }}>
      {/* Header */}
      <div style={{
        padding: windowWidth < 768 ? '15px 20px' : '20px 30px',
        borderBottom: '1px solid rgba(255,255,255,0.05)',
        background: '#141414',
        WebkitAppRegion: 'drag',
      } as React.CSSProperties}>
        <div style={{
          display: 'flex',
          flexDirection: windowWidth < 768 ? 'column' : 'row',
          justifyContent: 'space-between',
          alignItems: windowWidth < 768 ? 'stretch' : 'center',
          marginBottom: windowWidth < 768 ? '15px' : '20px',
          gap: windowWidth < 768 ? '15px' : '0',
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: windowWidth < 768 ? '10px' : '20px',
            WebkitAppRegion: 'no-drag',
            flexWrap: 'wrap',
          } as React.CSSProperties}>
            <img src={vibbaLogoUrl} alt="Vibba" style={{ height: '32px' }} />

            {/* View Switcher */}
            {musicDir && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  onClick={() => {
                    setCurrentView('songs');
                    setFilteredSongs(songs);
                    setSelectedPlaylist(null);
                  }}
                  style={{
                    padding: '8px 16px',
                    background: currentView === 'songs' ? '#333' : 'transparent',
                    border: '1px solid #333',
                    borderRadius: '6px',
                    color: '#fff',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: '500',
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
                    padding: '8px 16px',
                    background: currentView === 'favorites' ? '#333' : 'transparent',
                    border: '1px solid #333',
                    borderRadius: '6px',
                    color: '#fff',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: '500',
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
                    padding: '8px 16px',
                    background: currentView === 'playlists' ? '#333' : 'transparent',
                    border: '1px solid #333',
                    borderRadius: '6px',
                    color: '#fff',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: '500',
                    transition: 'all 0.2s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <ListIcon size={14} />
                  Playlists
                </button>
              </div>
            )}
          </div>
          <div style={{
            display: 'flex',
            gap: '10px',
            WebkitAppRegion: 'no-drag',
            flexWrap: 'wrap',
          } as React.CSSProperties}>
            <button
              onClick={handleSelectDirectory}
              style={{
                padding: '10px 20px',
                background: '#222',
                border: '1px solid #333',
                borderRadius: '6px',
                color: '#fff',
                cursor: 'pointer',
                fontWeight: '500',
                fontSize: '13px',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = '#2a2a2a'}
              onMouseLeave={(e) => e.currentTarget.style.background = '#222'}
            >
              {!musicDir ? 'Select Music Directory' : 'Change Directory'}
            </button>
            {musicDir && (
              <>
                <button
                  onClick={handleScan}
                  disabled={isScanning}
                  style={{
                    padding: '10px 20px',
                    background: '#222',
                    border: '1px solid #333',
                    borderRadius: '6px',
                    color: '#fff',
                    cursor: isScanning ? 'not-allowed' : 'pointer',
                    fontWeight: '500',
                    fontSize: '13px',
                    opacity: isScanning ? 0.5 : 1,
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => !isScanning && (e.currentTarget.style.background = '#2a2a2a')}
                  onMouseLeave={(e) => !isScanning && (e.currentTarget.style.background = '#222')}
                >
                  {isScanning ? 'Scanning...' : 'Scan Library'}
                </button>
                <button
                  onClick={handleSync}
                  style={{
                    padding: '10px 20px',
                    background: '#222',
                    border: '1px solid #333',
                    borderRadius: '6px',
                    color: '#fff',
                    cursor: 'pointer',
                    fontWeight: '500',
                    fontSize: '13px',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = '#2a2a2a'}
                  onMouseLeave={(e) => e.currentTarget.style.background = '#222'}
                >
                  Sync
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search Bar */}
        {musicDir && (
          <input
            type="text"
            placeholder="Search songs, artists, albums..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '12px 16px',
              background: '#1a1a1a',
              border: '1px solid #2a2a2a',
              borderRadius: '6px',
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
          padding: windowWidth < 768 ? '12px 20px' : '12px 30px',
          background: '#141414',
          fontSize: '13px',
          color: '#888',
          borderBottom: '1px solid rgba(255,255,255,0.05)',
        }}>
          Scanning: {scanProgress.current} / {scanProgress.total} - {scanProgress.file}
        </div>
      )}

      {/* Main Content Area with Sidebar */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Song List */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: windowWidth < 768 ? '15px 20px' : '20px 30px',
            position: 'relative',
          }}
        >
          {/* Drag overlay */}
          {isDraggingOver && (
            <div style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(29, 185, 84, 0.1)',
              border: '3px dashed #1db954',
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
                border: '2px solid #1db954',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: '48px', marginBottom: '10px' }}>🎵</div>
                <div style={{ fontSize: '18px', fontWeight: '600', color: '#1db954' }}>
                  Drop audio files here
                </div>
                <div style={{ fontSize: '14px', color: '#888', marginTop: '8px' }}>
                  MP3, FLAC, WAV, OGG, AAC, M4A, WMA, OPUS
                </div>
              </div>
            </div>
          )}
          {(() => {
            // Playlists View
            if (currentView === 'playlists') {
              return (
                <div>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '20px',
                  }}>
                    <h2 style={{ fontSize: '24px', fontWeight: '600', margin: 0 }}>
                      {selectedPlaylist ? selectedPlaylist.name : 'Playlists'}
                    </h2>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                      {selectedPlaylist ? (
                        <>
                          <button
                            onClick={handleEditPlaylist}
                            style={{
                              padding: '10px 20px',
                              background: '#222',
                              border: '1px solid #333',
                              borderRadius: '6px',
                              color: '#fff',
                              cursor: 'pointer',
                              fontSize: '13px',
                              fontWeight: '500',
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
                              padding: '10px 20px',
                              background: '#222',
                              border: '1px solid #333',
                              borderRadius: '6px',
                              color: '#fff',
                              cursor: 'pointer',
                              fontSize: '13px',
                              fontWeight: '500',
                            }}
                          >
                            Back to Playlists
                          </button>
                        </>
                      ) : (
                        <>
                          {/* View Toggle */}
                          <div style={{ display: 'flex', gap: '4px', background: '#1a1a1a', borderRadius: '6px', padding: '4px' }}>
                            <button
                              onClick={() => setPlaylistViewMode('grid')}
                              style={{
                                padding: '6px 10px',
                                background: playlistViewMode === 'grid' ? '#333' : 'transparent',
                                border: 'none',
                                borderRadius: '4px',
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
                                background: playlistViewMode === 'list' ? '#333' : 'transparent',
                                border: 'none',
                                borderRadius: '4px',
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
                              padding: '10px 20px',
                              background: '#222',
                              border: '1px solid #333',
                              borderRadius: '6px',
                              color: '#fff',
                              cursor: 'pointer',
                              fontSize: '13px',
                              fontWeight: '500',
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
                            {playlistSongs.map((song, index) => (
                              <SortableSongItem
                                key={song.id}
                                song={song}
                                index={index}
                                currentSong={currentSong ? currentSong : null}
                                isPlaying={isPlaying}
                                favorites={favorites}
                                songMenuOpen={songMenuOpen}
                                windowWidth={windowWidth}
                                playSong={(s, i) => {
                                  // Update context first
                                  setFilteredSongs(playlistSongs);
                                  // Use setTimeout to ensure state update has processed ref updates in effect
                                  setTimeout(() => {
                                    playSong(s, i);
                                  }, 0);
                                }}
                                formatDuration={formatDuration}
                                handleToggleFavoriteClick={handleToggleFavoriteClick}
                                setSongMenuOpen={setSongMenuOpen}
                                handleRevealInFinder={handleRevealInFinder}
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
                        gap: '20px',
                      }}>
                        {playlists.map((playlist) => (
                          <div
                            key={playlist.id}
                            onClick={async () => {
                              setSelectedPlaylist(playlist);
                              await loadPlaylistSongs(playlist.id);
                            }}
                            style={{
                              background: '#1a1a1a',
                              borderRadius: '8px',
                              cursor: 'pointer',
                              transition: 'all 0.2s',
                              padding: '16px',
                              display: 'flex',
                              flexDirection: 'column',
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = '#222'}
                            onMouseLeave={(e) => e.currentTarget.style.background = '#1a1a1a'}
                          >
                            <div style={{
                              width: '100%',
                              aspectRatio: '1',
                              background: '#2a2a2a',
                              borderRadius: '6px',
                              marginBottom: '12px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '48px',
                              backgroundImage: playlist.coverArt ? `url(${playlist.coverArt})` : 'none',
                              backgroundSize: 'cover',
                              backgroundPosition: 'center',
                              position: 'relative',
                            }}>
                              {!playlist.coverArt && '♫'}
                              {/* Play button overlay */}
                              <div
                                onClick={(e) => handlePlayPlaylist(playlist.id, e)}
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  background: 'rgba(0,0,0,0.5)',
                                  borderRadius: '6px',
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
                                  width: '56px',
                                  height: '56px',
                                  borderRadius: '50%',
                                  background: '#1db954',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: '#fff',
                                  boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
                                }}>
                                  <PlayIcon size={28} color="#fff" />
                                </div>
                              </div>
                            </div>
                            <div style={{
                              fontSize: '16px',
                              fontWeight: '600',
                              marginBottom: '4px',
                              color: '#fff',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}>
                              {playlist.name}
                            </div>
                            <div style={{
                              fontSize: '13px',
                              color: '#888',
                            }}>
                              {playlist.songCount || 0} songs
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      // List View
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {playlists.map((playlist) => (
                          <div
                            key={playlist.id}
                            onClick={async () => {
                              setSelectedPlaylist(playlist);
                              await loadPlaylistSongs(playlist.id);
                            }}
                            style={{
                              padding: '12px 16px',
                              background: '#1a1a1a',
                              borderRadius: '8px',
                              cursor: 'pointer',
                              transition: 'all 0.2s',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '16px',
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = '#222'}
                            onMouseLeave={(e) => e.currentTarget.style.background = '#1a1a1a'}
                          >
                            <div style={{
                              width: '56px',
                              height: '56px',
                              background: '#2a2a2a',
                              borderRadius: '6px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '24px',
                              flexShrink: 0,
                              backgroundImage: playlist.coverArt ? `url(${playlist.coverArt})` : 'none',
                              backgroundSize: 'cover',
                              backgroundPosition: 'center',
                            }}>
                              {!playlist.coverArt && '♫'}
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{
                                fontSize: '16px',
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
                                fontSize: '13px',
                                color: '#888',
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
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {displaySongs.map((song, index) => (
                  <div
                    key={song.id}
                    onClick={() => playSong(song, index)}
                    style={{
                      padding: '12px 16px',
                      background: currentSong?.id === song.id ? '#1a1a1a' : 'transparent',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      transition: 'all 0.2s',
                      gap: '12px',
                    }}
                    onMouseEnter={(e) => {
                      if (currentSong?.id !== song.id) {
                        e.currentTarget.style.background = '#151515';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (currentSong?.id !== song.id) {
                        e.currentTarget.style.background = 'transparent';
                      }
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                      <div style={{
                        width: '40px',
                        height: '40px',
                        background: '#222',
                        borderRadius: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        fontSize: '18px',
                      }}>
                        {currentSong?.id === song.id && isPlaying ? '▶' : '♫'}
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
                      <span style={{
                        fontSize: '13px',
                        color: '#888',
                        minWidth: '45px',
                        textAlign: 'right',
                        display: windowWidth < 480 ? 'none' : 'block'
                      }}>{formatDuration(song.duration)}</span>
                      <button
                        onClick={(e) => handleToggleFavoriteClick(song.id, e)}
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
                          <div style={{
                            position: 'absolute',
                            right: 0,
                            top: '100%',
                            marginTop: '4px',
                            background: '#1a1a1a',
                            border: '1px solid #333',
                            borderRadius: '6px',
                            padding: '4px',
                            minWidth: '180px',
                            zIndex: 1000,
                            boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                          }}>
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
                ))}
              </div>
            );

          })()}
        </div>

        {/* Right Sidebar */}
        {currentSong && windowWidth >= 900 && (
          <div style={{
            width: '320px',
            background: '#141414',
            borderLeft: '1px solid rgba(255,255,255,0.05)',
            padding: '30px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
          }}>
            {/* Album Art with Play/Pause Overlay */}
            <div style={{
              width: '100%',
              aspectRatio: '1',
              background: '#222',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '80px',
              position: 'relative',
              cursor: 'pointer',
            }}
              onClick={togglePlayPause}
            >
              ♫
              {/* Play/Pause Overlay */}
              <div style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(0,0,0,0.5)',
                borderRadius: '8px',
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
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  background: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#000',
                }}>
                  {isPlaying ? <PauseIcon size={28} /> : <PlayIcon size={28} />}
                </div>
              </div>
            </div>

            {/* Song Details */}
            <div>
              <div style={{
                fontSize: '20px',
                fontWeight: '600',
                marginBottom: '8px',
                color: '#fff',
              }}>
                {currentSong.title}
              </div>
              <div style={{
                fontSize: '14px',
                color: '#888',
                marginBottom: '4px',
              }}>
                {currentSong.artist || 'Unknown Artist'}
              </div>
              {currentSong.album && (
                <div style={{
                  fontSize: '14px',
                  color: '#888',
                }}>
                  {currentSong.album}
                </div>
              )}
            </div>

            {/* Actions */}
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}>
              <button
                onClick={() => handleToggleFavoriteClick(currentSong.id)}
                style={{
                  padding: '12px 16px',
                  background: '#222',
                  border: '1px solid #333',
                  borderRadius: '6px',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = '#2a2a2a'}
                onMouseLeave={(e) => e.currentTarget.style.background = '#222'}
              >
                <HeartIcon
                  size={16}
                  filled={favorites.some(f => f.id === currentSong.id)}
                />
                {favorites.some(f => f.id === currentSong.id) ? 'Remove from Favorites' : 'Add to Favorites'}
              </button>

              <div style={{ position: 'relative' }}>
                <button
                  onClick={() => setShowPlaylistMenu(!showPlaylistMenu)}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    background: '#222',
                    border: '1px solid #333',
                    borderRadius: '6px',
                    color: '#fff',
                    cursor: 'pointer',
                    fontSize: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = '#2a2a2a'}
                  onMouseLeave={(e) => e.currentTarget.style.background = '#222'}
                >
                  <ListIcon size={16} />
                  Add to Playlist
                </button>

                {showPlaylistMenu && (
                  <div style={{
                    position: 'absolute',
                    bottom: '100%',
                    left: 0,
                    right: 0,
                    marginBottom: '8px',
                    background: '#1a1a1a',
                    border: '1px solid #333',
                    borderRadius: '6px',
                    padding: '8px',
                    maxHeight: '200px',
                    overflowY: 'auto',
                    zIndex: 1000,
                  }}>
                    <button
                      onClick={handleCreatePlaylist}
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
                        marginBottom: '4px',
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = '#222'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                    >
                      <PlusIcon size={14} />
                      Create New Playlist
                    </button>

                    {playlists.length > 0 && (
                      <div style={{
                        height: '1px',
                        background: '#333',
                        margin: '4px 0',
                      }} />
                    )}

                    {playlists.map((playlist) => (
                      <button
                        key={playlist.id}
                        onClick={() => handleAddToPlaylist(playlist.id)}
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
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = '#222'}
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
              padding: '16px',
              background: '#1a1a1a',
              borderRadius: '6px',
              fontSize: '13px',
              color: '#888',
            }}>
              <div style={{ marginBottom: '8px' }}>
                <span style={{ color: '#666' }}>Duration: </span>
                {formatDuration(currentSong.duration)}
              </div>
              <div>
                <span style={{ color: '#666' }}>File: </span>
                {currentSong.filePath.split('/').pop()}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Now Playing Bar */}
      {currentSong && (
        <div style={{
          padding: windowWidth < 768 ? '12px 20px' : '16px 30px',
          background: '#141414',
          borderTop: '1px solid rgba(255,255,255,0.05)',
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
              background: scrubberHover ? '#1db954' : '#fff',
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
            {/* Song Info */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{
                fontWeight: '500',
                fontSize: '14px',
                color: '#fff',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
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
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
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
            style={{
              background: '#1a1a1a',
              border: '1px solid #333',
              borderRadius: '12px',
              padding: '30px',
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
                    background: editPlaylistCoverArt ? `url(${editPlaylistCoverArt})` : '#2a2a2a',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '36px',
                    border: '2px dashed #444',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#666';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#444';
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
                      background: '#222',
                      border: '1px solid #333',
                      borderRadius: '6px',
                      color: '#fff',
                      cursor: 'pointer',
                      fontSize: '13px',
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
                        background: 'transparent',
                        border: '1px solid #333',
                        borderRadius: '6px',
                        color: '#888',
                        cursor: 'pointer',
                        fontSize: '13px',
                        width: '100%',
                      }}
                    >
                      Remove Image
                    </button>
                  )}
                </div>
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
                  padding: '12px 16px',
                  background: '#0a0a0a',
                  border: '1px solid #333',
                  borderRadius: '6px',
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
                  background: 'transparent',
                  border: '1px solid #333',
                  borderRadius: '6px',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleEditPlaylistSubmit}
                disabled={!editPlaylistName.trim()}
                style={{
                  padding: '10px 20px',
                  background: editPlaylistName.trim() ? '#fff' : '#333',
                  border: 'none',
                  borderRadius: '6px',
                  color: editPlaylistName.trim() ? '#000' : '#666',
                  cursor: editPlaylistName.trim() ? 'pointer' : 'not-allowed',
                  fontSize: '14px',
                  fontWeight: '600',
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
            style={{
              background: '#1a1a1a',
              border: '1px solid #333',
              borderRadius: '12px',
              padding: '30px',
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
                    background: newPlaylistCoverArt ? `url(${newPlaylistCoverArt})` : '#2a2a2a',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '36px',
                    border: '2px dashed #444',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#666';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#444';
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
                      background: '#222',
                      border: '1px solid #333',
                      borderRadius: '6px',
                      color: '#fff',
                      cursor: 'pointer',
                      fontSize: '13px',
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
                        background: 'transparent',
                        border: '1px solid #333',
                        borderRadius: '6px',
                        color: '#888',
                        cursor: 'pointer',
                        fontSize: '13px',
                        width: '100%',
                      }}
                    >
                      Remove Image
                    </button>
                  )}
                </div>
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
                  padding: '12px 16px',
                  background: '#0a0a0a',
                  border: '1px solid #333',
                  borderRadius: '6px',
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
                  background: 'transparent',
                  border: '1px solid #333',
                  borderRadius: '6px',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleCreatePlaylistSubmit}
                disabled={!newPlaylistName.trim()}
                style={{
                  padding: '10px 20px',
                  background: newPlaylistName.trim() ? '#fff' : '#333',
                  border: 'none',
                  borderRadius: '6px',
                  color: newPlaylistName.trim() ? '#000' : '#666',
                  cursor: newPlaylistName.trim() ? 'pointer' : 'not-allowed',
                  fontSize: '14px',
                  fontWeight: '600',
                }}
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
