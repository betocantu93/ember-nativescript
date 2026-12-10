// The CSS that gives NativeScript's views their layout and look in a browser. Sizes are device-independent pixels,
// which are CSS pixels. The look is iOS's defaults, since that's where the app was seen first; an app's own CSS
// (converted by the web Vite config) goes on top.

export const WEB_STYLES = /* css */ `
.ns-app {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  margin: 0 auto;
  max-width: 520px;
  font: 17px/1.3 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
  color: #000;
  background: #fff;
  -webkit-font-smoothing: antialiased;
  -webkit-tap-highlight-color: transparent;
  --ns-accent: #007aff;
  --ns-separator: rgba(60, 60, 67, 0.18);
  --ns-bar: rgba(249, 249, 249, 0.94);
  --ns-fill: rgba(118, 118, 128, 0.12);
  --ns-secondary: #8a8a8e;
}
.ns-app.ns-dark {
  color: #fff;
  background: #000;
  --ns-accent: #0a84ff;
  --ns-separator: rgba(84, 84, 88, 0.6);
  --ns-bar: rgba(29, 29, 31, 0.94);
  --ns-fill: rgba(118, 118, 128, 0.24);
}
@media (min-width: 560px) {
  .ns-app { inset: 24px auto; left: 50%; transform: translateX(-50%); width: 420px; border-radius: 28px;
    box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.08), 0 24px 60px rgba(0, 0, 0, 0.18); }
  body:has(> * > .ns-app), body:has(> .ns-app) { background: #e9e9ee; }
}
.ns-app *, .ns-app *::before, .ns-app *::after { box-sizing: border-box; }
.ns-app [hidden] { display: none !important; }

/* Frames and pages: the page on top shows, the ones under it wait, as in a UINavigationController. */
.ns-frame { position: relative; flex: 1 1 auto; min-height: 0; min-width: 0; overflow: hidden; }
.ns-page { position: absolute; inset: 0; display: flex; flex-direction: column; }
/* :where keeps these below an app's own Page { … } rules. */
:where(.ns-app) .ns-page { background-color: #fff; }
:where(.ns-app.ns-dark) .ns-page { background-color: #000; }
.ns-page:not(.ns-current) { visibility: hidden; }
.ns-page > :not(.ns-actionBar) { flex: 1 1 auto; min-height: 0; }
.ns-tabViewItem > .ns-frame, .ns-contentView > * { flex: 1 1 auto; }

/* ActionBar: a title between the back button and the action items. */
.ns-actionBar { flex: none; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; min-height: 44px;
  padding: env(safe-area-inset-top) 8px 0; background: var(--ns-bar); border-bottom: 0.5px solid var(--ns-separator);
  backdrop-filter: blur(20px); }
.ns-actionBar-title { font-weight: 600; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ns-actionBar-left { justify-self: start; display: flex; }
.ns-actionBar-right { justify-self: end; display: flex; gap: 4px; }
.ns-navigationButton, .ns-actionItem { font: inherit; color: var(--ns-accent); background: none; border: 0; padding: 8px;
  cursor: pointer; }
.ns-navigationButton::before { content: '‹'; font-size: 30px; line-height: 0; vertical-align: -3px; margin-right: 4px; }

/* Layouts. Children stretch across, as NativeScript's do, unless aligned. */
.ns-stackLayout { display: flex; }
.ns-stackLayout.ns-vertical { flex-direction: column; }
.ns-stackLayout.ns-vertical > * { align-self: var(--ns-ha, stretch); flex: none; }
.ns-stackLayout.ns-horizontal { flex-direction: row; }
.ns-stackLayout.ns-horizontal > * { align-self: var(--ns-va, stretch); flex: none; }
.ns-gridLayout { display: grid; grid-template-rows: minmax(0, 1fr); grid-template-columns: minmax(0, 1fr); }
.ns-gridLayout > * { grid-row: 1; grid-column: 1; justify-self: var(--ns-ha, stretch); align-self: var(--ns-va, stretch);
  min-width: 0; min-height: 0; }
.ns-flexboxLayout { display: flex; }
.ns-wrapLayout { display: flex; flex-wrap: wrap; align-content: flex-start; }
.ns-wrapLayout.ns-vertical { flex-direction: column; }
.ns-wrapLayout > * { width: var(--ns-item-width, auto); height: var(--ns-item-height, auto); }
.ns-absoluteLayout { position: relative; }
.ns-absoluteLayout > * { position: absolute; left: 0; top: 0; }
.ns-dockLayout { display: flex; }
.ns-rootLayout { display: grid; }
.ns-rootLayout > * { grid-area: 1 / 1; }
.ns-scrollView { display: flex; flex-direction: column; overflow-y: auto; overscroll-behavior: contain; }
.ns-scrollView > * { flex: none; }
.ns-scrollView.ns-horizontal { flex-direction: row; overflow-y: hidden; overflow-x: auto; }
.ns-contentView { display: flex; flex-direction: column; }

/* Text. A label is one line, cut with an ellipsis, unless textWrap, and centered vertically in its space. */
.ns-label { display: flex; align-items: center; min-width: 0; }
.ns-label-text { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ns-label.ns-wrap > .ns-label-text { white-space: normal; overflow-wrap: anywhere; }
.ns-label > .ns-formattedString { flex: 1 1 auto; min-width: 0; }
.ns-button { font: inherit; color: var(--ns-accent); background: none; border: 0; padding: 10px 12px; min-height: 44px;
  cursor: pointer; text-align: center; }
.ns-button:active { opacity: 0.6; }
.ns-button:disabled, .ns-disabled { opacity: 0.4; cursor: default; }
.ns-textField, .ns-searchBar, .ns-textView, .ns-listPicker, .ns-datePicker, .ns-timePicker { font: inherit; color: inherit;
  min-width: 0; border: 0; border-radius: 0; background: transparent; padding: 10px 0; outline: none; }
.ns-textField::placeholder, .ns-textView::placeholder, .ns-searchBar::placeholder { color: var(--ns-secondary); }
.ns-searchBar { background: var(--ns-fill); border-radius: 10px; padding: 8px 12px; margin: 8px; }
.ns-textView { resize: none; min-height: 80px; }
.ns-image { display: block; min-width: 0; min-height: 0; max-width: 100%; object-fit: contain; }

/* Switch: iOS's toggle. */
.ns-switch { position: relative; display: inline-block; width: 51px; height: 31px; flex: none; cursor: pointer; }
.ns-switch-input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
.ns-switch-track { position: absolute; inset: 0; border-radius: 16px; background: var(--ns-fill); transition: background 0.2s; }
.ns-switch-track::after { content: ''; position: absolute; top: 2px; left: 2px; width: 27px; height: 27px; border-radius: 50%;
  background: #fff; box-shadow: 0 3px 8px rgba(0, 0, 0, 0.15), 0 1px 1px rgba(0, 0, 0, 0.16); transition: transform 0.2s; }
.ns-switch-input:checked + .ns-switch-track { background: #34c759; }
.ns-switch-input:checked + .ns-switch-track::after { transform: translateX(20px); }
.ns-switch-input:focus-visible + .ns-switch-track { outline: 2px solid var(--ns-accent); outline-offset: 2px; }

.ns-slider { accent-color: var(--ns-accent); margin: 10px 0; }
.ns-progress { accent-color: var(--ns-accent); width: 100%; height: 4px; }
.ns-activityIndicator { display: none; width: 22px; height: 22px; border-radius: 50%; border: 2.5px solid var(--ns-fill);
  border-top-color: var(--ns-secondary); animation: ns-spin 0.8s linear infinite; align-self: center; }
.ns-activityIndicator.ns-busy { display: block; }
@keyframes ns-spin { to { transform: rotate(360deg); } }

.ns-segmentedBar { display: flex; padding: 2px; border-radius: 9px; background: var(--ns-fill); }
.ns-segmentedBarItem { flex: 1; font: inherit; font-size: 13px; font-weight: 500; color: inherit; background: none; border: 0;
  border-radius: 7px; padding: 6px 8px; cursor: pointer; }
.ns-segmentedBarItem[aria-selected='true'] { background: #fff; box-shadow: 0 3px 8px rgba(0, 0, 0, 0.12); }
.ns-dark .ns-segmentedBarItem[aria-selected='true'] { background: #636366; }

/* TabView: the items, and a tab bar under them. */
.ns-tabView { display: flex; flex-direction: column; min-height: 0; }
.ns-tabView-items { position: relative; flex: 1 1 auto; min-height: 0; display: flex; }
.ns-tabViewItem { flex: 1 1 auto; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.ns-tabView-bar { flex: none; display: flex; background: var(--ns-bar); border-top: 0.5px solid var(--ns-separator);
  padding-bottom: env(safe-area-inset-bottom); }
.ns-tabView-tab { flex: 1; font: inherit; font-size: 11px; font-weight: 500; color: var(--ns-secondary); background: none;
  border: 0; padding: 14px 4px; cursor: pointer; }
.ns-tabView-tab[aria-selected='true'] { color: var(--ns-accent); }

/* Lists: a column that scrolls, rows separated by a hairline. Only the rows on screen exist, each placed at its
   row's offset in an element as tall as all of them (web-list.ts). */
.ns-listView { display: block; position: relative; overflow-y: auto; overscroll-behavior: contain; }
.ns-listView-content { position: relative; width: 100%; }
.ns-listView-cell { position: absolute; top: 0; left: 0; right: 0; cursor: pointer;
  border-bottom: 0.5px solid var(--ns-separator); }
.ns-listView-cell:active { background: var(--ns-fill); }
.ns-webView { border: 0; width: 100%; height: 100%; }

/* Modals: a sheet from the bottom over a dimmed screen. */
.ns-modal-backdrop { position: absolute; inset: 0; z-index: 10; display: flex; align-items: flex-end;
  background: rgba(0, 0, 0, 0.35); }
.ns-modal { width: 100%; max-height: 92%; border-radius: 12px 12px 0 0; background: #fff; overflow: auto;
  padding-bottom: env(safe-area-inset-bottom); }
.ns-modal-fullscreen { position: absolute; inset: 0; background: #fff; overflow: auto; }
/* A modal's page isn't in a frame's stack: it shows while it's open. */
.ns-modal-backdrop > .ns-page { visibility: visible; }
.ns-dark .ns-modal, .ns-dark .ns-modal-fullscreen { background: #1c1c1e; }
`;

let installed = false;

/** Adds the styles to the document, once. */
export function installStyles(): void {
  if (installed) return;
  installed = true;
  const style = document.createElement('style');
  style.dataset.emberNativescript = '';
  style.textContent = WEB_STYLES;
  document.head.prepend(style);
}
