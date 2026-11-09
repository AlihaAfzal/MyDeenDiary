import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { SURAHS } from '@/lib/quran';

export type Settings = {
  /** Black page with grey text instead of the white page. */
  night: boolean;
  overlay: { enabled: boolean; opacity: number };
  brightness: { enabled: boolean; value: number };
  textScale: number;
  /** Always show the icon toolbar under the page in the reader. */
  quickToolbar: boolean;
  /** Play a paper swish when the page turns. */
  pageSound: boolean;
  /** Turn pages with a curling flip instead of a flat slide. */
  pageCurl: boolean;
  /** Show the cover page for a moment each time the app opens. */
  coverOnLaunch: boolean;
};

export type Bookmark = { id: string; title: string; page: number; createdAt: number };

/** Which tracker a reading session moves: the daily routine (khatm) or extra reading. */
export type ReadMode = 'daily' | 'extra';

/** Reads a `mode` route param; anything but "daily" is extra reading, so the routine is never moved by accident. */
export const toReadMode = (value?: string): ReadMode => (value === 'daily' ? 'daily' : 'extra');

export type DailyTracker ={ page: number; khatms: number; startedAt: number };

type State = {
  daily: DailyTracker;
  extra: { page: number };
  bookmarks: Bookmark[];
  settings: Settings;
};

/** The v1 shape, which kept a single last page shared by all reading. */
type StateV1 = { lastPage?: number; bookmarks?: Bookmark[]; settings?: Partial<Settings> };

export const DEFAULT_SETTINGS: Settings = {
  night: false,
  overlay: { enabled: false, opacity: 0.15 },
  brightness: { enabled: false, value: 0.6 },
  textScale: 1,
  quickToolbar: true,
  pageSound: false,
  pageCurl: true,
  coverOnLaunch: true,
};

const DEFAULT_BOOKMARK_SURAHS = [18, 36, 55, 56, 67, 73];

function defaultBookmarks(): Bookmark[] {
  return DEFAULT_BOOKMARK_SURAHS.map((n) => {
    const s = SURAHS[n - 1];
    return { id: `default-${n}`, title: `Surah ${s.name}`, page: s.page, createdAt: 0 };
  });
}

const STORAGE_KEY = 'hq:state:v2';
const STORAGE_KEY_V1 = 'hq:state:v1';

function initialState(): State {
  return {
    daily: { page: 1, khatms: 0, startedAt: Date.now() },
    extra: { page: 1 },
    bookmarks: defaultBookmarks(),
    settings: DEFAULT_SETTINGS,
  };
}

function fromSaved(saved: Partial<State>): State {
  const base = initialState();
  return {
    daily: { ...base.daily, ...saved.daily },
    extra: { ...base.extra, ...saved.extra },
    bookmarks: saved.bookmarks ?? base.bookmarks,
    settings: { ...DEFAULT_SETTINGS, ...saved.settings },
  };
}

/** v1 had one shared place; it becomes the starting point of both trackers. */
function fromV1(old: StateV1): State {
  const base = initialState();
  const page = old.lastPage ?? 1;
  return {
    daily: { ...base.daily, page },
    extra: { page },
    bookmarks: old.bookmarks ?? base.bookmarks,
    settings: { ...DEFAULT_SETTINGS, ...old.settings },
  };
}

async function loadState(): Promise<State> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (raw) return fromSaved(JSON.parse(raw) as Partial<State>);
  const rawV1 = await AsyncStorage.getItem(STORAGE_KEY_V1);
  if (rawV1) return fromV1(JSON.parse(rawV1) as StateV1);
  return initialState();
}

function save(state: State) {
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
}

type Store = State & {
  ready: boolean;
  setTrackerPage: (mode: ReadMode, page: number) => void;
  setDailyPage: (page: number) => void;
  /** Finishes the current khatm: daily goes back to page 1 and the count goes up. */
  completeKhatm: () => void;
  addBookmark: (title: string, page: number) => void;
  removeBookmark: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  resetSettings: () => void;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(initialState);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    loadState()
      .then(setState)
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  // Saving is debounced: one swipe changes the place several times, and every save serialises everything.
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
    if (!loaded.current) return;
    const timer = setTimeout(() => save(state), 600);
    return () => clearTimeout(timer);
  }, [state]);

  // Save straight away when the app goes to the background, so the last place is never lost.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (status) => {
      if (status !== 'active' && loaded.current) save(latest.current);
    });
    return () => sub.remove();
  }, []);

  const store: Store = {
    ...state,
    ready,
    setTrackerPage: (mode, page) =>
      setState((s) => (s[mode].page === page ? s : { ...s, [mode]: { ...s[mode], page } })),
    setDailyPage: (page) => setState((s) => ({ ...s, daily: { ...s.daily, page } })),
    completeKhatm: () =>
      setState((s) => ({ ...s, daily: { page: 1, khatms: s.daily.khatms + 1, startedAt: Date.now() } })),
    addBookmark: (title, page) =>
      setState((s) => ({
        ...s,
        bookmarks: [
          { id: `${Date.now()}`, title: title.trim() || `Page ${page}`, page, createdAt: Date.now() },
          ...s.bookmarks,
        ],
      })),
    removeBookmark: (id) => setState((s) => ({ ...s, bookmarks: s.bookmarks.filter((b) => b.id !== id) })),
    updateSettings: (patch) => setState((s) => ({ ...s, settings: { ...s.settings, ...patch } })),
    resetSettings: () => setState((s) => ({ ...s, settings: DEFAULT_SETTINGS })),
  };

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}
