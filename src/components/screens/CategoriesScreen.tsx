import React, { useEffect, useState } from 'react';
import { Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { push, ref, remove } from 'firebase/database';
import { db, formatFirebaseError } from '../../lib/firebase';
import { useDataCache } from '../../context/DataCacheContext';
import { useToast } from '../../context/ToastContext';
import { GameCategory } from '../../types';
import { ImageField } from '../ui/ImageField';
import { SmartImage } from '../ui/SmartImage';
import { ConfirmDialog } from '../ui/ConfirmDialog';

export function CategoriesScreen() {
  const {
    categories,
    categoriesLoaded,
    categoriesLoading,
    loadCategories,
    addCategoryLocal,
    removeCategoryLocal,
  } = useDataCache();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [subTitle, setSubTitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<GameCategory | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void loadCategories(false);
  }, [loadCategories]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || saving) return;

    setSaving(true);
    try {
      const payload = {
        title: cleanTitle,
        subTitle: subTitle.trim() || cleanTitle,
        imageUrl: imageUrl.trim(),
      };
      const newRef = await push(ref(db, 'categories'), payload);
      addCategoryLocal({ id: newRef.key || String(Date.now()), ...payload });
      setTitle('');
      setSubTitle('');
      setImageUrl('');
      showToast('Game added', 'success');
    } catch (err) {
      showToast(formatFirebaseError(err, 'Failed to add game'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await remove(ref(db, `categories/${deleteTarget.id}`));
      if (deleteTarget.title) {
        await remove(ref(db, `matches/${deleteTarget.title}`));
      }
      removeCategoryLocal(deleteTarget.id, deleteTarget.title);
      showToast(`Deleted "${deleteTarget.title}" and its matches`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast(formatFirebaseError(err, 'Failed to delete game'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Add Game Form */}
      <section className="rounded-2xl border border-plum-border bg-plum p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-ink">Add Game or Mode</h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              New categories appear immediately in match selection.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadCategories(true)}
            disabled={categoriesLoading}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum-light px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-royal/60 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${categoriesLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cat-title" className="text-xs font-medium text-ink-muted">
              Game / Mode title<span className="ml-0.5 text-gold">*</span>
            </label>
            <input
              id="cat-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. BGMI Squad"
              className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/45 focus:border-royal focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="cat-subtitle" className="text-xs font-medium text-ink-muted">
              Sub title
            </label>
            <input
              id="cat-subtitle"
              type="text"
              value={subTitle}
              onChange={(e) => setSubTitle(e.target.value)}
              placeholder="Shown in the user app"
              className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/45 focus:border-royal focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <ImageField
              id="cat-image"
              label="Image URL"
              value={imageUrl}
              onChange={setImageUrl}
              placeholder="https://... or upload an image"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-royal px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-royal-hover active:scale-[0.99] disabled:opacity-60 sm:w-auto"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              <span>Add Game</span>
            </button>
          </div>
        </form>
      </section>

      {/* Existing Games */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-ink">
            Games{' '}
            <span className="font-mono text-sm font-normal text-ink-muted tabular-nums">
              ({categories.length})
            </span>
          </h3>
        </div>

        {categoriesLoading && !categoriesLoaded ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-48 animate-pulse rounded-2xl border border-plum-border bg-plum"
              />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="rounded-2xl border border-plum-border bg-plum px-5 py-10 text-center">
            <p className="text-sm font-medium text-ink">No games added yet</p>
            <p className="mt-1 text-xs text-ink-muted">
              Add your first game or mode using the form above.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((cat) => (
              <article
                key={cat.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-plum-border bg-plum"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-obsidian">
                  <SmartImage
                    src={cat.imageUrl}
                    alt={cat.title}
                    fallbackLabel={cat.title}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col p-3.5">
                  <h4 className="truncate font-display text-sm font-bold text-ink" title={cat.title}>
                    {cat.title}
                  </h4>
                  <p className="mt-0.5 truncate text-xs text-ink-muted">
                    {cat.subTitle || cat.title}
                  </p>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(cat)}
                    className="mt-3 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete game?"
        description={
          deleteTarget
            ? `This will remove "${deleteTarget.title}" and delete all matches under matches/${deleteTarget.title}. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete game"
        destructive
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
