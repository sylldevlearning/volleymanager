/**
 * Orientation from the space the window actually has (docs/plans/1.3.md §0,
 * 30/11/2026): rotation is free on every device, and a screen picks its layout
 * from width and height, never from the device type. A phone turned sideways
 * (640 × 360 dp) and a tablet in landscape both get the landscape layout; a
 * split-screen window narrower than it is tall stays portrait.
 */
import { useWindowDimensions, type ModalProps } from 'react-native';

export type Orientation = 'portrait' | 'landscape';

export interface WindowSize {
  width: number;
  height: number;
}

export function orientationOf({ width, height }: WindowSize): Orientation {
  return width > height ? 'landscape' : 'portrait';
}

export function isLandscape(window: WindowSize): boolean {
  return orientationOf(window) === 'landscape';
}

/** Re-renders on rotation, split-screen and foldable changes */
export function useOrientation(): WindowSize & { orientation: Orientation; landscape: boolean } {
  const { width, height } = useWindowDimensions();
  const orientation = orientationOf({ width, height });
  return { width, height, orientation, landscape: orientation === 'landscape' };
}

/**
 * iOS: a React Native Modal only allows portrait unless told otherwise, so an
 * open sheet would swing the screen back to portrait. Every Modal passes this.
 * (Android ignores the prop and follows the activity.)
 */
export const MODAL_ORIENTATIONS: NonNullable<ModalProps['supportedOrientations']> = [
  'portrait',
  'portrait-upside-down',
  'landscape',
  'landscape-left',
  'landscape-right',
];
