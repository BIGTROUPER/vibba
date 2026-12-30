import React, { useState } from 'react';

interface MediaImageProps {
  src?: string;
  alt: string;
  style?: React.CSSProperties;
  iconSize?: number;
}

/**
 * Handles rendering of media artwork with:
 * 1. Support for local-audio:// protocol for absolute paths.
 * 2. Support for data: base64 URLs.
 * 3. Automatic fallback to the original white music icon on error or missing src.
 */
export const MediaImage: React.FC<MediaImageProps> = ({ src, alt, style, iconSize = 18 }) => {
  const [error, setError] = useState(false);

  // If no src is provided or an error occurred while loading
  if (!src || error) {
    return (
      <div 
        style={{ 
          width: '100%', 
          height: '100%', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center', 
          background: '#222',
          borderRadius: style?.borderRadius || '8px',
          ...style 
        }}
      >
        <div style={{ fontSize: `${iconSize}px`, color: '#fff' }}>
          ♫
        </div>
      </div>
    );
  }

  // Prepend protocol if it's an absolute local path (starts with /)
  // Don't prepend for base64 data URLs
  const normalizedSrc = (src.startsWith('/') && !src.startsWith('data:')) 
    ? `local-audio://${src}` 
    : src;

  return (
    <img
      src={normalizedSrc}
      alt={alt}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        ...style
      }}
      onError={() => {
        console.warn(`Failed to load image: ${normalizedSrc}`);
        setError(true);
      }}
    />
  );
};
