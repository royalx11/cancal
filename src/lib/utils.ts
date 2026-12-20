import { MatchRecord, MatchStatus, MergedPlayer, PlayerEntry } from '../types';

export function toNum(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function normalizeStatus(rawStatus?: string): MatchStatus {
  const s = String(rawStatus || 'upcoming').trim().toLowerCase();
  if (s === 'ongoing' || s === 'live') return 'Ongoing';
  if (s === 'result' || s === 'results' || s === 'complete' || s === 'completed') return 'Result';
  if (s.startsWith('cancel')) return 'Cancelled';
  return 'Upcoming';
}

export function formatDateTime(ts?: number | string): string {
  if (!ts) return 'Unscheduled';
  const parsed = typeof ts === 'number' ? ts : Date.parse(ts);
  if (!Number.isFinite(parsed) || parsed <= 0) return String(ts);
  return new Date(parsed).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatFullDate(iso?: string): string {
  if (!iso) return 'Unknown date';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  return new Date(parsed).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function toDatetimeLocal(matchTime?: string, scheduledTimestamp?: number): string {
  if (matchTime && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(matchTime)) {
    return matchTime.slice(0, 16);
  }
  const ts = scheduledTimestamp || (matchTime ? Date.parse(matchTime) : 0);
  if (!ts || !Number.isFinite(ts)) return '';
  const offsetMs = new Date().getTimezoneOffset() * 60_000;
  return new Date(ts - offsetMs).toISOString().slice(0, 16);
}

export function formatINR(value?: number): string {
  return `₹${toNum(value).toLocaleString('en-IN')}`;
}

export function mergeMatchPlayers(match: MatchRecord | null | undefined): MergedPlayer[] {
  if (!match) return [];

  const merged = new Map<string, MergedPlayer>();
  const sources: Array<{
    key: 'joinedUsers' | 'joinedPlayers' | 'participants';
    data?: Record<string, PlayerEntry>;
  }> = [
    { key: 'joinedUsers', data: match.joinedUsers },
    { key: 'joinedPlayers', data: match.joinedPlayers },
    { key: 'participants', data: match.participants },
  ];

  for (const src of sources) {
    if (!src.data || typeof src.data !== 'object') continue;
    for (const [uid, entry] of Object.entries(src.data)) {
      if (!entry || typeof entry !== 'object') continue;
      const existing = merged.get(uid);
      const kills = Math.max(existing?.kills ?? 0, toNum(entry.kills));
      const winning = Math.max(existing?.winning ?? 0, toNum(entry.winning));
      merged.set(uid, {
        ...(existing || {}),
        ...entry,
        uid,
        kills,
        winning,
        inJoinedUsers: (existing?.inJoinedUsers ?? false) || src.key === 'joinedUsers',
        inJoinedPlayers: (existing?.inJoinedPlayers ?? false) || src.key === 'joinedPlayers',
      });
    }
  }

  return Array.from(merged.values()).sort((a, b) => toNum(a.slot) - toNum(b.slot));
}

export function countJoinedPlayers(match: MatchRecord): number {
  const mergedCount = mergeMatchPlayers(match).length;
  return mergedCount || toNum(match.currentPlayers);
}

export function generateMatchCode(): number {
  return Math.floor(100000 + Math.random() * 900000);
}
