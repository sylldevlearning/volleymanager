/**
 * 1.3 step 1c — n°8 tactical toolbar (docs/plans/1.3.md §1.4):
 * one fixed row (no sideways scroll hiding tools on small phones), lucide icons
 * with a short translated label under each, rare match actions in the ⋮ menu.
 */
import fs from 'fs';
import path from 'path';
import { LANGUAGES } from '../src/i18n/languages';

const root = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
type Dict = { [key: string]: string | Dict };
const lookup = (dict: Dict, key: string) =>
  key.split('.').reduce<unknown>((node, part) => (node as Dict)?.[part], dict) as string | undefined;
/** Display width in Latin characters: Japanese and Chinese characters are about twice as wide */
const width = (text: string) => [...text].reduce((w, c) => w + ((c.codePointAt(0) ?? 0) >= 0x2e80 ? 2 : 1), 0);

const toolbar = read('src/components/tactical/ToolBar.tsx');
const board = read('src/components/tactical/TacticalBoard.tsx');

describe('toolbar', () => {
  it('is one fixed row, not a horizontal scroll', () => {
    expect(toolbar).not.toMatch(/ScrollView/);
  });

  it('uses lucide icons, no emoji', () => {
    expect(toolbar).toMatch(/from 'lucide-react-native'/);
    expect(toolbar).not.toMatch(/[\u{1F300}-\u{1FAFF}✀-➿↩⇝✋✏]/u);
  });

  it('every button has a translated label, none hard-coded', () => {
    for (const key of ['tactical.tools.short.move', 'tactical.tools.short.arrow', 'tactical.tools.short.pencil', 'match.undo']) {
      expect(toolbar).toContain(`'${key}'`);
    }
    expect(toolbar).not.toMatch(/accessibilityLabel="Undo"/);
    expect(toolbar).not.toMatch(/split\(' '\)/); // no more "first word of the long label"
    expect(toolbar).not.toMatch(/'#[0-9A-Fa-f]{3,8}'/);
  });

  it('match actions and "clear all" are no longer in the toolbar', () => {
    expect(toolbar).not.toMatch(/onSyncFromMatch|onApplyToMatch|onClearAll/);
  });
});

describe('⋮ menu of the board', () => {
  it('holds sync from match and apply to match, next to load / save / clear', () => {
    const menu = board.slice(board.indexOf('{showMenu && ('), board.indexOf('{/* Court container */}'));
    for (const key of ['tactical.loadPlay', 'tactical.savePlay', 'tactical.syncFromMatch', 'tactical.apply.button', 'tactical.tools.clearAll']) {
      expect(menu).toContain(`t('${key}')`);
    }
  });
});

describe('short tool labels fit under their icon in every language', () => {
  it.each(LANGUAGES.map((l) => l.code))('%s', (code) => {
    const dict = JSON.parse(read(`src/i18n/${code}.json`)) as Dict;
    for (const key of ['tactical.tools.short.move', 'tactical.tools.short.arrow', 'tactical.tools.short.pencil', 'match.undo']) {
      const text = lookup(dict, key);
      expect(typeof text).toBe('string');
      expect(width(text!)).toBeLessThanOrEqual(10);
    }
  });
});
