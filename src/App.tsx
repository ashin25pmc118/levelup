import React, { useEffect, useState } from 'react';
import { Layout, PageRoute } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { MyDayPage } from './pages/MyDayPage';
import { TryTaskPage } from './pages/TryTaskPage';
import { HelpPage } from './pages/HelpPage';
import { PrivacyPage } from './pages/PrivacyPage';

const VALID_ROUTES: PageRoute[] = ['/', '/day', '/try', '/help', '/privacy'];

function parseHashRoute(): PageRoute {
  const raw = window.location.hash.replace(/^#/, '').split('?')[0].trim();
  const normalized = raw.startsWith('/') ? raw : `/${raw}`;
  if (VALID_ROUTES.includes(normalized as PageRoute)) {
    return normalized as PageRoute;
  }
  return '/';
}

export function App() {
  const [route, setRoute] = useState<PageRoute>(() => parseHashRoute());

  useEffect(() => {
    const onHashChange = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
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
    <Layout currentRoute={route} onNavigate={navigate}>
      {route === '/' && <HomePage onNavigate={navigate} />}
      {route === '/day' && <MyDayPage />}
      {route === '/try' && <TryTaskPage />}
      {route === '/help' && <HelpPage onNavigate={navigate} />}
      {route === '/privacy' && <PrivacyPage onNavigate={navigate} />}
    </Layout>
  );
}

export default App;
