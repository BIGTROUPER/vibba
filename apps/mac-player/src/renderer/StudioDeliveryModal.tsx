import React, { useState, useEffect } from 'react';
import { StudioProjectData, StudioAudioEngine, LoudnessMetrics } from './studioAudioEngine';
import { DownloadIcon } from './Icons';
import { MediaImage } from './MediaImage';
import { SnakeProgressSvg } from './RecordingStudio';

interface StudioDeliveryModalProps {
  project: StudioProjectData;
  engine: StudioAudioEngine;
  lyricContent: string;
  onPatchProject: (updates: Partial<StudioProjectData>, skipUndo?: boolean) => Promise<void>;
  onRefreshProject: () => Promise<void>;
  onLibraryChanged?: () => void;
  onFlashBanner: (msg: string) => void;
  onClose: () => void;
}

export const StudioDeliveryModal: React.FC<StudioDeliveryModalProps> = ({
  project,
  engine,
  lyricContent,
  onPatchProject,
  onRefreshProject,
  onLibraryChanged,
  onFlashBanner,
  onClose,
}) => {
  const [tab, setTab] = useState<'release' | 'checklist'>('release');
  const [measuring, setMeasuring] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [lastExportDir, setLastExportDir] = useState<string | null>(null);
  const [coverDim, setCoverDim] = useState<{ w: number; h: number } | null>(null);
  const [metrics, setMetrics] = useState<LoudnessMetrics | null>(project.lastMetrics || null);

  useEffect(() => {
    if (!project.coverArt) {
      setCoverDim(null);
      return;
    }
    const img = new Image();
    img.onload = () => setCoverDim({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => setCoverDim(null);
    img.src =
      project.coverArt.startsWith('/') && !project.coverArt.startsWith('data:')
        ? `local-audio://${project.coverArt}`
        : project.coverArt;
  }, [project.coverArt]);

  const runLoudnessCheck = async () => {
    setMeasuring(true);
    try {
      const targetLufs =
        project.loudnessTarget === 'streaming-14'
          ? -14
          : project.loudnessTarget === 'club-9'
          ? -9
          : null;
      const res = await engine.renderOfflineMixdownWithMetrics(project, {
        sampleRate: project.sampleRate === 44100 ? 44100 : 48000,
        bitDepth: project.bitDepth === 16 ? 16 : 24,
        targetLufs,
        ceilingDbtp: -1.0,
      });
      setMetrics(res.metrics);
      await onPatchProject({ lastMetrics: res.metrics }, true);
      onFlashBanner(`${res.metrics.integratedLufs} LUFS · ${res.metrics.truePeakDbtp} dBTP`);
    } catch (err: any) {
      onFlashBanner(`Analysis failed: ${err.message}`);
    } finally {
      setMeasuring(false);
    }
  };

  const handleCollectAllAndSave = async () => {
    setCollecting(true);
    try {
      const res = await window.vibba.studioCollectAndSave(project.id);
      await onRefreshProject();
      onFlashBanner(
        res.copiedCount > 0
          ? `Collected ${res.copiedCount} audio file(s)`
          : 'All audio already in session'
      );
    } catch (err: any) {
      onFlashBanner(`Collect failed: ${err.message}`);
    } finally {
      setCollecting(false);
    }
  };

  const handleExportReleasePack = async () => {
    setExporting(true);
    try {
      onFlashBanner('Exporting Release Pack...');
      const sr = project.sampleRate === 44100 ? 44100 : 48000;
      const masterRes = await engine.renderOfflineMixdownWithMetrics(project, {
        sampleRate: sr,
        bitDepth: 24,
        targetLufs: null,
        ceilingDbtp: -1.0,
      });
      const streamRes = await engine.renderOfflineMixdownWithMetrics(project, {
        sampleRate: 44100,
        bitDepth: 24,
        targetLufs: -14,
        ceilingDbtp: -1.0,
      });
      setMetrics(streamRes.metrics);
      await onPatchProject({ lastMetrics: streamRes.metrics }, true);

      const beatTrackIds = new Set(project.tracks.filter((t) => t.trackType === 'beat').map((t) => t.id));
      const vocalTrackIds = new Set(project.tracks.filter((t) => t.trackType === 'vocal').map((t) => t.id));

      let instrumentalWavBytes: Uint8Array | null = null;
      if (beatTrackIds.size > 0 && project.clips.some((c) => beatTrackIds.has(c.trackId) && !c.muted)) {
        const inst = await engine.renderOfflineMixdownWithMetrics(project, {
          sampleRate: sr,
          bitDepth: 24,
          targetLufs: null,
          onlyTrackIds: beatTrackIds,
        });
        instrumentalWavBytes = inst.wavBytes;
      }

      let acapellaWavBytes: Uint8Array | null = null;
      if (vocalTrackIds.size > 0 && project.clips.some((c) => vocalTrackIds.has(c.trackId) && !c.muted)) {
        const aca = await engine.renderOfflineMixdownWithMetrics(project, {
          sampleRate: sr,
          bitDepth: 24,
          targetLufs: null,
          onlyTrackIds: vocalTrackIds,
        });
        acapellaWavBytes = aca.wavBytes;
      }

      const stems: { name: string; wavBytes: Uint8Array }[] = [];
      for (const tr of project.tracks) {
        if (tr.muted) continue;
        if (!project.clips.some((c) => c.trackId === tr.id && !c.muted)) continue;
        const stemRes = await engine.renderOfflineMixdownWithMetrics(project, {
          sampleRate: sr,
          bitDepth: 24,
          targetLufs: null,
          onlyTrackIds: new Set([tr.id]),
        });
        stems.push({ name: tr.name, wavBytes: stemRes.wavBytes });
      }

      const metadata = {
        title: project.title,
        artist: project.artist || 'BIGTROUPER',
        album: project.album || '',
        genre: project.genre || 'Hip-Hop / Rap',
        producer: project.producer || '',
        isrc: project.isrc || '',
        copyright: project.copyright || '',
        bpm: project.bpm,
        musicalKey: project.musicalKey,
        sampleRate: sr,
        coverArtPath: project.coverArt || null,
      };

      const releaseSheet = {
        ...metadata,
        upc: project.upc || '',
        songwriters: project.songwriters || '',
        tags: project.tags || '',
        description: project.description || '',
        recordLabel: project.recordLabel || '',
        releaseDate: project.releaseDate || '',
        explicit: Boolean(project.explicit),
        masterMetrics: masterRes.metrics,
        streamingMetrics: streamRes.metrics,
        stemsExported: stems.map((s) => s.name),
        readinessChecks: checks.map((c) => ({ label: c.label, passed: c.passed })),
        exportedAt: new Date().toISOString(),
      };

      const res = await window.vibba.studioExportReleasePack({
        projectId: project.id,
        title: project.title,
        masterWavBytes: masterRes.wavBytes,
        streamingWavBytes: streamRes.wavBytes,
        instrumentalWavBytes,
        acapellaWavBytes,
        stems,
        lyricsText: lyricContent || project.title,
        releaseSheet,
        metadata,
      });

      if (!res.canceled && res.exportDir) {
        setLastExportDir(res.exportDir);
        onLibraryChanged?.();
        onFlashBanner(`Saved to Studio Exports & added to Songs`);
      }
    } catch (err: any) {
      onFlashBanner(`Export failed: ${err.message}`);
    } finally {
      setExporting(false);
    }
  };

  const hasClips = project.clips.some((c) => !c.muted);
  const slug = `${(project.artist || 'bigtrouper').toLowerCase().replace(/[^a-z0-9]+/g, '-')}/${(project.title || 'track').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  const checks = [
    { label: 'Title, Artist, Genre & Key', passed: Boolean(project.title.trim() && project.artist?.trim() && project.genre?.trim() && project.musicalKey) },
    { label: 'Credits, Writers & Copyright', passed: Boolean((project.producer?.trim() || project.songwriters?.trim()) && (project.isrc?.trim() || project.copyright?.trim())) },
    { label: coverDim ? `Cover Art (${coverDim.w}×${coverDim.h})` : 'Cover Art Attached', passed: Boolean(project.coverArt && (!coverDim || coverDim.w >= 1400)) },
    { label: 'Lyrics Attached', passed: Boolean(lyricContent?.trim()) },
    { label: '24-bit Lossless Configured', passed: (project.bitDepth || 24) === 24 },
    { label: 'Portable Audio Collected', passed: Boolean(project.collectedAt) },
    { label: metrics ? `Loudness & <= -1.0 dBTP (${metrics.truePeakDbtp} dBTP)` : 'Loudness & Headroom Checked', passed: Boolean(metrics && metrics.truePeakDbtp <= -0.95) },
    { label: metrics ? `Mono Translation (Corr ${metrics.correlation >= 0 ? '+' : ''}${metrics.correlation})` : 'Mono Translation Verified', passed: Boolean(metrics && metrics.correlation >= 0.2) },
    { label: 'Clean Intros & Tails Guard', passed: Boolean(metrics ? metrics.cleanEdges : hasClips) },
  ];

  const passedCount = checks.filter((c) => c.passed).length;

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '8px 11px',
    background: '#0c0c10',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '10px',
    color: '#fff',
    fontSize: '12px',
    outline: 'none',
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.8)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10500,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="vibba-squircle"
        style={{
          width: '820px',
          maxWidth: '94vw',
          maxHeight: '88vh',
          background: '#111116',
          border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: '18px',
          boxShadow: '0 24px 64px rgba(0,0,0,0.82)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {(exporting || measuring) && (
          <div style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(10,10,12,0.9)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '16px',
            zIndex: 50,
          }}>
            <div style={{ fontSize: '18px', fontWeight: '700', color: '#fff' }}>
              {exporting ? 'Exporting Release Pack' : 'Measuring Master Loudness'}
            </div>
            <SnakeProgressSvg />
            <div style={{ fontSize: '12px', color: '#71717a' }}>
              {exporting
                ? `${project.title} → Studio Exports & Vibba Songs`
                : 'Computing LUFS, dBTP & Stereo Correlation'}
            </div>
          </div>
        )}
        {/* Modal Header */}
        <div style={{
          padding: '13px 20px',
          borderBottom: '1px solid #202026',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', color: '#fff' }}>Release</h3>
            <div style={{ display: 'flex', gap: '4px', padding: '3px', background: '#0c0c10', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)' }}>
              <button
                onClick={() => setTab('release')}
                style={{
                  padding: '6px 13px',
                  borderRadius: '9px',
                  background: tab === 'release' ? '#24CF5F' : 'transparent',
                  border: 'none',
                  color: tab === 'release' ? '#000' : '#a1a1aa',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer',
                }}
              >
                Info
              </button>
              <button
                onClick={() => setTab('checklist')}
                style={{
                  padding: '6px 13px',
                  borderRadius: '9px',
                  background: tab === 'checklist' ? '#24CF5F' : 'transparent',
                  border: 'none',
                  color: tab === 'checklist' ? '#000' : '#a1a1aa',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer',
                }}
              >
                Checklist ({passedCount}/{checks.length})
              </button>
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#777', fontSize: '20px', cursor: 'pointer', lineHeight: 1 }}>×</button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '18px 20px' }}>
          {tab === 'release' ? (
            <div style={{ display: 'grid', gridTemplateColumns: '215px 1fr', gap: '20px', alignItems: 'start' }}>
              {/* LEFT: 1:1 Cover Art First + Mastering Specs */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div
                  onClick={async () => {
                    const picked = await window.vibba.studioPickCoverArt();
                    if (picked) await onPatchProject({ coverArt: picked });
                  }}
                  className="vibba-squircle"
                  style={{
                    width: '215px',
                    height: '215px',
                    borderRadius: '14px',
                    overflow: 'hidden',
                    position: 'relative',
                    background: '#17171d',
                    border: '1px solid rgba(255,255,255,0.1)',
                    cursor: 'pointer',
                  }}
                >
                  <MediaImage key={project.coverArt || 'no-art'} src={project.coverArt || undefined} alt={project.title} iconSize={52} />
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'rgba(0,0,0,0.45)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: project.coverArt ? 0 : 1,
                      transition: 'opacity 0.15s',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                    onMouseLeave={(e) => (e.currentTarget.style.opacity = project.coverArt ? '0' : '1')}
                  >
                    <span style={{
                      padding: '7px 13px',
                      borderRadius: '9px',
                      background: 'rgba(19,19,24,0.92)',
                      border: '1px solid rgba(255,255,255,0.14)',
                      color: '#fff',
                      fontSize: '11px',
                      fontWeight: '700',
                    }}>
                      {project.coverArt ? 'Replace Image' : 'Upload Artwork'}
                    </span>
                  </div>
                  {coverDim && (
                    <span style={{
                      position: 'absolute',
                      left: '8px',
                      bottom: '8px',
                      padding: '3px 7px',
                      borderRadius: '7px',
                      background: 'rgba(10,10,10,0.85)',
                      fontSize: '10px',
                      color: coverDim.w >= 1400 ? '#24CF5F' : '#eab308',
                      fontWeight: '700',
                    }}>
                      {coverDim.w}×{coverDim.h}
                    </span>
                  )}
                </div>

                {/* Format & Loudness Controls */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <select value={project.sampleRate || 48000} onChange={(e) => onPatchProject({ sampleRate: Number(e.target.value) })} style={{ padding: '7px 8px', background: '#0c0c10', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', fontSize: '11px' }}>
                    <option value={44100}>44.1 kHz</option>
                    <option value={48000}>48 kHz</option>
                  </select>
                  <select value={project.bitDepth || 24} onChange={(e) => onPatchProject({ bitDepth: Number(e.target.value) })} style={{ padding: '7px 8px', background: '#0c0c10', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', fontSize: '11px' }}>
                    <option value={24}>24-bit</option>
                    <option value={16}>16-bit</option>
                  </select>
                </div>

                <select value={project.loudnessTarget || 'streaming-14'} onChange={(e) => onPatchProject({ loudnessTarget: e.target.value })} style={{ width: '100%', padding: '7px 10px', background: '#0c0c10', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#24CF5F', fontSize: '11px', fontWeight: '700' }}>
                  <option value="streaming-14">Target: -14 LUFS</option>
                  <option value="club-9">Target: -9 LUFS</option>
                  <option value="raw">Target: Raw Master</option>
                </select>

                <div className="vibba-squircle" style={{ border: '1px solid rgba(255,255,255,0.08)', background: '#141419', borderRadius: '12px', padding: '10px 11px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                    <span style={{ color: '#71717a' }}>LUFS</span>
                    <span style={{ fontWeight: '700', color: metrics ? '#24CF5F' : '#52525b', fontVariantNumeric: 'tabular-nums' }}>{metrics ? metrics.integratedLufs : '--'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                    <span style={{ color: '#71717a' }}>True Peak</span>
                    <span style={{ fontWeight: '700', color: metrics ? (metrics.truePeakDbtp <= -0.95 ? '#24CF5F' : '#ef4444') : '#52525b', fontVariantNumeric: 'tabular-nums' }}>{metrics ? `${metrics.truePeakDbtp} dBTP` : '--'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                    <span style={{ color: '#71717a' }}>Phase</span>
                    <span style={{ fontWeight: '700', color: metrics ? '#e4e4e7' : '#52525b', fontVariantNumeric: 'tabular-nums' }}>{metrics ? `${metrics.correlation >= 0 ? '+' : ''}${metrics.correlation}` : '--'}</span>
                  </div>
                  <button
                    onClick={runLoudnessCheck}
                    disabled={measuring}
                    style={{ width: '100%', padding: '7px', background: '#1c1c24', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', fontSize: '11px', fontWeight: '600', cursor: 'pointer', marginTop: '2px' }}
                  >
                    {measuring ? 'Measuring...' : 'Measure Master'}
                  </button>
                </div>
              </div>

              {/* RIGHT: SoundCloud-style Release Details */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '10px', color: '#71717a', display: 'block', marginBottom: '4px' }}>Title *</label>
                    <input value={project.title} onChange={(e) => onPatchProject({ title: e.target.value }, true)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '10px', color: '#71717a', display: 'block', marginBottom: '4px' }}>Artist *</label>
                    <input value={project.artist || ''} onChange={(e) => onPatchProject({ artist: e.target.value }, true)} placeholder="BIGTROUPER" style={inputStyle} />
                  </div>
                </div>

                <div style={{ fontSize: '11px', color: '#52525b', padding: '0 2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  vibba.music/{slug}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '10px', color: '#71717a', display: 'block', marginBottom: '4px' }}>Genre</label>
                    <input value={project.genre || ''} onChange={(e) => onPatchProject({ genre: e.target.value }, true)} placeholder="Hip-Hop & Rap" style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '10px', color: '#71717a', display: 'block', marginBottom: '4px' }}>Tags</label>
                    <input value={project.tags || ''} onChange={(e) => onPatchProject({ tags: e.target.value }, true)} placeholder="#trap #dark #atlanta" style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '10px', color: '#71717a', display: 'block', marginBottom: '4px' }}>Release Date</label>
                    <input type="date" value={project.releaseDate || ''} onChange={(e) => onPatchProject({ releaseDate: e.target.value }, true)} style={inputStyle} />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '10px', color: '#71717a', display: 'block', marginBottom: '4px' }}>Description</label>
                  <textarea
                    rows={2}
                    value={project.description || ''}
                    onChange={(e) => onPatchProject({ description: e.target.value }, true)}
                    placeholder="Track story, credits, or release notes..."
                    style={{ ...inputStyle, resize: 'vertical' }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '10px', color: '#71717a', display: 'block', marginBottom: '4px' }}>Album / EP</label>
                    <input value={project.album || ''} onChange={(e) => onPatchProject({ album: e.target.value }, true)} placeholder="Single / Album" style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '10px', color: '#71717a', display: 'block', marginBottom: '4px' }}>Producer(s)</label>
                    <input value={project.producer || ''} onChange={(e) => onPatchProject({ producer: e.target.value }, true)} placeholder="Producer" style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '10px', color: '#71717a', display: 'block', marginBottom: '4px' }}>Songwriters</label>
                    <input value={project.songwriters || ''} onChange={(e) => onPatchProject({ songwriters: e.target.value }, true)} placeholder="Legal names" style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '10px', color: '#71717a', display: 'block', marginBottom: '4px' }}>Record Label</label>
                    <input value={project.recordLabel || ''} onChange={(e) => onPatchProject({ recordLabel: e.target.value }, true)} placeholder="Independent / Label" style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '10px', color: '#71717a', display: 'block', marginBottom: '4px' }}>ISRC</label>
                    <input value={project.isrc || ''} onChange={(e) => onPatchProject({ isrc: e.target.value }, true)} placeholder="US-XXX-26-00001" style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '10px', color: '#71717a', display: 'block', marginBottom: '4px' }}>UPC</label>
                    <input value={project.upc || ''} onChange={(e) => onPatchProject({ upc: e.target.value }, true)} placeholder="Barcode" style={inputStyle} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '12px', alignItems: 'center' }}>
                  <div>
                    <label style={{ fontSize: '10px', color: '#71717a', display: 'block', marginBottom: '4px' }}>Copyright (℗ / ©)</label>
                    <input value={project.copyright || ''} onChange={(e) => onPatchProject({ copyright: e.target.value }, true)} placeholder="℗ 2026 BIGTROUPER" style={inputStyle} />
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12px', color: '#d4d4d8', paddingTop: '14px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(project.explicit)}
                      onChange={(e) => onPatchProject({ explicit: e.target.checked })}
                    />
                    Explicit
                  </label>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              {checks.map((chk, idx) => (
                <div key={idx} className="vibba-squircle" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '11px', border: '1px solid rgba(255,255,255,0.08)', background: '#141419' }}>
                  <span style={{ fontSize: '13px', color: chk.passed ? '#e4e4e7' : '#a1a1aa' }}>{chk.label}</span>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: chk.passed ? '#24CF5F' : '#eab308' }}>
                    {chk.passed ? 'READY' : 'PENDING'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '12px 20px',
          borderTop: '1px solid #202026',
          background: '#0e0e11',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
        }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              onClick={handleCollectAllAndSave}
              disabled={collecting}
              style={{ padding: '8px 14px', background: '#18181e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#ccc', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
            >
              {collecting ? 'Collecting...' : project.collectedAt ? 'Files Collected ✓' : 'Collect Files'}
            </button>
            <button
              onClick={() => window.vibba.studioOpenExportsFolder(lastExportDir || undefined)}
              style={{ padding: '8px 14px', background: '#18181e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#d4d4d8', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
            >
              Open in Finder
            </button>
          </div>

          <button
            onClick={handleExportReleasePack}
            disabled={exporting || !hasClips}
            style={{
              padding: '9px 18px',
              background: exporting || !hasClips ? '#26262e' : '#24CF5F',
              border: 'none',
              borderRadius: '11px',
              color: exporting || !hasClips ? '#71717a' : '#000',
              fontSize: '12px',
              fontWeight: '700',
              cursor: exporting || !hasClips ? 'default' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <DownloadIcon size={14} color={exporting || !hasClips ? '#71717a' : '#000'} />
            {exporting ? 'Exporting...' : 'Export Release Pack'}
          </button>
        </div>
      </div>
    </div>
  );
};
