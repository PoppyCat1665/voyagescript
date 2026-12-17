import React from 'react';

const FLOATING_PARTICLES = [
  { left: '12%', top: '78%', size: 4, delay: '0s', duration: '12s', color: 'rgba(234, 179, 8, 0.55)' },
  { left: '26%', top: '65%', size: 3, delay: '-3s', duration: '15s', color: 'rgba(56, 189, 248, 0.45)' },
  { left: '41%', top: '84%', size: 5, delay: '-6s', duration: '14s', color: 'rgba(234, 179, 8, 0.4)' },
  { left: '58%', top: '72%', size: 3, delay: '-2s', duration: '11s', color: 'rgba(168, 85, 247, 0.5)' },
  { left: '73%', top: '88%', size: 4, delay: '-8s', duration: '16s', color: 'rgba(56, 189, 248, 0.4)' },
  { left: '86%', top: '70%', size: 3, delay: '-4.5s', duration: '13s', color: 'rgba(234, 179, 8, 0.5)' },
  { left: '18%', top: '34%', size: 3, delay: '-7s', duration: '17s', color: 'rgba(168, 85, 247, 0.4)' },
  { left: '81%', top: '28%', size: 4, delay: '-1.5s', duration: '14s', color: 'rgba(234, 179, 8, 0.35)' },
];

export const AnimatedBackdrop: React.FC = () => {
  return (
    <div className="vs-animated-backdrop" aria-hidden="true">
      <div className="vs-bg-orb vs-bg-orb-gold" />
      <div className="vs-bg-orb vs-bg-orb-purple" />
      <div className="vs-bg-orb vs-bg-orb-cyan" />
      <div className="vs-bg-tilted-grid" />
      <div className="vs-bg-scan-beam" />
      <div className="vs-bg-particles">
        {FLOATING_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="vs-bg-particle"
            style={{
              left: p.left,
              top: p.top,
              width: p.size,
              height: p.size,
              background: p.color,
              boxShadow: `0 0 ${p.size * 3}px ${p.color}`,
              animationDelay: p.delay,
              animationDuration: p.duration,
            }}
          />
        ))}
      </div>
    </div>
  );
};
