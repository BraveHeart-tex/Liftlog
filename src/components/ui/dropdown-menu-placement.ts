export type MenuAlign = 'start' | 'end';

interface MenuRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type MenuSize = Pick<MenuRect, 'width' | 'height'>;

export interface MenuInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface MenuPlacementOptions {
  align: MenuAlign;
  sideOffset: number;
  insets: MenuInsets;
}

export interface MenuPlacement {
  left: number;
  top: number;
  /** The point the menu grows from, relative to its own center. */
  originX: number;
  originY: number;
}

function clamp(value: number, min: number, max: number) {
  'worklet';

  return Math.min(Math.max(value, min), Math.max(min, max));
}

/**
 * Places a menu of `menu` size next to `trigger` inside `bounds`, all in the
 * same coordinate space. The menu opens below its trigger unless only the space
 * above fits it, then is clamped into the insets. It grows from the trigger's
 * aligned corner, clamped onto the menu's edge, so a menu pushed back onto the
 * screen still grows out of its trigger.
 */
export function placeMenu(
  trigger: MenuRect,
  menu: MenuSize,
  bounds: MenuSize,
  { align, sideOffset, insets }: MenuPlacementOptions
): MenuPlacement {
  'worklet';

  const below = trigger.y + trigger.height + sideOffset;
  const above = trigger.y - sideOffset - menu.height;
  const fitsBelow = below + menu.height <= bounds.height - insets.bottom;
  const opensDown = fitsBelow || above < insets.top;
  const top = clamp(
    opensDown ? below : above,
    insets.top,
    bounds.height - insets.bottom - menu.height
  );

  const anchorX = align === 'start' ? trigger.x : trigger.x + trigger.width;
  const left = clamp(
    align === 'start' ? anchorX : anchorX - menu.width,
    insets.left,
    bounds.width - insets.right - menu.width
  );

  const anchorY = opensDown ? trigger.y + trigger.height : trigger.y;

  return {
    left,
    top,
    originX: clamp(anchorX - left, 0, menu.width) - menu.width / 2,
    originY: clamp(anchorY - top, 0, menu.height) - menu.height / 2
  };
}
