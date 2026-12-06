// Haptics and keeping the screen on, from each platform's API.
import { Application, isIOS } from '@nativescript/core';

/* eslint-disable @typescript-eslint/no-explicit-any -- the platforms' classes, untyped here */
declare const UIImpactFeedbackGenerator: any;
declare const UIImpactFeedbackStyle: any;
declare const UINotificationFeedbackGenerator: any;
declare const UINotificationFeedbackType: any;
declare const UIApplication: any;
declare const android: any;

export type Haptic = 'tick' | 'heavy' | 'success';

export function haptic(kind: Haptic): void {
  try {
    if (isIOS) {
      if (kind === 'success') {
        UINotificationFeedbackGenerator.new().notificationOccurred(UINotificationFeedbackType.Success);
      } else {
        const style = kind === 'heavy' ? UIImpactFeedbackStyle.Heavy : UIImpactFeedbackStyle.Light;
        UIImpactFeedbackGenerator.alloc().initWithStyle(style).impactOccurred();
      }
      return;
    }
    const constants = android.view.HapticFeedbackConstants;
    const view = Application.android.foregroundActivity?.getWindow().getDecorView();
    view?.performHapticFeedback(
      kind === 'success' ? constants.CONFIRM : kind === 'heavy' ? constants.LONG_PRESS : constants.CLOCK_TICK,
    );
  } catch {
    // A phone without a haptic engine.
  }
}

/** Keeps the screen from sleeping while a run is on. */
export function keepAwake(on: boolean): void {
  if (isIOS) {
    UIApplication.sharedApplication.idleTimerDisabled = on;
    return;
  }
  const window = Application.android.foregroundActivity?.getWindow();
  const flag = android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON;
  if (on) window?.addFlags(flag);
  else window?.clearFlags(flag);
}
