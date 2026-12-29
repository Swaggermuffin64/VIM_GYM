import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fetchFeaturedLabFamilies, fetchFeaturedLabTasks } from './featuredLab';

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('fetchFeaturedLabFamilies', () => {
  it('returns the families from the dev route', async () => {
    const families = [
      {
        family: 'MATCH_BRACKET',
        taskType: 'navigate',
        hintKeys: ['%'],
        hintText: '`%`',
      },
    ];
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ families }) });
    await expect(fetchFeaturedLabFamilies()).resolves.toEqual(families);
    expect(fetchMock.mock.calls[0][0]).toMatch(
      /\/api\/dev\/featured-lab\/families$/
    );
  });

  it('throws on a server error', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 });
    await expect(fetchFeaturedLabFamilies()).rejects.toThrow('404');
  });
});

describe('fetchFeaturedLabTasks', () => {
  it('asks for the family and returns its tasks', async () => {
    const tasks = [{ id: 't1', type: 'navigate' }];
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ tasks }) });
    await expect(fetchFeaturedLabTasks('DELETE_TO_EOL')).resolves.toEqual(
      tasks
    );
    expect(fetchMock.mock.calls[0][0]).toMatch(
      /\/api\/dev\/featured-lab\/tasks\?family=DELETE_TO_EOL$/
    );
  });

  it('throws when no tasks could be generated, so the page shows an error', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ tasks: [] }),
    });
    await expect(fetchFeaturedLabTasks('REPEAT_FIND')).rejects.toThrow(
      'No REPEAT_FIND tasks'
    );
  });
});
