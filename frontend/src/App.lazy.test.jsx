import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// #573: heavy pages must stay out of the main bundle. A static import of any
// of them in App.jsx would pull its code back into the entry chunk.
const LAZY_PAGES = ['CreateCampaign', 'AdminDashboard', 'Developer', 'Dashboard', 'Profile'];
// Vitest runs from frontend/.
const app = readFileSync('src/App.jsx', 'utf8');

describe('route-level code splitting (#573)', () => {
  it.each(LAZY_PAGES)('%s is lazy-loaded, not statically imported', (page) => {
    expect(app).not.toMatch(new RegExp(`import\\s+${page}\\s+from`));
    expect(app).toMatch(
      new RegExp(`const ${page} = lazy\\(\\(\\) => import\\('./pages/${page}'\\)\\)`)
    );
  });

  it('wraps routes in Suspense with a loading fallback and an error boundary', () => {
    expect(app).toMatch(/<Suspense fallback=\{<PageLoading \/>\}>/);
    expect(app).toMatch(/<ErrorBoundary resetKey=\{location.pathname\}>/);
  });
});
