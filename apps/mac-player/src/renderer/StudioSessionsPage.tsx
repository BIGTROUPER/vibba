import React, { useState, useMemo, useRef, useEffect } from 'react';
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
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [lastClickedId, setLastClickedId] = useState<string | null>(null);
  const [marqueeBox, setMarqueeBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const pageRef = useRef<HTMLDivElement | null>(null);
  const marqueeRef = useRef<{
    startX: number;
    startY: number;
    currX: number;
    currY: number;
    additive: boolean;
    baseIds: string[];
    moved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => {
      const hay = `${s.title} ${s.artist || ''} ${s.album || ''} ${s.musicalKey} ${s.bpm}`.toLowerCase();
      return hay.includes(q);
    });
  }, [sessions, search]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const handleSessionCardClick = (e: React.MouseEvent, sessionId: string) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (editingId === sessionId) return;

    if (e.metaKey || e.ctrlKey) {
      e.stopPropagation();
      setSelectedIds((prev) =>
        prev.includes(sessionId) ? prev.filter((id) => id !== sessionId) : [...prev, sessionId]
      );
      setLastClickedId(sessionId);
      return;
    }

    if (e.shiftKey) {
      e.stopPropagation();
      const anchor = lastClickedId || selectedIds[0];
      const aIdx = filtered.findIndex((s) => s.id === anchor);
      const bIdx = filtered.findIndex((s) => s.id === sessionId);
      if (aIdx >= 0 && bIdx >= 0) {
        const [lo, hi] = [Math.min(aIdx, bIdx), Math.max(aIdx, bIdx)];
        const range = filtered.slice(lo, hi + 1).map((s) => s.id);
        setSelectedIds((prev) => Array.from(new Set([...prev, ...range])));
      } else {
        setSelectedIds((prev) => (prev.includes(sessionId) ? prev : [...prev, sessionId]));
      }
      setLastClickedId(sessionId);
      return;
    }

    setSelectedIds([]);
    onOpenSession(sessionId);
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const m = marqueeRef.current;
      const container = pageRef.current;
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
      m.currX = currX;
      m.currY = currY;
      const left = Math.min(m.startX, currX);
      const top = Math.min(m.startY, currY);
      const width = Math.abs(currX - m.startX);
      const height = Math.abs(currY - m.startY);
      setMarqueeBox({ left, top, width, height });

      const vLeft = Math.min(m.startX, currX) - container.scrollLeft + rect.left;
      const vRight = vLeft + width;
      const vTop = Math.min(m.startY, currY) - container.scrollTop + rect.top;
      const vBottom = vTop + height;

      const hitIds: string[] = [];
      container.querySelectorAll<HTMLElement>('[data-session-id]').forEach((el) => {
        const sid = el.dataset.sessionId;
        if (!sid) return;
        const r = el.getBoundingClientRect();
        if (r.left < vRight && r.right > vLeft && r.top < vBottom && r.bottom > vTop) {
          hitIds.push(sid);
        }
      });
      setSelectedIds(m.additive ? Array.from(new Set([...m.baseIds, ...hitIds])) : hitIds);
    };

    const onUp = () => {
      const m = marqueeRef.current;
      if (!m) return;
      marqueeRef.current = null;
      document.body.classList.remove('is-dragging');
      setMarqueeBox(null);
      if (m.moved) {
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 60);
      } else if (!m.additive) {
        setSelectedIds([]);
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
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedIds(filtered.map((s) => s.id));
      } else if (e.key === 'Escape' && selectedIds.length > 0) {
        setSelectedIds([]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filtered, selectedIds.length]);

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
        className="vibba-squircle"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          right: 0,
          top: '100%',
          marginTop: '6px',
          background: '#151515',
          border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: '12px',
          padding: '5px',
          minWidth: '170px',
          zIndex: 1200,
          boxShadow: '0 14px 36px rgba(0,0,0,0.75)',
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
          style={{ width: '100%', padding: '8px 10px', background: 'transparent', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px', fontWeight: '600', textAlign: 'left', cursor: 'pointer' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = '#242424')}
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
          style={{ width: '100%', padding: '8px 10px', background: 'transparent', border: 'none', borderRadius: '8px', color: '#e4e4e7', fontSize: '12px', textAlign: 'left', cursor: 'pointer' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = '#242424')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          Rename Session
        </button>
        <button
          onClick={() => {
            setMenuSessionId(null);
            window.vibba.studioOpenExportsFolder();
          }}
          style={{ width: '100%', padding: '8px 10px', background: 'transparent', border: 'none', borderRadius: '8px', color: '#e4e4e7', fontSize: '12px', textAlign: 'left', cursor: 'pointer' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = '#242424')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          Open Exports in Finder
        </button>
        <div style={{ height: '1px', background: 'rgba(255,255,255,0.08)', margin: '3px 4px' }} />
        <button
          onClick={async () => {
            setMenuSessionId(null);
            await onDeleteSession(session.id);
          }}
          style={{ width: '100%', padding: '8px 10px', background: 'transparent', border: 'none', borderRadius: '8px', color: '#f87171', fontSize: '12px', textAlign: 'left', cursor: 'pointer' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = '#242424')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          Delete Session
        </button>
      </div>
    );
  };

  return (
    <div style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#0a0a0a' }}>
    <div
      ref={pageRef}
      onMouseDown={(e) => {
        if (e.button !== 0) return;
        const target = e.target as HTMLElement;
        if (target.closest('button, input, textarea, select')) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left + e.currentTarget.scrollLeft;
        const y = e.clientY - rect.top + e.currentTarget.scrollTop;
        marqueeRef.current = {
          startX: x,
          startY: y,
          currX: x,
          currY: y,
          additive: e.metaKey || e.ctrlKey || e.shiftKey,
          baseIds: selectedIds,
          moved: false,
        };
      }}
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
        position: 'relative',
      }}
    >
      {marqueeBox && (
        <div
          style={{
            position: 'absolute',
            left: `${marqueeBox.left}px`,
            top: `${marqueeBox.top}px`,
            width: `${marqueeBox.width}px`,
            height: `${marqueeBox.height}px`,
            border: '1.5px solid #24CF5F',
            background: 'rgba(36, 207, 95, 0.14)',
            borderRadius: '4px',
            pointerEvents: 'none',
            zIndex: 400,
          }}
        />
      )}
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
              padding: '9px 13px',
              background: '#111111',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '11px',
              color: '#fff',
              fontSize: '13px',
              outline: 'none',
            }}
          />

          <div style={{ display: 'flex', background: '#111111', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '11px', padding: '3px', gap: '2px' }}>
            <button
              onClick={() => setViewMode('grid')}
              title="Grid View"
              style={{
                padding: '6px 10px',
                background: viewMode === 'grid' ? '#242424' : 'transparent',
                border: 'none',
                borderRadius: '8px',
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
                padding: '6px 10px',
                background: viewMode === 'list' ? '#242424' : 'transparent',
                border: 'none',
                borderRadius: '8px',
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
              padding: '9px 16px',
              background: '#1b1b1b',
              border: 'none',
              borderRadius: '11px',
              color: '#fff',
              fontSize: '13px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <PlusIcon size={15} color="#fff" />
            New Session
          </button>

          <div style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setHeaderMenuOpen((v) => !v)}
              title="Studio Menu"
              style={{
                padding: '9px 11px',
                background: '#111111',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '11px',
                color: '#d4d4d8',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <MoreIcon size={16} />
            </button>
            {headerMenuOpen && (
              <div className="vibba-squircle" style={{
                position: 'absolute',
                right: 0,
                top: '100%',
                marginTop: '6px',
                background: '#151515',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '12px',
                padding: '5px',
                minWidth: '210px',
                zIndex: 1200,
                boxShadow: '0 14px 36px rgba(0,0,0,0.75)',
              }}>
                <button
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    window.vibba.studioOpenExportsFolder();
                  }}
                  style={{ width: '100%', padding: '8px 10px', background: 'transparent', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px', textAlign: 'left', cursor: 'pointer' }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#242424')}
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
        <div className="vibba-squircle" style={{
          border: '1px dashed rgba(255,255,255,0.12)',
          background: '#0c0c0c',
          borderRadius: '18px',
          padding: '56px 24px',
          textAlign: 'center',
          color: '#71717a',
        }}>
          <div style={{ marginBottom: '12px' }}>
            <MusicNoteIcon size={36} color="#3f3f3f" />
          </div>
          <div style={{ fontSize: '15px', fontWeight: '600', color: '#e4e4e7', marginBottom: '12px' }}>
            {search ? 'No matching sessions' : 'No studio sessions yet'}
          </div>
          <button
            onClick={onCreateSession}
            style={{
              padding: '9px 18px',
              background: '#24CF5F',
              border: 'none',
              borderRadius: '11px',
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
            const isSelected = selectedSet.has(session.id);
            return (
              <div
                key={session.id}
                data-session-id={session.id}
                className="vibba-squircle"
                onClick={(e) => handleSessionCardClick(e, session.id)}
                style={{
                  background: isSelected ? 'rgba(36, 207, 95, 0.1)' : '#111111',
                  border: isSelected || isPreviewing ? '1.5px solid #24CF5F' : '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '16px',
                  padding: '14px',
                  cursor: isEditing ? 'default' : 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  position: 'relative',
                  transition: 'background 0.15s, border-color 0.15s',
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) e.currentTarget.style.background = '#1a1a1a';
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) e.currentTarget.style.background = '#131313';
                }}
              >
                {/* 1:1 Cover Art + Preview Play Button */}
                <div className="vibba-squircle" style={{
                  width: '100%',
                  aspectRatio: '1 / 1',
                  borderRadius: '12px',
                  overflow: 'hidden',
                  position: 'relative',
                  background: '#1b1b1b',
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
                      width: '38px',
                      height: '38px',
                      borderRadius: '12px',
                      background: isPreviewing ? '#262626' : '#1b1b1b',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      boxShadow: '0 4px 14px rgba(0,0,0,0.55)',
                      opacity: isLoadingPreview ? 0.65 : 1,
                    }}
                  >
                    {isPreviewing ? <PauseIcon size={15} color="#24CF5F" /> : <PlayIcon size={15} color="#fff" />}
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
                          padding: '5px 8px',
                          background: '#080808',
                          border: '1px solid #24CF5F',
                          borderRadius: '8px',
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
                        background: '#181818',
                        border: '1px solid rgba(255,255,255,0.08)',
                        color: '#a1a1aa',
                        cursor: 'pointer',
                        width: '30px',
                        height: '30px',
                        borderRadius: '9px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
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
            borderBottom: '1px solid #1e1e1e',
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
            const isSelected = selectedSet.has(session.id);
            return (
              <div
                key={session.id}
                data-session-id={session.id}
                className="vibba-squircle"
                onClick={(e) => handleSessionCardClick(e, session.id)}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '48px minmax(220px, 2fr) 90px 90px 110px 120px 120px 84px',
                  gap: '12px',
                  alignItems: 'center',
                  padding: '10px 14px',
                  borderRadius: '13px',
                  background: isSelected ? 'rgba(36, 207, 95, 0.1)' : '#111111',
                  border: isSelected || isPreviewing ? '1px solid #24CF5F' : '1px solid rgba(255,255,255,0.06)',
                  cursor: isEditing ? 'default' : 'pointer',
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) e.currentTarget.style.background = '#181818';
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) e.currentTarget.style.background = '#111111';
                }}
              >
                <div style={{ width: '40px', height: '40px', borderRadius: '9px', overflow: 'hidden', background: '#1b1b1b' }}>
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
                        padding: '6px 9px',
                        background: '#080808',
                        border: '1px solid #24CF5F',
                        borderRadius: '8px',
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
                <div style={{ fontSize: '13px', color: '#24CF5F', fontWeight: '600' }}>{session.musicalKey || 'F# min'}</div>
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
                      borderRadius: '9px',
                      background: isPreviewing ? '#262626' : '#1b1b1b',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    {isPreviewing ? <PauseIcon size={12} color="#24CF5F" /> : <PlayIcon size={12} color="#fff" />}
                  </button>
                  <button
                    title="Session Options"
                    onClick={() => setMenuSessionId(menuSessionId === session.id ? null : session.id)}
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '9px',
                      background: '#181818',
                      border: '1px solid rgba(255,255,255,0.08)',
                      color: '#a1a1aa',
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

      {selectedIds.length > 0 && (
        <div
          className="vibba-bottom-action-dock"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            bottom: '18px',
            left: '50%',
            background: '#000000',
            border: '1px solid rgba(255,255,255,0.14)',
            borderRadius: '16px',
            padding: '8px 12px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 16px 40px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.06)',
            zIndex: 500,
          }}
        >
          <span style={{ fontSize: '12px', fontWeight: '700', color: '#24CF5F', padding: '0 4px' }}>
            {selectedIds.length} session{selectedIds.length === 1 ? '' : 's'} selected
          </span>
          {selectedIds.length === 1 && (
            <button
              onClick={() => onOpenSession(selectedIds[0])}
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
              Open
            </button>
          )}
          <button
            onClick={async () => {
              const toDelete = [...selectedIds];
              setSelectedIds([]);
              for (const id of toDelete) {
                await onDeleteSession(id);
              }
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
            Delete ({selectedIds.length})
          </button>
          <button
            onClick={() => setSelectedIds([])}
            style={{
              padding: '6px 11px',
              background: '#131313',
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
      )}
    </div>
    </div>
  );
};
