import {
  placeMenu,
  type MenuPlacementOptions
} from '@/src/components/ui/dropdown-menu-placement';

const BOUNDS = { width: 400, height: 800 };
const MENU = { width: 232, height: 150 };
const OPTIONS: MenuPlacementOptions = {
  align: 'end',
  sideOffset: 4,
  insets: { top: 40, bottom: 20, left: 12, right: 12 }
};

// A 48 px "..." button at the right edge, at height `y`.
const triggerAt = (y: number) => ({ x: 340, y, width: 48, height: 48 });

// Catches a menu that opens off screen, or that grows from a corner other than
// its trigger's once it has been moved to fit (docs/motion.md#transitions).
describe('placeMenu', () => {
  test('opens below its trigger, right-aligned, growing from the top-right corner', () => {
    expect(placeMenu(triggerAt(60), MENU, BOUNDS, OPTIONS)).toEqual({
      left: 156,
      top: 112,
      originX: MENU.width / 2,
      originY: -MENU.height / 2
    });
  });

  test('opens above a trigger near the bottom edge, growing from its bottom-right corner', () => {
    const placement = placeMenu(triggerAt(700), MENU, BOUNDS, OPTIONS);

    expect(placement.top).toBe(700 - 4 - MENU.height);
    expect(placement.originY).toBe(MENU.height / 2);
  });

  test('a menu that fits on neither side still grows from its trigger', () => {
    const tallMenu = { width: 232, height: 500 };
    const placement = placeMenu(triggerAt(380), tallMenu, BOUNDS, OPTIONS);

    expect(placement.top).toBe(BOUNDS.height - 20 - tallMenu.height);
    // The trigger's bottom edge (428) sits inside the moved menu.
    expect(placement.originY).toBe(428 - placement.top - tallMenu.height / 2);
  });

  test('keeps a start-aligned menu inside the right inset, growing from the trigger', () => {
    const placement = placeMenu(triggerAt(60), MENU, BOUNDS, {
      ...OPTIONS,
      align: 'start'
    });

    expect(placement.left).toBe(BOUNDS.width - 12 - MENU.width);
    expect(placement.originX).toBe(340 - placement.left - MENU.width / 2);
  });
});
