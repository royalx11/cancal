import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Calculator, Loader2, RefreshCw, Save, Search } from 'lucide-react';
import { ref, update } from 'firebase/database';
import { db, formatFirebaseError } from '../../lib/firebase';
import { useDataCache } from '../../context/DataCacheContext';
import { useToast } from '../../context/ToastContext';
import { MatchRecord, MatchStatus, MergedPlayer } from '../../types';
import { formatINR, mergeMatchPlayers, toNum } from '../../lib/utils';

interface PlayersScreenProps {
  categoryTitle: string;
  matchId: string;
  matchStatus: MatchStatus;
  onBack: () => void;
}

interface ScoreDraft {
  kills: string;
  winning: string;
}

export function PlayersScreen({
  categoryTitle,
  matchId,
  matchStatus,
  onBack,
}: PlayersScreenProps) {
  const { loadSingleMatch, updateSingleMatchLocal } = useDataCache();
  const { showToast } = useToast();

  const [match, setMatch] = useState<MatchRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState<Record<string, ScoreDraft>>({});
  const [saving, setSaving] = useState(false);

  const isEditable = matchStatus === 'Ongoing';

  const hydrateDrafts = useCallback((m: MatchRecord) => {
    const merged = mergeMatchPlayers(m);
    const next: Record<string, ScoreDraft> = {};
    for (const p of merged) {
      next[p.uid] = {
        kills: String(toNum(p.kills)),
        winning: String(toNum(p.winning)),
      };
    }
    setDrafts(next);
  }, []);

  const fetchMatch = useCallback(
    async (force: boolean) => {
      setLoading(true);
      const data = await loadSingleMatch(categoryTitle, matchId, force);
      setMatch(data);
      if (data) {
        hydrateDrafts(data);
      }
      setLoading(false);
    },
    [categoryTitle, matchId, loadSingleMatch, hydrateDrafts]
  );

  useEffect(() => {
    void fetchMatch(false);
  }, [fetchMatch]);

  const players: MergedPlayer[] = useMemo(() => mergeMatchPlayers(match), [match]);

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return players;
    return players.filter((p) => {
      const hay = `${p.gameName || ''} ${p.username || ''} ${p.slot || ''} ${p.teamNumber || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [players, search]);

  const handleFieldChange = (uid: string, field: 'kills' | 'winning', value: string) => {
    setDrafts((prev) => ({
      ...prev,
      [uid]: {
        kills: prev[uid]?.kills ?? '0',
        winning: prev[uid]?.winning ?? '0',
        [field]: value,
      },
    }));
  };

  const handleAutoCalculate = () => {
    const perKill = toNum(match?.perKill);
    setDrafts((prev) => {
      const next: Record<string, ScoreDraft> = { ...prev };
      for (const p of players) {
        const kills = toNum(prev[p.uid]?.kills ?? p.kills);
        next[p.uid] = {
          kills: String(kills),
          winning: String(kills * perKill),
        };
      }
      return next;
    });
    showToast(`Calculated winning = kills × ${formatINR(perKill)}`, 'info');
  };

  const handleSaveResults = async () => {
    if (!match || saving) return;

    const updates: Record<string, number> = {};
    const basePath = `matches/${categoryTitle}/${matchId}`;

    const nextJoinedUsers = match.joinedUsers ? { ...match.joinedUsers } : undefined;
    const nextJoinedPlayers = match.joinedPlayers ? { ...match.joinedPlayers } : undefined;

    for (const p of players) {
      const draft = drafts[p.uid];
      const kills = Math.max(0, toNum(draft?.kills ?? p.kills));
      const winning = Math.max(0, toNum(draft?.winning ?? p.winning));

      if (match.joinedUsers?.[p.uid]) {
        updates[`${basePath}/joinedUsers/${p.uid}/kills`] = kills;
        updates[`${basePath}/joinedUsers/${p.uid}/winning`] = winning;
        if (nextJoinedUsers) {
          nextJoinedUsers[p.uid] = { ...nextJoinedUsers[p.uid], kills, winning };
        }
      }
      if (match.joinedPlayers?.[p.uid]) {
        updates[`${basePath}/joinedPlayers/${p.uid}/kills`] = kills;
        updates[`${basePath}/joinedPlayers/${p.uid}/winning`] = winning;
        if (nextJoinedPlayers) {
          nextJoinedPlayers[p.uid] = { ...nextJoinedPlayers[p.uid], kills, winning };
        }
      }
    }

    if (Object.keys(updates).length === 0) {
      showToast('No player entries to update in joinedUsers or joinedPlayers', 'info');
      return;
    }

    setSaving(true);
    try {
      await update(ref(db), updates);
      const updatedMatch: MatchRecord = {
        ...match,
        ...(nextJoinedUsers ? { joinedUsers: nextJoinedUsers } : {}),
        ...(nextJoinedPlayers ? { joinedPlayers: nextJoinedPlayers } : {}),
      };
      setMatch(updatedMatch);
      updateSingleMatchLocal(categoryTitle, updatedMatch);
      showToast('Results saved', 'success');
    } catch (err) {
      showToast(formatFirebaseError(err, 'Failed to save results'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-plum-light"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Matches</span>
        </button>

        <button
          type="button"
          onClick={() => void fetchMatch(true)}
          disabled={loading}
          className="flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-plum-light disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Match Header Summary */}
      <section className="rounded-2xl border border-plum-border bg-plum p-4 sm:p-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="truncate font-display text-lg font-bold text-ink">
              {match?.matchTitle || 'Players & Results'}
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              {categoryTitle}
              <span className="mx-1.5 opacity-50">·</span>
              {matchStatus}
              {match ? (
                <>
                  <span className="mx-1.5 opacity-50">·</span>
                  <span className="font-mono tabular-nums">
                    Per kill {formatINR(match.perKill)}
                  </span>
                </>
              ) : null}
            </p>
          </div>
          <div className="font-mono text-sm font-semibold text-gold tabular-nums whitespace-nowrap">
            {players.length}/{match?.slot ?? '—'} joined
          </div>
        </div>

        {/* Search */}
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by game name, username, slot, or team"
            className="min-h-[44px] w-full rounded-xl border border-plum-border bg-obsidian py-2 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-muted/45 focus:border-royal focus:outline-none"
          />
        </div>

        {/* Player List */}
        <div className="mt-4">
          {loading ? (
            <div className="flex flex-col gap-2">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-16 animate-pulse rounded-xl bg-obsidian/70" />
              ))}
            </div>
          ) : !match ? (
            <div className="py-10 text-center text-sm text-ink-muted">
              Match not found.
            </div>
          ) : filteredPlayers.length === 0 ? (
            <div className="py-10 text-center text-sm text-ink-muted">
              {players.length === 0 ? 'No players have joined this match yet.' : 'No players match your search.'}
            </div>
          ) : (
            <div className="divide-y divide-plum-border/70 border-y border-plum-border/70">
              {filteredPlayers.map((p) => {
                const draft = drafts[p.uid] || {
                  kills: String(toNum(p.kills)),
                  winning: String(toNum(p.winning)),
                };
                return (
                  <div
                    key={p.uid}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="font-mono text-xs font-semibold text-gold tabular-nums">
                          #{p.slot ?? '—'}
                        </span>
                        <span className="truncate text-sm font-semibold text-ink">
                          {p.gameName || p.username || 'Player'}
                        </span>
                        {p.paid && (
                          <span className="text-[11px] font-semibold tracking-wide text-emerald-400">
                            PAID
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-ink-muted">
                        {p.username || p.uid}
                        <span className="mx-1.5 opacity-45">·</span>
                        Team {p.teamNumber ?? '—'}
                        {p.position ? (
                          <>
                            <span className="mx-1.5 opacity-45">·</span>
                            {p.position}
                          </>
                        ) : null}
                      </div>
                    </div>

                    {isEditable ? (
                      <div className="flex shrink-0 items-end gap-2.5">
                        <div className="flex flex-col gap-1">
                          <label
                            htmlFor={`kills-${p.uid}`}
                            className="text-[11px] font-medium text-ink-muted"
                          >
                            Kills
                          </label>
                          <input
                            id={`kills-${p.uid}`}
                            type="number"
                            min="0"
                            inputMode="numeric"
                            value={draft.kills}
                            onChange={(e) => handleFieldChange(p.uid, 'kills', e.target.value)}
                            className="min-h-[42px] w-20 rounded-xl border border-plum-border bg-obsidian px-2.5 py-1.5 text-center font-mono text-sm text-ink tabular-nums focus:border-royal focus:outline-none"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label
                            htmlFor={`win-${p.uid}`}
                            className="text-[11px] font-medium text-ink-muted"
                          >
                            Winning ₹
                          </label>
                          <input
                            id={`win-${p.uid}`}
                            type="number"
                            min="0"
                            inputMode="numeric"
                            value={draft.winning}
                            onChange={(e) => handleFieldChange(p.uid, 'winning', e.target.value)}
                            className="min-h-[42px] w-24 rounded-xl border border-plum-border bg-obsidian px-2.5 py-1.5 text-center font-mono text-sm text-ink tabular-nums focus:border-royal focus:outline-none"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex shrink-0 items-center gap-3 font-mono text-sm tabular-nums">
                        <span className="text-ink-muted">
                          Kills <strong className="text-ink">{toNum(p.kills)}</strong>
                        </span>
                        <span className="text-emerald-400 font-semibold">
                          {formatINR(p.winning)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Actions (Staff only: Auto calculate + Save results; NO pay winners!) */}
        {isEditable && players.length > 0 && (
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={handleAutoCalculate}
              disabled={saving}
              className="flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-gold/35 bg-gold/10 px-4 py-2 text-sm font-semibold text-gold transition-colors hover:bg-gold/15 disabled:opacity-60"
            >
              <Calculator className="h-4 w-4" />
              <span>Auto: kills × perKill</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSaveResults()}
              disabled={saving}
              className="flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-royal px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-royal-hover active:scale-[0.99] disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>Save results</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
