import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Flag,
  KeyRound,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react';
import { ref, remove, update } from 'firebase/database';
import { db, formatFirebaseError } from '../../lib/firebase';
import { useDataCache } from '../../context/DataCacheContext';
import { useToast } from '../../context/ToastContext';
import { MatchRecord, MatchStatus } from '../../types';
import { countJoinedPlayers, formatDateTime, formatINR, normalizeStatus, toNum } from '../../lib/utils';
import { SmartImage } from '../ui/SmartImage';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { MatchFormView } from './MatchFormView';
import { PlayersScreen } from './PlayersScreen';
import { RoomModal } from './RoomModal';

const STATUS_TABS: MatchStatus[] = ['Upcoming', 'Ongoing', 'Result', 'Cancelled'];

type MatchesSubView =
  | { kind: 'categories' }
  | { kind: 'list'; categoryTitle: string }
  | { kind: 'form'; categoryTitle: string; match: MatchRecord | null }
  | { kind: 'players'; categoryTitle: string; matchId: string; status: MatchStatus };

export function MatchesScreen() {
  const {
    categories,
    categoriesLoaded,
    categoriesLoading,
    loadCategories,
    matchesByCategory,
    matchesLoaded,
    matchesLoading,
    loadMatchesForCategory,
    upsertMatchLocal,
    removeMatchLocal,
  } = useDataCache();
  const { showToast } = useToast();

  const [subView, setSubView] = useState<MatchesSubView>({ kind: 'categories' });
  const [activeTab, setActiveTab] = useState<MatchStatus>('Upcoming');

  const [roomMatch, setRoomMatch] = useState<MatchRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MatchRecord | null>(null);
  const [endTarget, setEndTarget] = useState<MatchRecord | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  useEffect(() => {
    void loadCategories(false);
  }, [loadCategories]);

  useEffect(() => {
    if (subView.kind === 'list') {
      void loadMatchesForCategory(subView.categoryTitle, false);
    }
  }, [subView, loadMatchesForCategory]);

  const currentCatTitle = subView.kind === 'categories' ? '' : subView.categoryTitle;
  const categoryMatches = useMemo(
    () => (currentCatTitle ? matchesByCategory[currentCatTitle] || [] : []),
    [currentCatTitle, matchesByCategory]
  );

  const countsByStatus = useMemo(() => {
    const counts: Record<MatchStatus, number> = {
      Upcoming: 0,
      Ongoing: 0,
      Result: 0,
      Cancelled: 0,
    };
    for (const m of categoryMatches) {
      counts[normalizeStatus(m.status)] += 1;
    }
    return counts;
  }, [categoryMatches]);

  const visibleMatches = useMemo(
    () => categoryMatches.filter((m) => normalizeStatus(m.status) === activeTab),
    [categoryMatches, activeTab]
  );

  const handleStartMatch = async (match: MatchRecord) => {
    if (!currentCatTitle) return;
    try {
      await update(ref(db, `matches/${currentCatTitle}/${match.id}`), { status: 'Ongoing' });
      upsertMatchLocal(currentCatTitle, { ...match, status: 'Ongoing' });
      showToast('Match started', 'success');
    } catch (err) {
      showToast(formatFirebaseError(err, 'Failed to start match'), 'error');
    }
  };

  const handleConfirmEnd = async () => {
    if (!endTarget || !currentCatTitle || actionBusy) return;
    setActionBusy(true);
    try {
      await update(ref(db, `matches/${currentCatTitle}/${endTarget.id}`), { status: 'Result' });
      upsertMatchLocal(currentCatTitle, { ...endTarget, status: 'Result' });
      showToast('Match moved to Results', 'success');
      setEndTarget(null);
    } catch (err) {
      showToast(formatFirebaseError(err, 'Failed to end match'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !currentCatTitle || actionBusy) return;
    setActionBusy(true);
    try {
      await remove(ref(db, `matches/${currentCatTitle}/${deleteTarget.id}`));
      await remove(ref(db, `roomDetails/${deleteTarget.id}`));
      removeMatchLocal(currentCatTitle, deleteTarget.id);
      showToast('Match deleted', 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast(formatFirebaseError(err, 'Failed to delete match'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  // Sub-view: Add / Edit Match
  if (subView.kind === 'form') {
    return (
      <MatchFormView
        categoryTitle={subView.categoryTitle}
        initialMatch={subView.match}
        onCancel={() => setSubView({ kind: 'list', categoryTitle: subView.categoryTitle })}
        onSaved={(savedStatus) => {
          setActiveTab(savedStatus);
          setSubView({ kind: 'list', categoryTitle: subView.categoryTitle });
        }}
      />
    );
  }

  // Sub-view: Players & Results
  if (subView.kind === 'players') {
    return (
      <PlayersScreen
        categoryTitle={subView.categoryTitle}
        matchId={subView.matchId}
        matchStatus={subView.status}
        onBack={() => setSubView({ kind: 'list', categoryTitle: subView.categoryTitle })}
      />
    );
  }

  // Sub-view: Pick a Category
  if (subView.kind === 'categories') {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-ink">Choose a Game</h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              Matches load only for the category you open.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadCategories(true)}
            disabled={categoriesLoading}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-plum-light disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${categoriesLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {categoriesLoading && !categoriesLoaded ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-44 animate-pulse rounded-2xl border border-plum-border bg-plum"
              />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="rounded-2xl border border-plum-border bg-plum px-5 py-12 text-center">
            <p className="text-sm font-medium text-ink">No games available yet</p>
            <p className="mt-1 text-xs text-ink-muted">
              Add a game category first to create and manage matches.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveTab('Upcoming');
                  setSubView({ kind: 'list', categoryTitle: cat.title });
                }}
                className="group flex flex-col overflow-hidden rounded-2xl border border-plum-border bg-plum text-left transition-colors hover:border-royal/70 hover:bg-plum-light"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-obsidian">
                  <SmartImage
                    src={cat.imageUrl}
                    alt={cat.title}
                    fallbackLabel={cat.title}
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex w-full items-center justify-between gap-2 p-3.5">
                  <div className="min-w-0">
                    <div className="truncate font-display text-sm font-bold text-ink">
                      {cat.title}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-ink-muted">
                      {cat.subTitle || 'Open matches'}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-gold" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Sub-view: Matches list for selected category
  const loadingList = Boolean(matchesLoading[currentCatTitle]);
  const loadedList = Boolean(matchesLoaded[currentCatTitle]);

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSubView({ kind: 'categories' })}
            className="flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-plum-light"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Games</span>
          </button>
          <h3 className="truncate font-display text-base font-bold text-ink sm:text-lg">
            {currentCatTitle}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadMatchesForCategory(currentCatTitle, true)}
            disabled={loadingList}
            className="flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-plum-light disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setSubView({ kind: 'form', categoryTitle: currentCatTitle, match: null })
            }
            className="flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-royal px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-royal-hover active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Match</span>
          </button>
        </div>
      </div>

      {/* Status Tabs */}
      <div
        role="tablist"
        aria-label="Match status filter"
        className="flex gap-1 overflow-x-auto rounded-2xl border border-plum-border bg-plum p-1"
      >
        {STATUS_TABS.map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setActiveTab(tab)}
              className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-royal text-white shadow-sm'
                  : 'text-ink-muted hover:bg-white/5 hover:text-ink'
              }`}
            >
              <span>{tab}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  active ? 'text-gold-soft' : 'text-ink-muted/75'
                }`}
              >
                {countsByStatus[tab]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Match Cards */}
      {loadingList && !loadedList ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-2xl border border-plum-border bg-plum" />
          ))}
        </div>
      ) : visibleMatches.length === 0 ? (
        <div className="rounded-2xl border border-plum-border bg-plum px-5 py-12 text-center">
          <p className="text-sm font-medium text-ink">No {activeTab.toLowerCase()} matches</p>
          <p className="mt-1 text-xs text-ink-muted">
            {activeTab === 'Upcoming'
              ? 'Create a new match for this game to get started.'
              : `No matches are currently marked as ${activeTab}.`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {visibleMatches.map((match) => {
            const joined = countJoinedPlayers(match);
            const totalSlots = toNum(match.slot);
            const pct = totalSlots > 0 ? Math.min(100, (joined / totalSlots) * 100) : 0;
            const status = normalizeStatus(match.status);

            return (
              <article
                key={match.id}
                className="flex flex-col gap-3 rounded-2xl border border-plum-border bg-plum p-4"
              >
                <div className="flex gap-3.5">
                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-obsidian sm:h-24 sm:w-28">
                    <SmartImage
                      src={match.imageUrl}
                      alt={match.matchTitle || 'Match banner'}
                      fallbackLabel={match.map || currentCatTitle}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="truncate font-display text-base font-bold text-ink">
                        {match.matchTitle || 'Untitled Match'}
                      </h4>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(match)}
                        aria-label={`Delete ${match.matchTitle || 'match'}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-red-400 transition-colors hover:bg-red-500/15"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <p className="mt-0.5 truncate text-xs text-ink-muted">
                      <span className="font-mono tabular-nums">
                        {formatDateTime(match.scheduledTimestamp || match.matchTime)}
                      </span>
                      <span className="mx-1.5 opacity-45">·</span>
                      {match.matchType || 'Solo'} {match.version || 'TPP'}
                      {match.map ? (
                        <>
                          <span className="mx-1.5 opacity-45">·</span>
                          {match.map}
                        </>
                      ) : null}
                    </p>

                    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs text-ink tabular-nums">
                      <span>
                        Prize <strong className="text-gold">{formatINR(match.totalPrize)}</strong>
                      </span>
                      <span className="text-ink-muted/45">·</span>
                      <span>Fee {formatINR(match.entryFee)}</span>
                      <span className="text-ink-muted/45">·</span>
                      <span>Kill {formatINR(match.perKill)}</span>
                      {match.matchCode ? (
                        <>
                          <span className="text-ink-muted/45">·</span>
                          <span className="text-ink-muted">#{match.matchCode}</span>
                        </>
                      ) : null}
                    </p>

                    {/* Slot Fill Bar */}
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-obsidian">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-royal to-gold transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-medium text-ink-muted tabular-nums">
                        {joined}/{totalSlots || '—'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Staff Actions (NO Cancel+Refund, NO Pay Winners) */}
                <div className="flex flex-wrap items-center gap-2 border-t border-plum-border/60 pt-3">
                  {status === 'Upcoming' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setSubView({ kind: 'form', categoryTitle: currentCatTitle, match })
                        }
                        className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum-light px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-royal/60"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSubView({
                            kind: 'players',
                            categoryTitle: currentCatTitle,
                            matchId: match.id,
                            status,
                          })
                        }
                        className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum-light px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-royal/60"
                      >
                        <Users className="h-3.5 w-3.5" />
                        <span>Players</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRoomMatch(match)}
                        className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum-light px-3 py-1.5 text-xs font-semibold text-gold transition-colors hover:border-gold/50"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>Room</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleStartMatch(match)}
                        className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Start</span>
                      </button>
                    </>
                  )}

                  {status === 'Ongoing' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setRoomMatch(match)}
                        className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum-light px-3 py-1.5 text-xs font-semibold text-gold transition-colors hover:border-gold/50"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>Room</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSubView({
                            kind: 'players',
                            categoryTitle: currentCatTitle,
                            matchId: match.id,
                            status,
                          })
                        }
                        className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-royal px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-royal-hover"
                      >
                        <Users className="h-3.5 w-3.5" />
                        <span>Result Entry</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEndTarget(match)}
                        className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/20"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        <span>End</span>
                      </button>
                    </>
                  )}

                  {(status === 'Result' || status === 'Cancelled') && (
                    <button
                      type="button"
                      onClick={() =>
                        setSubView({
                          kind: 'players',
                          categoryTitle: currentCatTitle,
                          matchId: match.id,
                          status,
                        })
                      }
                      className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum-light px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-royal/60"
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>View Results</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Room Details Modal */}
      <RoomModal
        open={roomMatch !== null}
        categoryTitle={currentCatTitle}
        match={roomMatch}
        onClose={() => setRoomMatch(null)}
        onSaved={(matchId) => {
          const target = categoryMatches.find((m) => m.id === matchId);
          if (target && (target.roomId !== undefined || target.roomPassword !== undefined)) {
            const copy = { ...target };
            delete copy.roomId;
            delete copy.roomPassword;
            upsertMatchLocal(currentCatTitle, copy);
          }
        }}
      />

      {/* End Match Confirm */}
      <ConfirmDialog
        open={endTarget !== null}
        title="End match?"
        description={
          endTarget
            ? `Move "${endTarget.matchTitle || 'this match'}" to Results? Make sure player kills and winnings are saved.`
            : ''
        }
        confirmLabel="End match"
        busy={actionBusy}
        onCancel={() => setEndTarget(null)}
        onConfirm={() => void handleConfirmEnd()}
      />

      {/* Delete Match Confirm */}
      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete match?"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.matchTitle || 'this match'}" and its room details permanently?`
            : ''
        }
        confirmLabel="Delete match"
        destructive
        busy={actionBusy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
