import React, { useEffect, useState } from 'react';
import { get, ref, update } from 'firebase/database';
import { KeyRound, Loader2, X } from 'lucide-react';
import { db, formatFirebaseError } from '../../lib/firebase';
import { useToast } from '../../context/ToastContext';
import { MatchRecord } from '../../types';

interface RoomModalProps {
  open: boolean;
  categoryTitle: string;
  match: MatchRecord | null;
  onClose: () => void;
  onSaved?: (matchId: string) => void;
}

export function RoomModal({ open, categoryTitle, match, onClose, onSaved }: RoomModalProps) {
  const { showToast } = useToast();
  const [roomId, setRoomId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !match) return;

    let cancelled = false;
    setLoading(true);
    setRoomId(match.roomId || '');
    setPassword(match.roomPassword || '');

    get(ref(db, `roomDetails/${match.id}`))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          const val = snap.val() as { roomId?: string; password?: string };
          setRoomId(val.roomId || match.roomId || '');
          setPassword(val.password || match.roomPassword || '');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(formatFirebaseError(err, 'Failed to read room details'), 'error');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, match, showToast]);

  if (!open || !match) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    setSaving(true);
    try {
      const payload = {
        roomId: roomId.trim(),
        password: password.trim(),
        cat: categoryTitle,
        updatedAt: Date.now(),
      };

      const updates: Record<string, unknown> = {
        [`roomDetails/${match.id}`]: payload,
      };
      if (match.roomId !== undefined) {
        updates[`matches/${categoryTitle}/${match.id}/roomId`] = null;
      }
      if (match.roomPassword !== undefined) {
        updates[`matches/${categoryTitle}/${match.id}/roomPassword`] = null;
      }

      await update(ref(db), updates);
      showToast('Room details saved for joined players', 'success');
      onSaved?.(match.id);
      onClose();
    } catch (err) {
      showToast(formatFirebaseError(err, 'Failed to save room details'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[105] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-modal-title"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-plum-border bg-plum p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gold/30 bg-gold/10 text-gold">
              <KeyRound className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 id="room-modal-title" className="truncate font-display text-base font-bold text-ink">
                Room Details
              </h3>
              <p className="truncate text-xs text-ink-muted">{match.matchTitle || 'Match'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close room modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-white/5 hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading room details</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="room-id-input" className="text-xs font-medium text-ink-muted">
                Room ID
              </label>
              <input
                id="room-id-input"
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                placeholder="Enter room ID"
                className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3.5 py-2 font-mono text-sm text-ink placeholder:font-sans placeholder:text-ink-muted/45 focus:border-royal focus:outline-none tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="room-password-input" className="text-xs font-medium text-ink-muted">
                Room Password
              </label>
              <input
                id="room-password-input"
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3.5 py-2 font-mono text-sm text-ink placeholder:font-sans placeholder:text-ink-muted/45 focus:border-royal focus:outline-none"
              />
            </div>

            <div className="mt-2 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="min-h-[44px] flex-1 rounded-xl border border-plum-border bg-plum-light px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-white/5 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-royal px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-royal-hover disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save Room</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
