// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../api/featuredLab', () => ({
  fetchFeaturedLabFamilies: vi.fn(async () => [
    {
      family: 'MATCH_BRACKET',
      taskType: 'navigate',
      hintKeys: ['%'],
      hintText: '`%` jumps.',
    },
    {
      family: 'REPEAT_FIND',
      taskType: 'navigate',
      hintKeys: [';', ','],
      hintText: '`;` repeats.',
    },
    {
      family: 'YANK_LINE',
      taskType: 'yank_paste',
      hintKeys: ['Y'],
      hintText: '`Y` yanks.',
    },
  ]),
  fetchFeaturedLabTasks: vi.fn(),
}));

import FeaturedLabPage from './featuredLab';

afterEach(cleanup);

describe('FeaturedLabPage family picker', () => {
  it('links each family to its own lab session', async () => {
    render(
      <MemoryRouter initialEntries={['/featured-lab']}>
        <FeaturedLabPage />
      </MemoryRouter>
    );
    const matchBracket = await screen.findByRole('link', {
      name: /MATCH_BRACKET/,
    });
    expect(matchBracket.getAttribute('href')).toBe(
      '/featured-lab?family=MATCH_BRACKET'
    );
    expect(
      screen.getByRole('link', { name: /YANK_LINE/ }).textContent
    ).toContain('Yank + Paste');
  });

  it('flags families that regular play never serves', async () => {
    render(
      <MemoryRouter initialEntries={['/featured-lab']}>
        <FeaturedLabPage />
      </MemoryRouter>
    );
    const repeatFind = await screen.findByRole('link', { name: /REPEAT_FIND/ });
    expect(repeatFind.textContent).toContain('Lab only');
    expect(
      screen.getByRole('link', { name: /MATCH_BRACKET/ }).textContent
    ).not.toContain('Lab only');
  });
});
