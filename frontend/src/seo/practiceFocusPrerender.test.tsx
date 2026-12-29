import { describe, expect, it } from 'vitest';
import { renderRoute } from '../entry-server';
import { PRACTICE_FOCUS_ROUTES } from '../practice/practiceFocusRoutes';

/** Visible text of server-rendered markup, with tags and entities flattened. */
function visibleText(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
}

// The explainer is what makes these pages worth indexing, so it must be in the
// static HTML a crawler's first request gets, not only after JavaScript runs.
describe('prerendered focused key pages', () => {
  it.each(PRACTICE_FOCUS_ROUTES)('$path contains its explainer', (route) => {
    const text = visibleText(renderRoute(route.path));
    for (const sentence of route.explainer) {
      expect(text).toContain(sentence.replace(/`/g, ''));
    }
  });
});
