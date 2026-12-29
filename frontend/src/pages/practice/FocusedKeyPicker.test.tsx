// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FocusedKeyPicker } from './FocusedKeyPicker';
import { FOCUSED_KEY_ROUTES } from '../../practice/focusedKeyRoutes';

afterEach(cleanup);

describe('FocusedKeyPicker', () => {
  it('links to every focused key page', () => {
    render(
      <MemoryRouter>
        <FocusedKeyPicker />
      </MemoryRouter>
    );
    expect(screen.getByText('Drill one key')).toBeDefined();
    const hrefs = screen
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(FOCUSED_KEY_ROUTES.map((route) => route.path));
    for (const route of FOCUSED_KEY_ROUTES) {
      expect(screen.getByText(route.shortLabel)).toBeDefined();
    }
  });
});
