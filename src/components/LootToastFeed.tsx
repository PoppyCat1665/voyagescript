import React from 'react';
import { Coins, Package } from 'lucide-react';
import type { LootToastPayload } from '../types/multiplayer';
import type { ItemRarity } from '../types/scenario';

interface LootToastFeedProps {
  toasts: LootToastPayload[];
  isCompactMobile?: boolean;
}

const RARITY_STYLES: Record<ItemRarity, { color: string; border: string; bg: string }> = {
  common: {
    color: '#e2e8f0',
    border: 'rgba(148, 163, 184, 0.4)',
    bg: 'rgba(148, 163, 184, 0.14)',
  },
  uncommon: {
    color: '#86efac',
    border: 'rgba(74, 222, 128, 0.48)',
    bg: 'rgba(74, 222, 128, 0.14)',
  },
  rare: {
    color: '#7dd3fc',
    border: 'rgba(56, 189, 248, 0.55)',
    bg: 'rgba(56, 189, 248, 0.14)',
  },
  epic: {
    color: '#d8b4fe',
    border: 'rgba(192, 132, 252, 0.58)',
    bg: 'rgba(192, 132, 252, 0.15)',
  },
  legendary: {
    color: '#fef08a',
    border: 'rgba(250, 204, 21, 0.65)',
    bg: 'rgba(250, 204, 21, 0.18)',
  },
};

export const LootToastFeed: React.FC<LootToastFeedProps> = ({ toasts, isCompactMobile }) => {
  if (toasts.length === 0) return null;
  const visible = toasts.slice(-4);

  return (
    <div
      style={{
        position: 'fixed',
        left: '50%',
        bottom: isCompactMobile ? 76 : 24,
        transform: 'translateX(-50%)',
        zIndex: 75,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
        maxWidth: 'min(520px, calc(100vw - 32px))',
      }}
    >
      {visible.map((toast) => {
        const hasGold = (toast.gold ?? 0) > 0;
        const hasItems = toast.items.length > 0;
        return (
          <div
            key={toast.id}
            className="loot-toast-item"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: 6,
              padding: isCompactMobile ? '6px 11px' : '8px 14px',
              borderRadius: 999,
              background: 'rgba(11, 16, 28, 0.92)',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(250, 204, 21, 0.42)',
              boxShadow: '0 10px 26px rgba(0, 0, 0, 0.58)',
              fontSize: isCompactMobile ? '0.74rem' : '0.82rem',
            }}
          >
            {toast.sourceLabel && (
              <span
                style={{
                  fontWeight: 800,
                  fontSize: isCompactMobile ? '0.68rem' : '0.72rem',
                  color: '#94a3b8',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  marginRight: 2,
                }}
              >
                {toast.sourceLabel}
              </span>
            )}
            {hasGold && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: 'rgba(250, 204, 21, 0.16)',
                  border: '1px solid rgba(250, 204, 21, 0.45)',
                  color: '#fde047',
                  fontWeight: 800,
                }}
              >
                <Coins size={12} /> +{toast.gold}g
              </span>
            )}
            {toast.items.map((item, idx) => {
              const rs = RARITY_STYLES[item.rarity ?? 'common'] ?? RARITY_STYLES.common;
              return (
                <span
                  key={`${toast.id}_${idx}_${item.name}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: rs.bg,
                    border: `1px solid ${rs.border}`,
                    color: rs.color,
                    fontWeight: 700,
                  }}
                >
                  <Package size={11} /> +{item.quantity}x {item.name}
                </span>
              );
            })}
            {!hasGold && !hasItems && (
              <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>Empty</span>
            )}
          </div>
        );
      })}
    </div>
  );
};
