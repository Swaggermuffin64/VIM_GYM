import { describe, expect, it } from 'vitest';

import { PRACTICE_CHEATSHEET } from './practiceCheatsheet';
import { PRACTICE_FOCUS_ROUTES } from '../../practice/practiceFocusRoutes';

/** Every key written on the cheatsheet, split out of rows like `gg / G`. */
function keysOnCheatsheet(): Set<string> {
  const keys = new Set<string>();
  for (const section of PRACTICE_CHEATSHEET) {
    for (const item of section.items) {
      for (const key of item.keys.split(/\s+/)) {
        if (key !== '/') keys.add(key);
      }
    }
  }
  return keys;
}

describe('practice cheatsheet', () => {
  // A focus page drills keys the game rewards; a player who opens the cheatsheet
  // mid-drill should find them there.
  it.each(PRACTICE_FOCUS_ROUTES.map((route) => [route.keysLabel]))(
    'lists every key of the %s focus',
    (keysLabel) => {
      const onSheet = keysOnCheatsheet();
      for (const key of keysLabel.split(' ')) {
        expect(onSheet, `missing ${key}`).toContain(key);
      }
    }
  );

  it('lists every way a yank-and-paste task can be done', () => {
    const onSheet = keysOnCheatsheet();
    for (const key of ['yw', 'yy', 'Y', 'y%', 'ya(', 'p', 'P']) {
      expect(onSheet, `missing ${key}`).toContain(key);
    }
  });
});
