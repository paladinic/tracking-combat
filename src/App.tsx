import { useState } from 'react';
import type { Page } from './types';
import { Home } from './pages/Home';
import { Studio } from './pages/Studio';
import { Arena } from './pages/Arena';
import { Practice } from './pages/Practice';

export default function App() {
  const [page, setPage] = useState<Page>('home');

  return (
    <>
      {page === 'home' && <Home onNav={setPage} />}
      {page === 'studio' && <Studio onNav={setPage} />}
      {page === 'arena' && <Arena onNav={setPage} />}
      {page === 'practice' && <Practice onNav={setPage} />}
    </>
  );
}
