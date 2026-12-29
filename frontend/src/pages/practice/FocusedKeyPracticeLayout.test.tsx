// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ session: null, loading: false }),
}));
// The real session pulls in CodeMirror; hydration only concerns the static part.
vi.mock('./FocusedKeyPracticeSession', () => ({
  default: () => <div>EDITOR</div>,
}));

import { renderRoute } from '../../entry-server';
import { FOCUSED_KEY_ROUTES } from '../../practice/focusedKeyRoutes';
import FocusedKeyPracticePage from '../focusedKeyPractice';

// A visitor hydrates the prerendered HTML in place (shouldHydrate.ts), so their first
// client render must produce exactly the markup the prerender wrote.
describe('focused key page hydration for a visitor', () => {
  it.each(FOCUSED_KEY_ROUTES)(
    '$path hydrates without a mismatch',
    async (route) => {
      const container = document.createElement('div');
      container.innerHTML = renderRoute(route.path);
      const recoverableError = vi.fn();
      await act(async () => {
        hydrateRoot(
          container,
          <MemoryRouter initialEntries={[route.path]}>
            <FocusedKeyPracticePage route={route} />
          </MemoryRouter>,
          { onRecoverableError: recoverableError }
        );
      });
      expect(recoverableError).not.toHaveBeenCalled();
      expect(container.textContent).toContain('EDITOR');
    }
  );
});
