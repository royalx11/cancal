import React, { useEffect, useState } from 'react';
import { Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { push, ref, remove } from 'firebase/database';
import { db, formatFirebaseError } from '../../lib/firebase';
import { useDataCache } from '../../context/DataCacheContext';
import { useToast } from '../../context/ToastContext';
import { NoticeRecord } from '../../types';
import { formatFullDate } from '../../lib/utils';
import { ConfirmDialog } from '../ui/ConfirmDialog';

export function NoticesScreen() {
  const {
    notices,
    noticesLoaded,
    noticesLoading,
    loadNotices,
    addNoticeLocal,
    removeNoticeLocal,
  } = useDataCache();
  const { showToast } = useToast();

  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NoticeRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void loadNotices(false);
  }, [loadNotices]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || saving) return;

    setSaving(true);
    try {
      const payload = { text: clean, date: new Date().toISOString() };
      const createdRef = await push(ref(db, 'notices'), payload);
      addNoticeLocal({ id: createdRef.key || String(Date.now()), ...payload });
      setText('');
      showToast('Notice published', 'success');
    } catch (err) {
      showToast(formatFirebaseError(err, 'Failed to add notice'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await remove(ref(db, `notices/${deleteTarget.id}`));
      removeNoticeLocal(deleteTarget.id);
      showToast('Notice deleted', 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast(formatFirebaseError(err, 'Failed to delete notice'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-plum-border bg-plum p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-ink">Post Notice</h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              Announcements appear directly in the app notice feed.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadNotices(true)}
            disabled={noticesLoading}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum-light px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-royal/60 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${noticesLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <form onSubmit={handleAdd} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="notice-text" className="text-xs font-medium text-ink-muted">
              Notice text<span className="ml-0.5 text-gold">*</span>
            </label>
            <textarea
              id="notice-text"
              rows={3}
              required
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write an announcement for players..."
              className="rounded-xl border border-plum-border bg-obsidian px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/45 focus:border-royal focus:outline-none"
            />
          </div>
          <div>
            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-royal px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-royal-hover active:scale-[0.99] disabled:opacity-60 sm:w-auto"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              <span>Publish Notice</span>
            </button>
          </div>
        </form>
      </section>

      <section>
        <h3 className="mb-3 font-display text-base font-bold text-ink">
          Active Notices{' '}
          <span className="font-mono text-sm font-normal text-ink-muted tabular-nums">
            ({notices.length})
          </span>
        </h3>

        {noticesLoading && !noticesLoaded ? (
          <div className="flex flex-col gap-2.5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-20 animate-pulse rounded-2xl border border-plum-border bg-plum" />
            ))}
          </div>
        ) : notices.length === 0 ? (
          <div className="rounded-2xl border border-plum-border bg-plum px-5 py-10 text-center">
            <p className="text-sm font-medium text-ink">No notices yet</p>
            <p className="mt-1 text-xs text-ink-muted">
              Publish a notice above to display updates to players.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-plum-border rounded-2xl border border-plum-border bg-plum">
            {notices.map((notice) => (
              <article
                key={notice.id}
                className="flex items-start justify-between gap-4 p-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
                    {notice.text}
                  </p>
                  {notice.date && (
                    <p className="mt-1.5 font-mono text-xs text-ink-muted tabular-nums">
                      {formatFullDate(notice.date)}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(notice)}
                  aria-label="Delete notice"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10 text-red-300 transition-colors hover:bg-red-500/20"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete notice?"
        description="Remove this notice from the app?"
        confirmLabel="Delete"
        destructive
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
