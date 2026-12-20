import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { get, ref } from 'firebase/database';
import { db, formatFirebaseError } from '../lib/firebase';
import { GameCategory, MatchRecord, NoticeRecord, SliderRecord } from '../types';
import { useToast } from './ToastContext';

interface DataCacheContextValue {
  categories: GameCategory[];
  categoriesLoaded: boolean;
  categoriesLoading: boolean;
  loadCategories: (force?: boolean) => Promise<GameCategory[]>;
  addCategoryLocal: (category: GameCategory) => void;
  removeCategoryLocal: (id: string, title: string) => void;

  matchesByCategory: Record<string, MatchRecord[]>;
  matchesLoaded: Record<string, boolean>;
  matchesLoading: Record<string, boolean>;
  loadMatchesForCategory: (categoryTitle: string, force?: boolean) => Promise<MatchRecord[]>;
  upsertMatchLocal: (categoryTitle: string, match: MatchRecord) => void;
  removeMatchLocal: (categoryTitle: string, matchId: string) => void;

  loadSingleMatch: (categoryTitle: string, matchId: string, force?: boolean) => Promise<MatchRecord | null>;
  updateSingleMatchLocal: (categoryTitle: string, match: MatchRecord) => void;

  notices: NoticeRecord[];
  noticesLoaded: boolean;
  noticesLoading: boolean;
  loadNotices: (force?: boolean) => Promise<NoticeRecord[]>;
  addNoticeLocal: (notice: NoticeRecord) => void;
  removeNoticeLocal: (id: string) => void;

  sliders: SliderRecord[];
  slidersLoaded: boolean;
  slidersLoading: boolean;
  loadSliders: (force?: boolean) => Promise<SliderRecord[]>;
  addSliderLocal: (slider: SliderRecord) => void;
  removeSliderLocal: (id: string) => void;

  clearCache: () => void;
}

const DataCacheContext = createContext<DataCacheContextValue | null>(null);

export function DataCacheProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();

  const [categories, setCategories] = useState<GameCategory[]>([]);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const categoriesCacheRef = useRef<GameCategory[] | null>(null);

  const [matchesByCategory, setMatchesByCategory] = useState<Record<string, MatchRecord[]>>({});
  const [matchesLoaded, setMatchesLoaded] = useState<Record<string, boolean>>({});
  const [matchesLoading, setMatchesLoading] = useState<Record<string, boolean>>({});
  const matchesCacheRef = useRef<Record<string, MatchRecord[]>>({});

  const matchDetailCacheRef = useRef<Record<string, MatchRecord>>({});

  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [noticesLoaded, setNoticesLoaded] = useState(false);
  const [noticesLoading, setNoticesLoading] = useState(false);
  const noticesCacheRef = useRef<NoticeRecord[] | null>(null);

  const [sliders, setSliders] = useState<SliderRecord[]>([]);
  const [slidersLoaded, setSlidersLoaded] = useState(false);
  const [slidersLoading, setSlidersLoading] = useState(false);
  const slidersCacheRef = useRef<SliderRecord[] | null>(null);

  const loadCategories = useCallback(
    async (force = false): Promise<GameCategory[]> => {
      if (!force && categoriesCacheRef.current !== null) {
        return categoriesCacheRef.current;
      }
      setCategoriesLoading(true);
      try {
        const snap = await get(ref(db, 'categories'));
        const list: GameCategory[] = [];
        if (snap.exists()) {
          const raw = snap.val() as Record<string, Record<string, unknown>>;
          for (const [id, val] of Object.entries(raw)) {
            if (!val || typeof val !== 'object') continue;
            list.push({
              id,
              title: String(val.title || ''),
              subTitle: val.subTitle ? String(val.subTitle) : undefined,
              imageUrl: val.imageUrl ? String(val.imageUrl) : undefined,
            });
          }
        }
        categoriesCacheRef.current = list;
        setCategories(list);
        setCategoriesLoaded(true);
        return list;
      } catch (err) {
        showToast(formatFirebaseError(err, 'Failed to load games'), 'error');
        return categoriesCacheRef.current || [];
      } finally {
        setCategoriesLoading(false);
      }
    },
    [showToast]
  );

  const addCategoryLocal = useCallback((category: GameCategory) => {
    const next = [...(categoriesCacheRef.current || []), category];
    categoriesCacheRef.current = next;
    setCategories(next);
    setCategoriesLoaded(true);
  }, []);

  const removeCategoryLocal = useCallback((id: string, title: string) => {
    const next = (categoriesCacheRef.current || []).filter((c) => c.id !== id);
    categoriesCacheRef.current = next;
    setCategories(next);
    if (title in matchesCacheRef.current) {
      delete matchesCacheRef.current[title];
      setMatchesByCategory((prev) => {
        const copy = { ...prev };
        delete copy[title];
        return copy;
      });
      setMatchesLoaded((prev) => {
        const copy = { ...prev };
        delete copy[title];
        return copy;
      });
    }
  }, []);

  const loadMatchesForCategory = useCallback(
    async (categoryTitle: string, force = false): Promise<MatchRecord[]> => {
      if (!categoryTitle) return [];
      if (!force && categoryTitle in matchesCacheRef.current) {
        return matchesCacheRef.current[categoryTitle];
      }
      setMatchesLoading((prev) => ({ ...prev, [categoryTitle]: true }));
      try {
        const snap = await get(ref(db, `matches/${categoryTitle}`));
        const list: MatchRecord[] = [];
        if (snap.exists()) {
          const raw = snap.val() as Record<string, Record<string, unknown>>;
          for (const [id, val] of Object.entries(raw)) {
            if (!val || typeof val !== 'object') continue;
            const match: MatchRecord = { ...(val as unknown as MatchRecord), id };
            list.push(match);
            matchDetailCacheRef.current[`${categoryTitle}/${id}`] = match;
          }
        }
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        matchesCacheRef.current[categoryTitle] = list;
        setMatchesByCategory((prev) => ({ ...prev, [categoryTitle]: list }));
        setMatchesLoaded((prev) => ({ ...prev, [categoryTitle]: true }));
        return list;
      } catch (err) {
        showToast(formatFirebaseError(err, 'Failed to load matches'), 'error');
        return matchesCacheRef.current[categoryTitle] || [];
      } finally {
        setMatchesLoading((prev) => ({ ...prev, [categoryTitle]: false }));
      }
    },
    [showToast]
  );

  const upsertMatchLocal = useCallback((categoryTitle: string, match: MatchRecord) => {
    const existingList = matchesCacheRef.current[categoryTitle] || [];
    const idx = existingList.findIndex((item) => item.id === match.id);
    const nextList =
      idx >= 0
        ? existingList.map((item) => (item.id === match.id ? { ...item, ...match } : item))
        : [match, ...existingList];
    matchesCacheRef.current[categoryTitle] = nextList;
    matchDetailCacheRef.current[`${categoryTitle}/${match.id}`] =
      idx >= 0 ? { ...existingList[idx], ...match } : match;
    setMatchesByCategory((prev) => ({ ...prev, [categoryTitle]: nextList }));
    setMatchesLoaded((prev) => ({ ...prev, [categoryTitle]: true }));
  }, []);

  const removeMatchLocal = useCallback((categoryTitle: string, matchId: string) => {
    const existingList = matchesCacheRef.current[categoryTitle] || [];
    const nextList = existingList.filter((item) => item.id !== matchId);
    matchesCacheRef.current[categoryTitle] = nextList;
    delete matchDetailCacheRef.current[`${categoryTitle}/${matchId}`];
    setMatchesByCategory((prev) => ({ ...prev, [categoryTitle]: nextList }));
  }, []);

  const loadSingleMatch = useCallback(
    async (categoryTitle: string, matchId: string, force = false): Promise<MatchRecord | null> => {
      const cacheKey = `${categoryTitle}/${matchId}`;
      if (!force && matchDetailCacheRef.current[cacheKey]) {
        return matchDetailCacheRef.current[cacheKey];
      }
      try {
        const snap = await get(ref(db, `matches/${categoryTitle}/${matchId}`));
        if (!snap.exists()) {
          return null;
        }
        const match: MatchRecord = { ...(snap.val() as MatchRecord), id: matchId };
        matchDetailCacheRef.current[cacheKey] = match;
        if (categoryTitle in matchesCacheRef.current) {
          const updatedList = matchesCacheRef.current[categoryTitle].map((m) =>
            m.id === matchId ? match : m
          );
          matchesCacheRef.current[categoryTitle] = updatedList;
          setMatchesByCategory((prev) => ({ ...prev, [categoryTitle]: updatedList }));
        }
        return match;
      } catch (err) {
        showToast(formatFirebaseError(err, 'Failed to load match details'), 'error');
        return matchDetailCacheRef.current[cacheKey] || null;
      }
    },
    [showToast]
  );

  const updateSingleMatchLocal = useCallback(
    (categoryTitle: string, match: MatchRecord) => {
      upsertMatchLocal(categoryTitle, match);
    },
    [upsertMatchLocal]
  );

  const loadNotices = useCallback(
    async (force = false): Promise<NoticeRecord[]> => {
      if (!force && noticesCacheRef.current !== null) {
        return noticesCacheRef.current;
      }
      setNoticesLoading(true);
      try {
        const snap = await get(ref(db, 'notices'));
        const list: NoticeRecord[] = [];
        if (snap.exists()) {
          const raw = snap.val() as Record<string, unknown>;
          for (const [id, val] of Object.entries(raw)) {
            if (typeof val === 'string') {
              list.push({ id, text: val, date: '' });
            } else if (val && typeof val === 'object') {
              const obj = val as Record<string, unknown>;
              list.push({
                id,
                text: String(obj.text || ''),
                date: String(obj.date || ''),
              });
            }
          }
        }
        list.sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
        noticesCacheRef.current = list;
        setNotices(list);
        setNoticesLoaded(true);
        return list;
      } catch (err) {
        showToast(formatFirebaseError(err, 'Failed to load notices'), 'error');
        return noticesCacheRef.current || [];
      } finally {
        setNoticesLoading(false);
      }
    },
    [showToast]
  );

  const addNoticeLocal = useCallback((notice: NoticeRecord) => {
    const next = [notice, ...(noticesCacheRef.current || [])];
    noticesCacheRef.current = next;
    setNotices(next);
    setNoticesLoaded(true);
  }, []);

  const removeNoticeLocal = useCallback((id: string) => {
    const next = (noticesCacheRef.current || []).filter((n) => n.id !== id);
    noticesCacheRef.current = next;
    setNotices(next);
  }, []);

  const loadSliders = useCallback(
    async (force = false): Promise<SliderRecord[]> => {
      if (!force && slidersCacheRef.current !== null) {
        return slidersCacheRef.current;
      }
      setSlidersLoading(true);
      try {
        const snap = await get(ref(db, 'sliderImages'));
        const list: SliderRecord[] = [];
        if (snap.exists()) {
          const raw = snap.val() as Record<string, Record<string, unknown>>;
          for (const [id, val] of Object.entries(raw)) {
            if (!val || typeof val !== 'object') continue;
            list.push({
              id,
              imageUrl: String(val.imageUrl || ''),
              link: val.link ? String(val.link) : undefined,
            });
          }
        }
        list.reverse();
        slidersCacheRef.current = list;
        setSliders(list);
        setSlidersLoaded(true);
        return list;
      } catch (err) {
        showToast(formatFirebaseError(err, 'Failed to load sliders'), 'error');
        return slidersCacheRef.current || [];
      } finally {
        setSlidersLoading(false);
      }
    },
    [showToast]
  );

  const addSliderLocal = useCallback((slider: SliderRecord) => {
    const next = [slider, ...(slidersCacheRef.current || [])];
    slidersCacheRef.current = next;
    setSliders(next);
    setSlidersLoaded(true);
  }, []);

  const removeSliderLocal = useCallback((id: string) => {
    const next = (slidersCacheRef.current || []).filter((s) => s.id !== id);
    slidersCacheRef.current = next;
    setSliders(next);
  }, []);

  const clearCache = useCallback(() => {
    categoriesCacheRef.current = null;
    matchesCacheRef.current = {};
    matchDetailCacheRef.current = {};
    noticesCacheRef.current = null;
    slidersCacheRef.current = null;
    setCategories([]);
    setCategoriesLoaded(false);
    setCategoriesLoading(false);
    setMatchesByCategory({});
    setMatchesLoaded({});
    setMatchesLoading({});
    setNotices([]);
    setNoticesLoaded(false);
    setNoticesLoading(false);
    setSliders([]);
    setSlidersLoaded(false);
    setSlidersLoading(false);
  }, []);

  return (
    <DataCacheContext.Provider
      value={{
        categories,
        categoriesLoaded,
        categoriesLoading,
        loadCategories,
        addCategoryLocal,
        removeCategoryLocal,
        matchesByCategory,
        matchesLoaded,
        matchesLoading,
        loadMatchesForCategory,
        upsertMatchLocal,
        removeMatchLocal,
        loadSingleMatch,
        updateSingleMatchLocal,
        notices,
        noticesLoaded,
        noticesLoading,
        loadNotices,
        addNoticeLocal,
        removeNoticeLocal,
        sliders,
        slidersLoaded,
        slidersLoading,
        loadSliders,
        addSliderLocal,
        removeSliderLocal,
        clearCache,
      }}
    >
      {children}
    </DataCacheContext.Provider>
  );
}

export function useDataCache() {
  const ctx = useContext(DataCacheContext);
  if (!ctx) {
    throw new Error('useDataCache must be used within DataCacheProvider');
  }
  return ctx;
}
