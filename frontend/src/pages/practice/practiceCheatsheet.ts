/** One row of the cheatsheet: keys as typed (alternatives split by " / "). */
export interface CheatsheetItem {
  keys: string;
  description: string;
}

/** A titled group of cheatsheet rows, e.g. Navigation. */
export interface CheatsheetSection {
  title: string;
  items: readonly CheatsheetItem[];
}

/**
 * The Vim keys the practice cheatsheet lists, shown in the gameplay sidebar (or a
 * left dock on wide screens) when the player turns it on. It covers every key the
 * tasks reward; practiceCheatsheet.test.ts checks each practice focus's keys are here.
 */
export const PRACTICE_CHEATSHEET: readonly CheatsheetSection[] = [
  {
    title: 'Navigation',
    items: [
      { keys: 'h / j / k / l', description: 'Move left, down, up, right' },
      { keys: 'w / b / e', description: 'Jump by word start/back/end' },
      { keys: '0 / $', description: 'Go to line start/end' },
      {
        keys: 'f / F / t / T',
        description:
          'Find a char on this line (t stops before it; F, T go left)',
      },
      { keys: 'gg / G', description: 'Go to top / bottom of file' },
      {
        keys: '+ / -',
        description: 'First non-blank of next / previous line',
      },
      { keys: '%', description: 'Jump to matching bracket' },
      { keys: 'M', description: 'Middle line of the screen' },
      { keys: '[{ / ]}', description: 'Enclosing block start / end' },
      { keys: '; / ,', description: 'Repeat last f/F forward / back' },
      {
        keys: '* / #',
        description: 'Next / previous match of word under cursor',
      },
      { keys: '<count><motion>', description: 'Repeat motion (ex: 3j, 2w)' },
    ],
  },
  {
    title: 'Deletion',
    items: [
      { keys: 'x', description: 'Delete character under cursor' },
      {
        keys: 'dw / d<count>e',
        description: 'Delete word / multiple word-ends',
      },
      { keys: 'D / d$', description: 'Delete to end of line' },
      { keys: 'd%', description: 'Delete matching pair block' },
      { keys: 'di( di{ di[', description: 'Delete inside (), {}, []' },
      { keys: 'da( da{ da[', description: 'Delete around (), {}, []' },
      { keys: 'v ... d', description: 'Visual select then delete range' },
    ],
  },
  {
    title: 'Yank / Paste',
    items: [
      { keys: 'yw', description: 'Yank a word' },
      { keys: 'yy / Y', description: 'Yank the whole line' },
      { keys: 'y%', description: 'Yank from a bracket to its match' },
      { keys: 'ya( ya{ ya[', description: 'Yank around (), {}, []' },
      { keys: 'p / P', description: 'Paste after / before the cursor' },
    ],
  },
];
