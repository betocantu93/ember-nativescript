// `__WEB__` in the code the dev server sends to a phone.
//
// A build replaces `__WEB__` through Vite's `define`. The dev server under `ns run` doesn't: in development Vite
// leaves `define` to its browser client, which sets the values as globals, and a phone doesn't load that client. So a
// module that reads `__WEB__` reached the phone with the bare name and threw a ReferenceError as it loaded. This
// plugin writes the value into each module the dev server serves.

import type { Plugin } from 'vite';

const FLAG = '__WEB__';
// The name, but not a property (`globalThis.__WEB__`), part of a longer name, or inside a string.
const PATTERN = /(?<![\w$.'"`])__WEB__(?![\w$])/g;
const NOT_CODE = /\.(css|scss|less|html|json|svg|png|jpe?g|gif|webp)(\?|$)/;

/** Replaces `__WEB__` with `value` in the modules the dev server serves. Builds keep using `define`. */
export function webFlag(value: boolean): Plugin {
  // As long as the name, so the source map still lines up: `false  `, `true   `.
  const literal = String(value).padEnd(FLAG.length);
  return {
    name: 'ember-nativescript:web-flag',
    apply: 'serve',
    // After TypeScript and .gts are compiled, so a `declare const __WEB__: boolean` is gone by then.
    enforce: 'post',
    transform(code, id) {
      if (!code.includes(FLAG) || NOT_CODE.test(id)) return;
      PATTERN.lastIndex = 0;
      if (!PATTERN.test(code)) return;
      return { code: code.replace(PATTERN, literal), map: null };
    },
  };
}
