import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { push, ref, remove } from 'firebase/database';
import { db, formatFirebaseError } from '../../lib/firebase';
import { useDataCache } from '../../context/DataCacheContext';
import { useToast } from '../../context/ToastContext';
import { SliderRecord } from '../../types';
import { ImageField } from '../ui/ImageField';
import { SmartImage } from '../ui/SmartImage';
import { ConfirmDialog } from '../ui/ConfirmDialog';

export function SlidersScreen() {
  const {
    sliders,
    slidersLoaded,
    slidersLoading,
    loadSliders,
    addSliderLocal,
    removeSliderLocal,
  } = useDataCache();
  const { showToast } = useToast();

  const [imageUrl, setImageUrl] = useState('');
  const [link, setLink] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SliderRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void loadSliders(false);
  }, [loadSliders]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanImg = imageUrl.trim();
    if (!cleanImg || saving) return;

    setSaving(true);
    try {
      const payload = { imageUrl: cleanImg, link: link.trim() };
      const createdRef = await push(ref(db, 'sliderImages'), payload);
      addSliderLocal({ id: createdRef.key || String(Date.now()), ...payload });
      setImageUrl('');
      setLink('');
      showToast('Slider added', 'success');
    } catch (err) {
      showToast(formatFirebaseError(err, 'Failed to add slider'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await remove(ref(db, `sliderImages/${deleteTarget.id}`));
      removeSliderLocal(deleteTarget.id);
      showToast('Slider deleted', 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast(formatFirebaseError(err, 'Failed to delete slider'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-plum-border bg-plum p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-ink">Add Slider Banner</h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              Upload a banner image via ImgBB or paste a direct image URL.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadSliders(true)}
            disabled={slidersLoading}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum-light px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-royal/60 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${slidersLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <ImageField
              id="slider-image"
              label="Slider image URL"
              value={imageUrl}
              onChange={setImageUrl}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label htmlFor="slider-link" className="text-xs font-medium text-ink-muted">
              Target link (optional)
            </label>
            <input
              id="slider-link"
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://..."
              className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/45 focus:border-royal focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-royal px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-royal-hover active:scale-[0.99] disabled:opacity-60 sm:w-auto"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              <span>Add Slider</span>
            </button>
          </div>
        </form>
      </section>

      <section>
        <h3 className="mb-3 font-display text-base font-bold text-ink">
          Sliders{' '}
          <span className="font-mono text-sm font-normal text-ink-muted tabular-nums">
            ({sliders.length})
          </span>
        </h3>

        {slidersLoading && !slidersLoaded ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-48 animate-pulse rounded-2xl border border-plum-border bg-plum" />
            ))}
          </div>
        ) : sliders.length === 0 ? (
          <div className="rounded-2xl border border-plum-border bg-plum px-5 py-10 text-center">
            <p className="text-sm font-medium text-ink">No sliders yet</p>
            <p className="mt-1 text-xs text-ink-muted">
              Add a banner above to populate the home carousel.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sliders.map((slider) => (
              <article
                key={slider.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-plum-border bg-plum"
              >
                <div className="aspect-[16/9] w-full overflow-hidden bg-obsidian">
                  <SmartImage
                    src={slider.imageUrl}
                    alt={slider.link || 'Slider banner'}
                    fallbackLabel="Banner preview"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 p-3.5">
                  <div className="min-w-0 flex-1">
                    {slider.link ? (
                      <a
                        href={slider.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-center gap-1.5 truncate text-xs font-medium text-gold hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{slider.link}</span>
                      </a>
                    ) : (
                      <span className="text-xs text-ink-muted">No link attached</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(slider)}
                    aria-label="Delete slider"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10 text-red-300 transition-colors hover:bg-red-500/20"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete slider?"
        description="Remove this banner image from sliderImages?"
        confirmLabel="Delete"
        destructive
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
