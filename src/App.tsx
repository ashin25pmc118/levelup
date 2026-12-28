import { useEffect, useState } from 'react';
import { Layout, PageRoute } from './components/Layout';
import { TodayPage } from './pages/TodayPage';
import { SettingsPage } from './pages/SettingsPage';
import { DAY_STORAGE_KEY, DayData, loadDayData } from './services/dayStorage';
import { getLocalDateKey } from './utils/dateUtils';

function parseHashRoute(): PageRoute {
  const raw = window.location.hash.replace(/^#/, '').split('?')[0].trim();
  const normalized = raw.startsWith('/') ? raw : `/${raw}`;
  if (normalized === '/settings') return '/settings';
  return '/today';
}

function formatTodayLabel(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
}

export function App() {
  const [route, setRoute] = useState<PageRoute>(() => parseHashRoute());
  const [now, setNow] = useState<Date>(() => new Date());
  const todayKey = getLocalDateKey(now);
  const [dayData, setDayData] = useState<DayData>(() => loadDayData(getLocalDateKey()));

  useEffect(() => {
    const onHashChange = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const refreshClock = () => setNow(new Date());
    const intervalId = window.setInterval(refreshClock, 30_000);
    const onFocusOrVisible = () => {
      if (document.visibilityState !== 'hidden') {
        refreshClock();
      }
    };
    const onStorageSync = (e: StorageEvent) => {
      if (e.key === DAY_STORAGE_KEY || e.key === null) {
        setDayData(loadDayData(getLocalDateKey()));
      }
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    window.addEventListener('storage', onStorageSync);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      window.removeEventListener('storage', onStorageSync);
    };
  }, []);

  const navigate = (next: PageRoute) => {
    const targetHash = `#${next}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <Layout currentRoute={route} todayLabel={formatTodayLabel(now)} onNavigate={navigate}>
      {route === '/today' ? (
        <TodayPage dayData={dayData} todayKey={todayKey} now={now} onUpdateData={setDayData} />
      ) : (
        <SettingsPage
          dayData={dayData}
          todayKey={todayKey}
          onUpdateData={setDayData}
        />
      )}
    </Layout>
  );
}

export default App;
