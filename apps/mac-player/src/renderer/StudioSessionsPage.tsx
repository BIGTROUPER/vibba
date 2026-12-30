import React, { useState, useMemo } from 'react';
import { PlayIcon, PauseIcon, PlusIcon, MusicNoteIcon, GridIcon, ListIcon, MoreIcon } from './Icons';
import { MediaImage } from './MediaImage';

export interface StudioSessionSummary {
  id: string;
  title: string;
  bpm: number;
  musicalKey: string;
  masteringPreset: string;
  artist?: string;
  album?: string;
  coverArt?: string | null;
  trackCount?: number;
  clipCount?: number;
  updatedAt?: string | number | Date;
}

interface StudioSessionsPageProps {
  sessions: StudioSessionSummary[];
  previewSessionId: string | null;
  previewLoadingId: string | null;
  onTogglePreviewSession: (sessionId: string) => void;
  onOpenSession: (sessionId: string) => void;
  onCreateSession: () => void;
  onRenameSession: (sessionId: string, nextTitle: string) => Promise<void>;
  onDeleteSession: (sessionId: string) => Promise<void>;
}

export const StudioSessionsPage: React.FC<StudioSessionsPageProps> = ({
  sessions,
  previewSessionId,
  previewLoadingId,
  onTogglePreviewSession,
  onOpenSession,
  onCreateSession,
  onRenameSession,
  onDeleteSession,
}) => {
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [menuSessionId, setMenuSessionId] = useState<string | null>(null);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => {
      const hay = `${s.title} ${s.artist || ''} ${s.album || ''} ${s.musicalKey} ${s.bpm}`.toLowerCase();
      return hay.includes(q);
    });
  }, [sessions, search]);

  const commitRename = async (sessionId: string, origTitle: string) => {
    const clean = editDraft.trim();
    setEditingId(null);
    if (clean && clean !== origTitle) {
      await onRenameSession(sessionId, clean);
    }
  };

  const formatDate = (val?: string | number | Date) => {
    if (!val) return 'Just now';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return 'Recent';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const renderActionMenu = (session: StudioSessionSummary) => {
    if (menuSessionId !== session.id) return null;
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          right: 0,
          top: '100%',
          marginTop: '4px',
          background: '#161618',
          border: '1px solid #2e2e36',
          borderRadius: '8px',
          padding: '5px',
          minWidth: '165px',
          zIndex: 1200,
          boxShadow: '0 10px 28px rgba(0,0,0,0.72)',
          display: 'flex',
          flexDirection: 'column',
          gap: '2px',
        }}
      >
        <button
          onClick={() => {
            setMenuSessionId(null);
            onOpenSession(session.id);
          }}
          style={{ width: '100%', padding: '8px 10px', background: 'transparent', border: 'none', borderRadius: '5px', color: '#fff', fontSize: '12px', fontWeight: '600', textAlign: 'left', cursor: 'pointer' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = '#24242c')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          Open Studio
        </button>
        <button
          onClick={() => {
            setMenuSessionId(null);
            setEditingId(session.id);
            setEditDraft(session.title);
          }}
          style={{ width: '100%', padding: '8px 10px', background: 'transparent', border: 'none', borderRadius: '5px', color: '#e4e4e7', fontSize: '12px', textAlign: 'left', cursor: 'pointer' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = '#24242c')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          Rename Session
        </button>
        <button
          onClick={() => {
            setMenuSessionId(null);
            window.vibba.studioOpenExportsFolder();
          }}
          style={{ width: '100%', padding: '8px 10px', background: 'transparent', border: 'none', borderRadius: '5px', color: '#e4e4e7', fontSize: '12px', textAlign: 'left', cursor: 'pointer' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = '#24242c')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          Open Exports in Finder
        </button>
        <div style={{ height: '1px', background: '#26262e', margin: '3px 4px' }} />
        <button
          onClick={async () => {
            setMenuSessionId(null);
            await onDeleteSession(session.id);
          }}
          style={{ width: '100%', padding: '8px 10px', background: 'transparent', border: 'none', borderRadius: '5px', color: '#f87171', fontSize: '12px', textAlign: 'left', cursor: 'pointer' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = '#24242c')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          Delete Session
        </button>
      </div>
    );
  };

  return (
    <div
      onClick={() => {
        setMenuSessionId(null);
        setHeaderMenuOpen(false);
      }}
      style={{
        flex: 1,
        minHeight: 0,
        background: '#0a0a0a',
        color: '#fff',
        display: 'flex',
        flexDirection: 'column',
        padding: '24px 32px',
        overflowY: 'auto',
      }}
    >
      {/* Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        marginBottom: '22px',
        flexWrap: 'wrap',
      }}>
        <h1 style={{ fontSize: '24px', fontWeight: '700', margin: 0, letterSpacing: '-0.02em' }}>
          Studio Sessions
        </h1>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sessions..."
            style={{
              width: '230px',
              padding: '8px 12px',
              background: '#141416',
              border: '1px solid #282830',
              borderRadius: '8px',
              color: '#fff',
              fontSize: '13px',
              outline: 'none',
            }}
          />

          <div style={{ display: 'flex', background: '#141416', border: '1px solid #282830', borderRadius: '8px', padding: '2px' }}>
            <button
              onClick={() => setViewMode('grid')}
              title="Grid View"
              style={{
                padding: '6px 9px',
                background: viewMode === 'grid' ? '#24242c' : 'transparent',
                border: 'none',
                borderRadius: '6px',
                color: viewMode === 'grid' ? '#fff' : '#71717a',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <GridIcon size={15} />
            </button>
            <button
              onClick={() => setViewMode('list')}
              title="List View"
              style={{
                padding: '6px 9px',
                background: viewMode === 'list' ? '#24242c' : 'transparent',
                border: 'none',
                borderRadius: '6px',
                color: viewMode === 'list' ? '#fff' : '#71717a',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <ListIcon size={15} />
            </button>
          </div>

          <button
            onClick={onCreateSession}
            style={{
              padding: '8px 15px',
              background: '#1db954',
              border: 'none',
              borderRadius: '8px',
              color: '#000',
              fontSize: '13px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <PlusIcon size={15} color="#000" />
            New Session
          </button>

          <div style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setHeaderMenuOpen((v) => !v)}
              title="Studio Menu"
              style={{
                padding: '8px 10px',
                background: '#141416',
                border: '1px solid #282830',
                borderRadius: '8px',
                color: '#d4d4d8',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <MoreIcon size={16} />
            </button>
            {headerMenuOpen && (
              <div style={{
                position: 'absolute',
                right: 0,
                top: '100%',
                marginTop: '6px',
                background: '#161618',
                border: '1px solid #2e2e36',
                borderRadius: '8px',
                padding: '5px',
                minWidth: '205px',
                zIndex: 1200,
                boxShadow: '0 10px 28px rgba(0,0,0,0.72)',
              }}>
                <button
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    window.vibba.studioOpenExportsFolder();
                  }}
                  style={{ width: '100%', padding: '8px 10px', background: 'transparent', border: 'none', borderRadius: '5px', color: '#fff', fontSize: '12px', textAlign: 'left', cursor: 'pointer' }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#24242c')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  Open Studio Exports in Finder
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div style={{
          border: '1px dashed #26262e',
          borderRadius: '12px',
          padding: '56px 24px',
          textAlign: 'center',
          color: '#71717a',
        }}>
          <div style={{ marginBottom: '12px' }}>
            <MusicNoteIcon size={36} color="#3f3f46" />
          </div>
          <div style={{ fontSize: '15px', fontWeight: '600', color: '#e4e4e7', marginBottom: '12px' }}>
            {search ? 'No matching sessions' : 'No studio sessions yet'}
          </div>
          <button
            onClick={onCreateSession}
            style={{
              padding: '9px 18px',
              background: '#1db954',
              border: 'none',
              borderRadius: '8px',
              color: '#000',
              fontSize: '13px',
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            + New Session
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW (Playlist-style square cover cards) */
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))',
          gap: '18px',
        }}>
          {filtered.map((session) => {
            const isEditing = editingId === session.id;
            const isPreviewing = previewSessionId === session.id;
            const isLoadingPreview = previewLoadingId === session.id;
            return (
              <div
                key={session.id}
                onClick={() => !isEditing && onOpenSession(session.id)}
                style={{
                  background: '#141417',
                  border: isPreviewing ? '1px solid #1db954' : '1px solid #202028',
                  borderRadius: '10px',
                  padding: '14px',
                  cursor: isEditing ? 'default' : 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  position: 'relative',
                  transition: 'background 0.15s, border-color 0.15s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#1b1b20')}
                onMouseLeave={(e) => (e.currentTarget.style.background = '#141417')}
              >
                {/* 1:1 Cover Art + Preview Play Button */}
                <div style={{
                  width: '100%',
                  aspectRatio: '1 / 1',
                  borderRadius: '7px',
                  overflow: 'hidden',
                  position: 'relative',
                  background: '#1c1c22',
                }}>
                  <MediaImage key={session.coverArt || session.id} src={session.coverArt || undefined} alt={session.title} iconSize={44} />

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePreviewSession(session.id);
                    }}
                    title={isPreviewing ? 'Stop Preview' : 'Play Session Preview'}
                    style={{
                      position: 'absolute',
                      right: '8px',
                      bottom: '8px',
                      width: '40px',
                      height: '40px',
                      borderRadius: '50%',
                      background: isPreviewing ? '#ffffff' : '#1db954',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      boxShadow: '0 4px 14px rgba(0,0,0,0.55)',
                      opacity: isLoadingPreview ? 0.65 : 1,
                    }}
                  >
                    {isPreviewing ? <PauseIcon size={16} color="#000" /> : <PlayIcon size={16} color="#000" />}
                  </button>
                </div>

                {/* Title + MoreIcon */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '6px' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    {isEditing ? (
                      <input
                        autoFocus
                        value={editDraft}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setEditDraft(e.target.value)}
                        onBlur={() => commitRename(session.id, session.title)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename(session.id, session.title);
                          else if (e.key === 'Escape') setEditingId(null);
                        }}
                        style={{
                          width: '100%',
                          padding: '4px 6px',
                          background: '#0a0a0a',
                          border: '1px solid #1db954',
                          borderRadius: '4px',
                          color: '#fff',
                          fontSize: '13px',
                          fontWeight: '600',
                          outline: 'none',
                        }}
                      />
                    ) : (
                      <>
                        <div style={{
                          fontSize: '14px',
                          fontWeight: '600',
                          color: '#fff',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}>
                          {session.title}
                        </div>
                        <div style={{ fontSize: '11px', color: '#71717a', marginTop: '3px' }}>
                          {session.bpm || 140} BPM · {session.musicalKey || 'F# min'}
                        </div>
                      </>
                    )}
                  </div>

                  <div style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => setMenuSessionId(menuSessionId === session.id ? null : session.id)}
                      title="Session Options"
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#888',
                        cursor: 'pointer',
                        padding: '4px',
                        borderRadius: '5px',
                        display: 'flex',
                        alignItems: 'center',
                      }}
                    >
                      <MoreIcon size={16} />
                    </button>
                    {renderActionMenu(session)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* LIST VIEW */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: '48px minmax(220px, 2fr) 90px 90px 110px 120px 120px 84px',
            gap: '12px',
            padding: '8px 14px',
            fontSize: '11px',
            fontWeight: '600',
            color: '#71717a',
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
            borderBottom: '1px solid #1e1e24',
          }}>
            <span />
            <span>Session Name</span>
            <span>BPM</span>
            <span>Key</span>
            <span>Tracks / Clips</span>
            <span>Mastering</span>
            <span>Updated</span>
            <span style={{ textAlign: 'right' }} />
          </div>

          {filtered.map((session) => {
            const isEditing = editingId === session.id;
            const isPreviewing = previewSessionId === session.id;
            return (
              <div
                key={session.id}
                onClick={() => !isEditing && onOpenSession(session.id)}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '48px minmax(220px, 2fr) 90px 90px 110px 120px 120px 84px',
                  gap: '12px',
                  alignItems: 'center',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: '#111114',
                  border: isPreviewing ? '1px solid #1db954' : '1px solid #1d1d24',
                  cursor: isEditing ? 'default' : 'pointer',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#18181d')}
                onMouseLeave={(e) => (e.currentTarget.style.background = '#111114')}
              >
                <div style={{ width: '40px', height: '40px', borderRadius: '6px', overflow: 'hidden', background: '#1c1c22' }}>
                  <MediaImage key={session.coverArt || session.id} src={session.coverArt || undefined} alt={session.title} iconSize={16} />
                </div>

                <div style={{ minWidth: 0 }}>
                  {isEditing ? (
                    <input
                      autoFocus
                      value={editDraft}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setEditDraft(e.target.value)}
                      onBlur={() => commitRename(session.id, session.title)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(session.id, session.title);
                        else if (e.key === 'Escape') setEditingId(null);
                      }}
                      style={{
                        width: '100%',
                        padding: '5px 8px',
                        background: '#0a0a0a',
                        border: '1px solid #1db954',
                        borderRadius: '5px',
                        color: '#fff',
                        fontSize: '14px',
                        fontWeight: '600',
                        outline: 'none',
                      }}
                    />
                  ) : (
                    <>
                      <div style={{ fontSize: '14px', fontWeight: '600', color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {session.title}
                      </div>
                      {session.artist && <div style={{ fontSize: '11px', color: '#71717a' }}>{session.artist}</div>}
                    </>
                  )}
                </div>

                <div style={{ fontSize: '13px', color: '#d4d4d8', fontVariantNumeric: 'tabular-nums' }}>{session.bpm || 140}</div>
                <div style={{ fontSize: '13px', color: '#1db954', fontWeight: '600' }}>{session.musicalKey || 'F# min'}</div>
                <div style={{ fontSize: '12px', color: '#a1a1aa' }}>{session.trackCount ?? 0} tr · {session.clipCount ?? 0} cl</div>
                <div style={{ fontSize: '11px', color: '#a1a1aa', textTransform: 'capitalize' }}>
                  {session.masteringPreset === 'none' ? 'Clean' : session.masteringPreset.replace('-', ' ')}
                </div>
                <div style={{ fontSize: '12px', color: '#71717a' }}>{formatDate(session.updatedAt)}</div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px', position: 'relative' }} onClick={(e) => e.stopPropagation()}>
                  <button
                    title={isPreviewing ? 'Stop Preview' : 'Play Session Preview'}
                    onClick={() => onTogglePreviewSession(session.id)}
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '50%',
                      background: isPreviewing ? '#fff' : '#1db954',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    {isPreviewing ? <PauseIcon size={12} color="#000" /> : <PlayIcon size={12} color="#000" />}
                  </button>
                  <button
                    title="Session Options"
                    onClick={() => setMenuSessionId(menuSessionId === session.id ? null : session.id)}
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '6px',
                      background: 'transparent',
                      border: 'none',
                      color: '#888',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <MoreIcon size={16} />
                  </button>
                  {renderActionMenu(session)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
