import { describe, expect, it } from 'vitest';
import { renderRoute } from '../entry-server';
import { FOCUSED_KEY_ROUTES } from '../practice/focusedKeyRoutes';

/** Visible text of server-rendered markup, with tags and entities flattened. */
function visibleText(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

// The explainer is what makes these pages worth indexing, so it must be in the
// static HTML a crawler's first request gets, not only after JavaScript runs.
describe('prerendered focused key pages', () => {
  it.each(FOCUSED_KEY_ROUTES)('$path contains its explainer', (route) => {
    const text = visibleText(renderRoute(route.path));
    for (const sentence of route.explainer) {
      expect(text).toContain(sentence.replace(/`/g, ''));
    }
  });
});
