import React, { useState } from 'react';
import { ArrowLeft, Loader2, Save } from 'lucide-react';
import { push, ref, update } from 'firebase/database';
import { db, formatFirebaseError } from '../../lib/firebase';
import { useDataCache } from '../../context/DataCacheContext';
import { useToast } from '../../context/ToastContext';
import { MatchRecord, MatchStatus, MatchType, MatchVersion } from '../../types';
import { generateMatchCode, normalizeStatus, toDatetimeLocal, toNum } from '../../lib/utils';
import { ImageField } from '../ui/ImageField';

interface MatchFormViewProps {
  categoryTitle: string;
  initialMatch: MatchRecord | null;
  onCancel: () => void;
  onSaved: (status: MatchStatus) => void;
}

export function MatchFormView({
  categoryTitle,
  initialMatch,
  onCancel,
  onSaved,
}: MatchFormViewProps) {
  const { upsertMatchLocal } = useDataCache();
  const { showToast } = useToast();
  const isEdit = Boolean(initialMatch?.id);

  const [matchTitle, setMatchTitle] = useState(initialMatch?.matchTitle || '');
  const [matchTime, setMatchTime] = useState(
    toDatetimeLocal(initialMatch?.matchTime, initialMatch?.scheduledTimestamp)
  );
  const [imageUrl, setImageUrl] = useState(initialMatch?.imageUrl || '');
  const [logoUrl, setLogoUrl] = useState(initialMatch?.logoUrl || '');
  const [ytLiveUrl, setYtLiveUrl] = useState(initialMatch?.ytLiveUrl || '');
  const [map, setMap] = useState(initialMatch?.map || '');
  const [totalPrize, setTotalPrize] = useState(
    initialMatch?.totalPrize !== undefined ? String(initialMatch.totalPrize) : ''
  );
  const [winningPrize, setWinningPrize] = useState(
    initialMatch?.winningPrize !== undefined ? String(initialMatch.winningPrize) : ''
  );
  const [entryFee, setEntryFee] = useState(
    initialMatch?.entryFee !== undefined ? String(initialMatch.entryFee) : ''
  );
  const [perKill, setPerKill] = useState(
    initialMatch?.perKill !== undefined ? String(initialMatch.perKill) : ''
  );
  const [slot, setSlot] = useState(
    initialMatch?.slot !== undefined ? String(initialMatch.slot) : '48'
  );
  const [matchType, setMatchType] = useState<MatchType>(
    (initialMatch?.matchType as MatchType) || 'Solo'
  );
  const [version, setVersion] = useState<MatchVersion>(
    (initialMatch?.version as MatchVersion) || 'TPP'
  );
  const [status, setStatus] = useState<MatchStatus>(
    initialMatch?.status ? normalizeStatus(initialMatch.status) : 'Upcoming'
  );
  const [prizes, setPrizes] = useState(initialMatch?.prizes || '');
  const [aboutMatch, setAboutMatch] = useState(initialMatch?.aboutMatch || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchTitle.trim() || saving) return;

    setSaving(true);
    try {
      const scheduledTimestamp = matchTime ? Date.parse(matchTime) || 0 : 0;
      const baseData = {
        categoryTitle,
        categoryId: categoryTitle,
        matchTitle: matchTitle.trim(),
        matchTime: matchTime.trim(),
        scheduledTimestamp,
        imageUrl: imageUrl.trim(),
        logoUrl: logoUrl.trim(),
        ytLiveUrl: ytLiveUrl.trim(),
        map: map.trim(),
        totalPrize: toNum(totalPrize),
        winningPrize: toNum(winningPrize),
        entryFee: toNum(entryFee),
        perKill: toNum(perKill),
        slot: toNum(slot) || 48,
        matchType,
        version,
        status,
        prizes: prizes.trim(),
        aboutMatch: aboutMatch.trim(),
      };

      if (isEdit && initialMatch) {
        await update(ref(db, `matches/${categoryTitle}/${initialMatch.id}`), baseData);
        upsertMatchLocal(categoryTitle, { ...initialMatch, ...baseData });
        showToast('Match updated', 'success');
      } else {
        const createData = {
          ...baseData,
          currentPlayers: 0,
          matchCode: generateMatchCode(),
          createdAt: Date.now(),
        };
        const createdRef = await push(ref(db, `matches/${categoryTitle}`), createData);
        upsertMatchLocal(categoryTitle, {
          id: createdRef.key || String(Date.now()),
          ...createData,
        });
        showToast('Match created', 'success');
      }

      onSaved(status);
    } catch (err) {
      showToast(formatFirebaseError(err, 'Failed to save match'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onCancel}
          className="flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-plum-light"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Cancel</span>
        </button>
        <span className="text-xs font-medium text-ink-muted">{categoryTitle}</span>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-plum-border bg-plum p-4 sm:p-6"
      >
        <h3 className="mb-5 font-display text-lg font-bold text-ink">
          {isEdit ? 'Edit Match' : 'Add Match'}
        </h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="m-title" className="text-xs font-medium text-ink-muted">
              Match title<span className="ml-0.5 text-gold">*</span>
            </label>
            <input
              id="m-title"
              type="text"
              required
              value={matchTitle}
              onChange={(e) => setMatchTitle(e.target.value)}
              placeholder="e.g. Evening Classic Erangel"
              className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/45 focus:border-royal focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="m-time" className="text-xs font-medium text-ink-muted">
              Date &amp; time<span className="ml-0.5 text-gold">*</span>
            </label>
            <input
              id="m-time"
              type="datetime-local"
              required
              value={matchTime}
              onChange={(e) => setMatchTime(e.target.value)}
              className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3.5 py-2 font-mono text-sm text-ink focus:border-royal focus:outline-none [color-scheme:dark]"
            />
          </div>

          <ImageField
            id="m-banner"
            label="Banner image URL"
            value={imageUrl}
            onChange={setImageUrl}
          />

          <ImageField
            id="m-logo"
            label="Logo URL"
            value={logoUrl}
            onChange={setLogoUrl}
            previewAspect="square"
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="m-yt" className="text-xs font-medium text-ink-muted">
              YouTube live URL
            </label>
            <input
              id="m-yt"
              type="url"
              value={ytLiveUrl}
              onChange={(e) => setYtLiveUrl(e.target.value)}
              placeholder="https://youtube.com/..."
              className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/45 focus:border-royal focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="m-map" className="text-xs font-medium text-ink-muted">
              Map
            </label>
            <input
              id="m-map"
              type="text"
              value={map}
              onChange={(e) => setMap(e.target.value)}
              placeholder="e.g. Erangel, Bermuda"
              className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/45 focus:border-royal focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 md:col-span-2 md:grid-cols-5">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-total" className="text-xs font-medium text-ink-muted">
                Total prize ₹
              </label>
              <input
                id="m-total"
                type="number"
                min="0"
                inputMode="numeric"
                value={totalPrize}
                onChange={(e) => setTotalPrize(e.target.value)}
                placeholder="0"
                className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3 py-2 font-mono text-sm text-ink tabular-nums focus:border-royal focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-win" className="text-xs font-medium text-ink-muted">
                Winner prize ₹
              </label>
              <input
                id="m-win"
                type="number"
                min="0"
                inputMode="numeric"
                value={winningPrize}
                onChange={(e) => setWinningPrize(e.target.value)}
                placeholder="0"
                className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3 py-2 font-mono text-sm text-ink tabular-nums focus:border-royal focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-fee" className="text-xs font-medium text-ink-muted">
                Entry fee ₹
              </label>
              <input
                id="m-fee"
                type="number"
                min="0"
                inputMode="numeric"
                value={entryFee}
                onChange={(e) => setEntryFee(e.target.value)}
                placeholder="0"
                className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3 py-2 font-mono text-sm text-ink tabular-nums focus:border-royal focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-kill" className="text-xs font-medium text-ink-muted">
                Per kill ₹
              </label>
              <input
                id="m-kill"
                type="number"
                min="0"
                inputMode="numeric"
                value={perKill}
                onChange={(e) => setPerKill(e.target.value)}
                placeholder="0"
                className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3 py-2 font-mono text-sm text-ink tabular-nums focus:border-royal focus:outline-none"
              />
            </div>

            <div className="col-span-2 flex flex-col gap-1.5 md:col-span-1">
              <label htmlFor="m-slot" className="text-xs font-medium text-ink-muted">
                Total slots
              </label>
              <input
                id="m-slot"
                type="number"
                min="1"
                inputMode="numeric"
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
                placeholder="48"
                className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3 py-2 font-mono text-sm text-ink tabular-nums focus:border-royal focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 md:col-span-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-type" className="text-xs font-medium text-ink-muted">
                Type
              </label>
              <select
                id="m-type"
                value={matchType}
                onChange={(e) => setMatchType(e.target.value as MatchType)}
                className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3 py-2 text-sm text-ink focus:border-royal focus:outline-none"
              >
                <option value="Solo">Solo</option>
                <option value="Duo">Duo</option>
                <option value="Squad">Squad</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-version" className="text-xs font-medium text-ink-muted">
                Version
              </label>
              <select
                id="m-version"
                value={version}
                onChange={(e) => setVersion(e.target.value as MatchVersion)}
                className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3 py-2 text-sm text-ink focus:border-royal focus:outline-none"
              >
                <option value="TPP">TPP</option>
                <option value="FPP">FPP</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-status" className="text-xs font-medium text-ink-muted">
                Status
              </label>
              <select
                id="m-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as MatchStatus)}
                className="min-h-[44px] rounded-xl border border-plum-border bg-obsidian px-3 py-2 text-sm text-ink focus:border-royal focus:outline-none"
              >
                <option value="Upcoming">Upcoming</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Result">Result</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label htmlFor="m-prizes" className="text-xs font-medium text-ink-muted">
              Prizes (one per line, e.g. 1st: 500)
            </label>
            <textarea
              id="m-prizes"
              rows={3}
              value={prizes}
              onChange={(e) => setPrizes(e.target.value)}
              placeholder={'1st: 500\n2nd: 300\n3rd: 150'}
              className="rounded-xl border border-plum-border bg-obsidian px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/45 focus:border-royal focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label htmlFor="m-about" className="text-xs font-medium text-ink-muted">
              About match / rules
            </label>
            <textarea
              id="m-about"
              rows={3}
              value={aboutMatch}
              onChange={(e) => setAboutMatch(e.target.value)}
              placeholder="Match rules, check-in timing, or special notes"
              className="rounded-xl border border-plum-border bg-obsidian px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/45 focus:border-royal focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="min-h-[44px] rounded-xl border border-plum-border bg-plum-light px-5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-white/5 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-royal px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-royal-hover active:scale-[0.99] disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>{isEdit ? 'Save Changes' : 'Create Match'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
