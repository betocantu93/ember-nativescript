// Hold to finish, as running apps do so a run isn't ended by a stray tap: holding fills the button, letting go early
// drains it.
import Component from '@glimmer/component';
import { on } from '@ember/modifier';
import type { AnimationPromise, TouchGestureEventData, View } from '@nativescript/core';
import { nativeView } from 'ember-nativescript';

import { haptic } from '../native/device.ts';

const HOLD = 900;

interface Signature {
  Args: { label: string; onHold: () => void };
  Element: Element;
}

export default class HoldButton extends Component<Signature> {
  fill?: View;
  filling?: AnimationPromise;

  keepFill = (view: View): void => {
    this.fill = view;
    view.originX = 0;
    view.scaleX = 0.001;
  };

  touch = (event: TouchGestureEventData): void => {
    const fill = this.fill;
    if (!fill) return;
    if (event.action === 'down') {
      haptic('tick');
      this.filling = fill.animate({ scale: { x: 1, y: 1 }, duration: HOLD, curve: 'linear' });
      this.filling.then(() => this.args.onHold()).catch(() => undefined);
    } else if (event.action === 'up' || event.action === 'cancel') {
      const filling = this.filling;
      this.filling = undefined;
      if (filling && fill.scaleX < 0.999) {
        filling.cancel();
        fill.animate({ scale: { x: 0.001, y: 1 }, duration: 180, curve: 'easeOut' }).catch(() => undefined);
      }
    }
  };

  <template>
    <gridLayout class='hold' {{on 'touch' this.touch}} ...attributes>
      <stackLayout class='hold-fill' {{nativeView this.keepFill}} />
      <label class='hold-label'>{{@label}}</label>
    </gridLayout>
  </template>
}
