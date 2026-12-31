import React, { useState, useEffect } from 'react';
import { PlayIcon, ListIcon, ClockIcon, LoaderIcon, CheckIcon, AlertCircleIcon, DownloadIcon, MoreIcon, RefreshIcon } from './Icons';
import { MediaImage } from './MediaImage';


interface YouTubeItem {
  id: string;
  title: string;
  duration: number;
  thumbnailUrl: string;
  url: string;
}

interface Download {
  id: string;
  sourceUrl: string;
  title: string;
  status: 'queued' | 'processing' | 'done' | 'failed';
  progress: number;
  filePath?: string;
  thumbnailUrl?: string;
  duration?: number;
  error?: string;
  createdAt: Date;
}

const DownloadsView: React.FC = () => {
  const [url, setUrl] = useState('');
  const [fetching, setFetching] = useState(false);
  const [playlist, setPlaylist] = useState<YouTubeItem[]>([]);
  const [downloads, setDownloads] = useState<Download[]>([]);
  const [songMenuOpen, setSongMenuOpen] = useState<string | null>(null);
  const [downloadFormat, setDownloadFormat] = useState<'mp3' | 'wav'>('mp3');

  useEffect(() => {

    loadDownloads();
    
    // Subscribe to events
    window.vibba.onDownloadProgress((data) => {
      setDownloads(prev => prev.map(d => d.id === data.id ? { ...d, progress: data.progress, status: 'processing' } : d));
    });

    window.vibba.onDownloadCompleted((data) => {
      setDownloads(prev => prev.map(d => d.id === data.id ? { ...d, status: 'done', progress: 100 } : d));
    });

    window.vibba.onDownloadError((data) => {
      setDownloads(prev => prev.map(d => d.id === data.id ? { ...d, status: 'failed', error: data.error } : d));
    });

    // Refresh if library changed
    window.vibba.onLibraryChanged(() => {
        loadDownloads();
    });

    // Load initial config for format
    window.vibba.getConfig().then(cfg => {
      if (cfg.downloadFormat) {
        setDownloadFormat(cfg.downloadFormat);
      }
    });
  }, []);


  const loadDownloads = async () => {
    try {
        const list = await window.vibba.getDownloads();
        setDownloads(list);
    } catch (err) {
        console.error('Failed to load downloads:', err);
    }
  };

  const handleFetch = async () => {
    if (!url.trim()) return;
    setFetching(true);
    setPlaylist([]);
    try {
      const items = await window.vibba.fetchPlaylist(url);
      setPlaylist(items);
    } catch (error: any) {
      alert(error.message);
    } finally {
      setFetching(false);
    }
  };

  const handleDownload = async (item: YouTubeItem) => {
    try {
      await window.vibba.startDownload(item);
      loadDownloads();
    } catch (error: any) {
      alert(error.message);
    }
  };

  const handleDownloadAll = async () => {
    for (const item of playlist) {
      await handleDownload(item);
    }
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div style={{ padding: '30px', color: '#fff', height: '100%', overflowY: 'auto', background: '#0a0a0a', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <header style={{ marginBottom: '32px' }}>
        <h1 style={{ fontSize: '24px', marginBottom: '8px', fontWeight: '600' }}>Downloads</h1>
        <p style={{ color: '#888', fontSize: '14px' }}>Download YouTube playlists and convert to high-quality audio files.</p>
        
        {/* Format Selector */}
        <div style={{ 
          marginTop: '20px', 
          display: 'flex', 
          alignItems: 'center', 
          gap: '12px',
          background: '#131317',
          padding: '8px 12px',
          borderRadius: '14px',
          width: 'fit-content',
          border: '1px solid rgba(255,255,255,0.08)'
        }}>
          <span style={{ fontSize: '11px', color: '#888', fontWeight: '600', letterSpacing: '0.05em' }}>FORMAT</span>
          <div style={{ display: 'flex', background: '#0b0b0e', borderRadius: '10px', padding: '3px', border: '1px solid rgba(255,255,255,0.06)' }}>
            {['mp3', 'wav'].map((f) => (
              <button
                key={f}
                onClick={async () => {
                  const format = f as 'mp3' | 'wav';
                  setDownloadFormat(format);
                  await window.vibba.setDownloadFormat(format);
                }}
                style={{
                  padding: '5px 15px',
                  background: downloadFormat === f ? '#24CF5F' : 'transparent',
                  border: 'none',
                  borderRadius: '8px',
                  color: downloadFormat === f ? '#000' : '#71717a',
                  fontSize: '11px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  textTransform: 'uppercase',
                  transition: 'all 0.2s'
                }}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </header>


      
      <div style={{ 
        display: 'flex', 
        gap: '12px', 
        marginBottom: '40px',
        maxWidth: '800px'
      }}>
        <div style={{ flex: 1, position: 'relative' }}>
            <input 
            type="text" 
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste YouTube Playlist or Video URL..."
            style={{
                width: '100%',
                background: '#131317',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '12px',
                padding: '13px 16px',
                color: '#fff',
                outline: 'none',
                fontSize: '14px',
                transition: 'border-color 0.2s, box-shadow 0.2s'
            }}
            />
        </div>
        <button 
          onClick={handleFetch}
          disabled={fetching}
          style={{
            padding: '12px 22px',
            background: '#1a1a20',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: '12px',
            color: '#fff',
            cursor: fetching ? 'not-allowed' : 'pointer',
            fontWeight: '600',
            fontSize: '13px',
            transition: 'all 0.2s',
            opacity: fetching ? 0.5 : 1,
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
          }}
          onMouseEnter={(e) => !fetching && (e.currentTarget.style.background = '#23232b')}
          onMouseLeave={(e) => !fetching && (e.currentTarget.style.background = '#1a1a20')}
        >
          {fetching ? 'Fetching...' : 'Fetch Items'}
        </button>

      </div>

      {playlist.length > 0 && (
        <section style={{ marginBottom: '48px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: '600' }}>Available to Download ({playlist.length})</h2>
            <button 
              onClick={handleDownloadAll}
              style={{
                padding: '9px 18px',
                background: '#24CF5F',
                border: 'none',
                borderRadius: '10px',
                color: '#000',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: '700',
                transition: 'all 0.2s',
              }}
            >
              Download All
            </button>

          </div>
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', 
            gap: '24px' 
          }}>
            {playlist.map(item => (
              <div key={item.id} className="vibba-squircle" style={{ 
                background: '#131317', 
                borderRadius: '16px', 
                overflow: 'hidden', 
                border: '1px solid rgba(255,255,255,0.08)',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.18)';
              }}
              onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
              }}
              >
                <div style={{ position: 'relative', aspectRatio: '16/9' }}>
                    <MediaImage src={item.thumbnailUrl} alt={item.title} iconSize={30} />
                    <div style={{ 
                        position: 'absolute', 
                        bottom: '8px', 
                        right: '8px', 
                        background: 'rgba(0,0,0,0.8)', 
                        padding: '2px 6px', 
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: '500'
                    }}>
                        {formatDuration(item.duration)}
                    </div>
                </div>
                <div style={{ padding: '16px' }}>
                  <div style={{ 
                      fontSize: '14px', 
                      fontWeight: '500', 
                      marginBottom: '12px', 
                      overflow: 'hidden', 
                      textOverflow: 'ellipsis', 
                      whiteSpace: 'nowrap',
                      lineHeight: '1.4',
                      color: '#fff'
                  }} title={item.title}>
                    {item.title}
                  </div>
                  <button 
                    onClick={() => handleDownload(item)}
                    style={{
                      width: '100%',
                      padding: '9px 16px',
                      background: '#1b1b21',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '10px',
                      color: '#fff',
                      cursor: 'pointer',
                      fontSize: '13px',
                      fontWeight: '600',
                      transition: 'all 0.2s',
                    }}
                    onMouseEnter={(e) => {
                        e.currentTarget.style.background = '#25252d';
                    }}
                    onMouseLeave={(e) => {
                        e.currentTarget.style.background = '#1b1b21';
                    }}
                  >
                    Download {downloadFormat.toUpperCase()}
                  </button>

                </div>
              </div>

            ))}
          </div>
        </section>
      )}

      <section>
        <h2 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px' }}>Recent Activity</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '1000px' }}>
          {downloads.length === 0 ? (
            <div className="vibba-squircle" style={{ 
                padding: '40px', 
                textAlign: 'center', 
                background: '#101014', 
                borderRadius: '16px',
                border: '1px dashed rgba(255,255,255,0.1)',
                color: '#666' 
            }}>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
                  <DownloadIcon size={32} color="#333" />
                </div>
                <div style={{ fontSize: '14px' }}>Your download history will appear here.</div>
            </div>

          ) : (
            downloads.map((download, index) => (
              <div key={download.id} className="vibba-squircle" style={{ 
                background: '#131317', 
                border: '1px solid rgba(255,255,255,0.06)',
                borderRadius: '14px', 
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                transition: 'background 0.2s, border-color 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#18181d';
                e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = '#131317';
                e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)';
              }}
              >
                {/* Artwork - matches Song List Item style */}
                <div style={{
                  width: '40px',
                  height: '40px',
                  background: '#222',
                  borderRadius: '9px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  overflow: 'hidden',
                }}>
                  <MediaImage src={download.thumbnailUrl} alt={download.title} iconSize={18} />
                </div>

                {/* Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ 
                    fontWeight: '500', 
                    fontSize: '14px', 
                    color: '#fff', 
                    whiteSpace: 'nowrap', 
                    overflow: 'hidden', 
                    textOverflow: 'ellipsis',
                    marginBottom: '2px',
                  }}>
                    {download.title}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ 
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      color: download.status === 'done' ? '#4CAF50' : download.status === 'failed' ? '#F44336' : (download.status === 'processing' ? '#fff' : '#888'),
                      fontSize: '12px',
                    }}>
                      {download.status === 'queued' && <ClockIcon size={12} />}
                      {download.status === 'processing' && <LoaderIcon size={12} />}
                      {download.status === 'done' && <CheckIcon size={12} />}
                      {download.status === 'failed' && <AlertCircleIcon size={12} />}
                      <span style={{ textTransform: 'capitalize' }}>
                        {download.status}
                      </span>
                      {download.status === 'processing' && (
                        <span>{download.progress}%</span>
                      )}
                    </div>
                    {download.status === 'processing' && (
                      <div style={{ width: '60px', height: '3px', background: '#222', borderRadius: '2px' }}>
                        <div style={{ width: `${download.progress}%`, height: '100%', background: '#fff', borderRadius: '2px', transition: 'width 0.3s ease-out' }} />
                      </div>
                    )}
                  </div>
                  {download.status === 'failed' && download.error && (
                    <div
                      title={download.error}
                      style={{
                        marginTop: '4px',
                        fontSize: '11px',
                        color: '#e57373',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {download.error.split('\n').filter((l) => l.includes('ERROR:') || l.includes('FFmpeg') || l.includes('found')).pop() || download.error}
                    </div>
                  )}
                </div>

                {/* Time & More Menu */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0 }}>
                  {download.status === 'failed' && (
                    <button
                      onClick={async () => {
                        try {
                          await window.vibba.retryDownload(download.id);
                          await loadDownloads();
                        } catch (err: any) {
                          alert(err.message);
                        }
                      }}
                      style={{
                        padding: '7px 12px',
                        background: '#1c1c23',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '10px',
                        color: '#fff',
                        cursor: 'pointer',
                        fontSize: '12px',
                        fontWeight: '600',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                      title="Retry download"
                    >
                      <RefreshIcon size={13} />
                      Retry
                    </button>
                  )}
                  <span style={{ fontSize: '12px', color: '#555' }}>
                    {new Date(download.createdAt).toLocaleDateString()}
                  </span>
                  
                  {download.status === 'done' && download.filePath && (
                    <div style={{ position: 'relative' }}>
                      <button
                        onClick={() => setSongMenuOpen(songMenuOpen === download.id ? null : download.id)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#666',
                          cursor: 'pointer',
                          padding: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: '4px',
                          transition: 'all 0.2s',
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = '#222'; e.currentTarget.style.color = '#fff'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#666'; }}
                      >
                        <MoreIcon size={18} />
                      </button>
                      
                      {songMenuOpen === download.id && (
                        <div className="vibba-squircle" style={{
                          position: 'absolute',
                          right: 0,
                          top: '100%',
                          marginTop: '6px',
                          background: '#16161b',
                          border: '1px solid rgba(255,255,255,0.12)',
                          borderRadius: '12px',
                          padding: '5px',
                          minWidth: '160px',
                          zIndex: 1000,
                          boxShadow: '0 14px 36px rgba(0,0,0,0.72)',
                        }}>
                          <button
                            onClick={() => {
                              window.vibba.revealInFinder(download.filePath!);
                              setSongMenuOpen(null);
                            }}
                            style={{
                              width: '100%',
                              padding: '8px 12px',
                              background: 'transparent',
                              border: 'none',
                              borderRadius: '8px',
                              color: '#fff',
                              cursor: 'pointer',
                              fontSize: '13px',
                              textAlign: 'left',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = '#23232c'}
                            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                          >
                            Reveal in Finder
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};

export default DownloadsView;
