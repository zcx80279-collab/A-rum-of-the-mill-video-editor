import React from 'react';
import { SealItem } from '../types/calligraphy';

interface CalligraphySealProps {
  seal: SealItem;
  className?: string;
  onClick?: () => void;
}

export const CalligraphySeal: React.FC<CalligraphySealProps> = ({
  seal,
  className = '',
  onClick,
}) => {
  const isYin = seal.carveType === 'yin';
  const isCircle = seal.shape === 'circle';
  const isOval = seal.shape === 'oval';

  const shapeClass = isCircle ? 'rounded-full' : isOval ? 'rounded-[40%]' : 'rounded-xs';

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      title={`${seal.name} (${seal.text.replace('\n', '')})`}
      className={`relative inline-flex items-center justify-center select-none shadow-sm transition-transform hover:scale-105 active:scale-95 ${shapeClass} ${
        isYin
          ? 'bg-[#b71c1c] text-[#fbf8f1] border border-[#d32f2f]'
          : 'bg-[#fcfaf7] text-[#b71c1c] border-2 border-[#b71c1c]'
      } ${className}`}
      style={{
        width: `${seal.size}px`,
        height: `${seal.size}px`,
        boxShadow: isYin
          ? 'inset 0 0 4px rgba(0,0,0,0.35), 0 1px 3px rgba(183, 28, 28, 0.4)'
          : 'inset 0 0 2px rgba(183,28,28,0.2), 0 1px 3px rgba(0, 0, 0, 0.1)',
      }}
    >
      {/* Subtle organic rough seal border effect */}
      <div className={`absolute inset-[2px] pointer-events-none ${shapeClass} border ${isYin ? 'border-red-400/40' : 'border-[#b71c1c]/40'}`} />

      {/* Seal Inscription Text */}
      <span
        className="font-seal-classical leading-none text-center font-bold tracking-tighter whitespace-pre-line"
        style={{
          fontSize: `${Math.max(12, Math.floor(seal.size * 0.4))}px`,
          letterSpacing: '-0.05em',
        }}
      >
        {seal.text}
      </span>
    </div>
  );
};
