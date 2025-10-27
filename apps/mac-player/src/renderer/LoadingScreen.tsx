import React from 'react';
import vibbaMarkUrl from '../assets/vibba-mark.png';

const LoadingScreen: React.FC = () => {
  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: '#0a0a0a',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
    }}>
      <img
        src={vibbaMarkUrl}
        alt="Vibba"
        style={{
          width: '120px',
          height: '120px',
          animation: 'pulse 2s ease-in-out infinite',
        }}
      />
      <style>{`
        @keyframes pulse {
          0%, 100% {
            opacity: 0.3;
          }
          50% {
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
};

export default LoadingScreen;
