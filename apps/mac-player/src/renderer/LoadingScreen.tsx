import React from 'react';
import vibbaLogoUrl from '../assets/vibba.svg';

const LoadingScreen: React.FC = () => {
  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: '#0a0a0a',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '22px',
      zIndex: 9999,
    }}>
      <img
        src={vibbaLogoUrl}
        alt="Vibba"
        style={{
          height: '46px',
          width: 'auto',
          opacity: 1,
        }}
      />
      <svg width="156" height="28" viewBox="0 0 156 28" fill="none">
        <path
          d="M 4 14 Q 16 2, 28 14 T 52 14 T 76 14 T 100 14 T 124 14 T 152 14"
          stroke="#222222"
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M 4 14 Q 16 2, 28 14 T 52 14 T 76 14 T 100 14 T 124 14 T 152 14"
          stroke="#1db954"
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="none"
          className="app-snake-path"
        />
      </svg>
      <style>{`
        .app-snake-path {
          stroke-dasharray: 56 120;
          stroke-dashoffset: 0;
          animation: appSnakeMove 1.15s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
        }
        @keyframes appSnakeMove {
          0% { stroke-dashoffset: 176; }
          100% { stroke-dashoffset: -176; }
        }
      `}</style>
    </div>
  );
};

export default LoadingScreen;
