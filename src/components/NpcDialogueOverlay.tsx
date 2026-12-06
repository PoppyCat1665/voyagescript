import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Eye, Lock, X } from 'lucide-react';
import type { DialogueNode, MediaAsset } from '../types/scenario';
import { audioEngine } from '../engine/audioEngine';
import {
  evaluateDialogueChoiceAvailability,
  type VisibleNpcDialogueView,
  type WorldEvaluationContext,
} from '../engine/npcDialogueEngine';

interface NpcDialogueOverlayProps {
  view: VisibleNpcDialogueView;
  node: DialogueNode;
  mediaPool: MediaAsset[];
  evalCtx: WorldEvaluationContext;
  onAdvance: () => void;
  onChoose: (choiceId: string) => void;
  onClose: () => void;
}

const TYPEWRITER_MS = 22;

const NpcDialogueCard: React.FC<NpcDialogueOverlayProps> = ({
  view,
  node,
  mediaPool,
  evalCtx,
  onAdvance,
  onChoose,
  onClose,
}) => {
  const fullText = useMemo(
    () => (node.kind === 'line' ? node.text ?? '' : node.promptText ?? 'What would you like to say?'),
    [node]
  );
  const [revealedCount, setRevealedCount] = useState<number>(fullText.length === 0 ? 0 : 1);
  const blipTickRef = useRef<number>(0);

  const portraitUrl = useMemo(() => {
    const pid = node.portraitId || view.npc?.portraitId;
    if (!pid) return null;
    return mediaPool.find((m) => m.id === pid || m.name === pid)?.dataUrl ?? null;
  }, [mediaPool, node.portraitId, view.npc?.portraitId]);

  const speakerName = node.speakerName || view.npc?.name || 'NPC';
  const speakerTitle = node.speakerTitle || view.npc?.title;
  const voiceSfxId = node.voiceSfxId || view.npc?.voiceSfxId || 'sfx_blip';
  const isTyping = revealedCount < fullText.length;

  useEffect(() => {
    if (fullText.length === 0) return;
    const timer = window.setInterval(() => {
      setRevealedCount((prev) => {
        if (prev >= fullText.length) {
          window.clearInterval(timer);
          return prev;
        }
        const next = prev + 1;
        const ch = fullText[next - 1];
        if (ch && !/\s/.test(ch)) {
          blipTickRef.current += 1;
          if (blipTickRef.current % 3 === 1) {
            audioEngine.playSound(voiceSfxId, mediaPool, 0.55);
          }
        }
        return next;
      });
    }, TYPEWRITER_MS);
    return () => window.clearInterval(timer);
  }, [fullText, mediaPool, voiceSfxId]);

  const choiceEntries = useMemo(() => {
    if (node.kind !== 'choice') return [];
    return (node.choices ?? [])
      .map((choice) => ({
        choice,
        avail: evaluateDialogueChoiceAvailability(choice, evalCtx),
      }))
      .filter((entry) => entry.avail.visible);
  }, [node, evalCtx]);

  const handlePrimaryTap = () => {
    if (isTyping) {
      setRevealedCount(fullText.length);
      return;
    }
    if (view.canControl && node.kind === 'line') {
      onAdvance();
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (revealedCount < fullText.length) {
          setRevealedCount(fullText.length);
        } else if (view.canControl && node.kind === 'line') {
          onAdvance();
        }
        return;
      }

      if (e.key === 'Escape' && view.canControl) {
        e.preventDefault();
        onClose();
        return;
      }

      if (view.canControl && node.kind === 'choice' && revealedCount >= fullText.length) {
        const idx = Number(e.key) - 1;
        if (Number.isInteger(idx) && idx >= 0 && idx < choiceEntries.length) {
          const picked = choiceEntries[idx];
          if (picked && !picked.avail.locked) {
            e.preventDefault();
            onChoose(picked.choice.id);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [choiceEntries, fullText.length, node.kind, onAdvance, onChoose, onClose, revealedCount, view.canControl]);

  const fallbackTokenIcon = view.npc?.tokenIcon || '🗣️';
  const shownText = fullText.slice(0, revealedCount);

  return (
    <div className="npc-dialogue-backdrop" role="dialog" aria-label={`Dialogue with ${speakerName}`}>
      <div className="npc-dialogue-shell">
        {/* Desktop / Tablet Portrait Card */}
        <div
          className="npc-dialogue-portrait-desktop"
          style={{ borderColor: view.npc?.tokenColor || 'rgba(56, 189, 248, 0.55)' }}
        >
          {portraitUrl ? (
            <img
              src={portraitUrl}
              alt={speakerName}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <span style={{ fontSize: '2.5rem' }}>{fallbackTokenIcon}</span>
          )}
        </div>

        {/* Main Dialogue Card */}
        <div className="npc-dialogue-card">
          {/* Header Row: Mobile Inline Portrait + Nameplate + Spectator/Control Badges */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <div
                className="npc-dialogue-portrait-mobile"
                style={{ borderColor: view.npc?.tokenColor || 'rgba(56, 189, 248, 0.55)' }}
              >
                {portraitUrl ? (
                  <img
                    src={portraitUrl}
                    alt={speakerName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <span style={{ fontSize: '1.35rem' }}>{fallbackTokenIcon}</span>
                )}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 'clamp(0.95rem, 2.5vw, 1.08rem)', color: '#7dd3fc' }}>
                    {speakerName}
                  </strong>
                  {speakerTitle && (
                    <span className="badge" style={{ fontSize: '0.7rem' }}>
                      {speakerTitle}
                    </span>
                  )}
                  {node.emotionTag && (
                    <span className="badge badge-purple" style={{ fontSize: '0.7rem' }}>
                      {node.emotionTag}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {!view.canControl ? (
                <span className="badge badge-gold" style={{ fontSize: '0.72rem' }}>
                  <Eye size={12} /> {view.spectatorLabel || 'Spectating'} • Walk away to close
                </span>
              ) : (
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ minHeight: 34 }}
                  onClick={onClose}
                  title="Close conversation (Esc)"
                >
                  <X size={13} /> Leave
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Typewriter Prose */}
          <div className="npc-dialogue-text" onClick={handlePrimaryTap}>
            {shownText}
            {isTyping && (
              <span style={{ color: '#38bdf8', fontWeight: 800, marginLeft: 2 }}>▍</span>
            )}
          </div>

          {/* Choices OR Advance Controls */}
          {node.kind === 'choice' ? (
            <div className="npc-dialogue-choices">
              {choiceEntries.map(({ choice, avail }, idx) => {
                const disabled = avail.locked || !view.canControl;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    className="npc-dialogue-choice-btn"
                    disabled={disabled}
                    onClick={() => {
                      if (!disabled) onChoose(choice.id);
                    }}
                    title={avail.locked ? avail.reason : undefined}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span
                        className="badge badge-cyan"
                        style={{ fontSize: '0.72rem', minWidth: 22, justifyContent: 'center' }}
                      >
                        {idx + 1}
                      </span>
                      <span style={{ wordBreak: 'break-word' }}>{choice.label}</span>
                    </span>
                    {avail.locked ? (
                      <span className="badge badge-crimson" style={{ fontSize: '0.7rem' }}>
                        <Lock size={11} /> {avail.reason || 'Locked'}
                      </span>
                    ) : view.canControl ? (
                      <ChevronRight size={15} color="#7dd3fc" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                {isTyping
                  ? 'Tap text or press Space to complete line'
                  : view.canControl
                  ? 'Tap text, Continue, or press Space'
                  : 'Waiting for initiator to advance...'}
              </span>
              {view.canControl ? (
                <button
                  type="button"
                  className="btn btn-primary npc-dialogue-advance-btn"
                  onClick={handlePrimaryTap}
                >
                  {isTyping ? 'Finish' : node.nextNodeId ? 'Continue' : 'Close'}
                  <ChevronRight size={15} />
                </button>
              ) : isTyping ? (
                <button
                  type="button"
                  className="btn npc-dialogue-advance-btn"
                  onClick={() => setRevealedCount(fullText.length)}
                >
                  Skip Text
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const NpcDialogueOverlay: React.FC<NpcDialogueOverlayProps> = (props) => {
  const key = `${props.view.session.sessionId}_${props.node.id}_${props.view.session.updatedAt}`;
  return <NpcDialogueCard key={key} {...props} />;
};
