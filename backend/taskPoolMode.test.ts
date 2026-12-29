import { describe, expect, it } from 'vitest';
import { resolveTaskPoolMode } from './taskPoolMode.js';

describe('resolveTaskPoolMode', () => {
  it('defaults to pregenerated in production', () => {
    expect(resolveTaskPoolMode({ NODE_ENV: 'production' })).toBe(
      'pregenerated'
    );
  });

  it('defaults to on-demand in development and tests', () => {
    expect(resolveTaskPoolMode({ NODE_ENV: 'development' })).toBe('on-demand');
    expect(resolveTaskPoolMode({ NODE_ENV: 'test' })).toBe('on-demand');
    expect(resolveTaskPoolMode({})).toBe('on-demand');
  });

  it('lets TASK_POOL_MODE choose pregenerated outside production', () => {
    expect(
      resolveTaskPoolMode({
        NODE_ENV: 'development',
        TASK_POOL_MODE: 'pregenerated',
      })
    ).toBe('pregenerated');
  });

  it('never uses on-demand in production', () => {
    expect(
      resolveTaskPoolMode({
        NODE_ENV: 'production',
        TASK_POOL_MODE: 'on-demand',
      })
    ).toBe('pregenerated');
  });
});
