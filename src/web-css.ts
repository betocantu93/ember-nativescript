// NativeScript's CSS as a browser reads it. NativeScript writes sizes without units (`font-size: 17`, `padding: 12 16`),
// selects views by their name (`Label`, `textField`), and aligns a view in its parent with `horizontal-align` and
// `vertical-align`. The web adapter's elements carry `ns-<tag>` classes and read the alignment from CSS variables, so:
//
//   .new textField { font-size: 17; horizontal-align: center }
//   →
//   .new .ns-textField { font-size: 17px; --ns-ha: center }

const TAGS = [
  'absoluteLayout',
  'actionBar',
  'actionItem',
  'activityIndicator',
  'button',
  'contentView',
  'datePicker',
  'dockLayout',
  'flexboxLayout',
  'formattedString',
  'frame',
  'gridLayout',
  'htmlView',
  'image',
  'label',
  'listPicker',
  'listView',
  'navigationButton',
  'page',
  'placeholder',
  'progress',
  'rootLayout',
  'scrollView',
  'searchBar',
  'segmentedBar',
  'segmentedBarItem',
  'slider',
  'span',
  'stackLayout',
  'switch',
  'tabView',
  'tabViewItem',
  'textField',
  'textView',
  'timePicker',
  'webView',
  'wrapLayout',
];
// Case doesn't matter in NativeScript's type selectors: Label and label are the same.
const BY_LOWER = new Map(TAGS.map((tag) => [tag.toLowerCase(), tag]));

// Properties whose plain numbers are lengths in device-independent pixels.
const LENGTHS = new Set([
  'width',
  'height',
  'min-width',
  'min-height',
  'max-width',
  'max-height',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'padding',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'font-size',
  'line-height',
  'border-radius',
  'border-width',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-left-radius',
  'border-bottom-right-radius',
  'left',
  'top',
  'right',
  'bottom',
  'gap',
]);

const ALIGN: Record<string, string> = {
  left: 'start',
  top: 'start',
  center: 'center',
  middle: 'center',
  right: 'end',
  bottom: 'end',
  stretch: 'stretch',
};

/** A selector with NativeScript's view names as the web adapter's classes. */
export function convertSelector(selector: string): string {
  // A name at the start of a compound selector: after the start, a space, a combinator, a comma or a parenthesis.
  return selector.replace(
    /(^|[\s>+~,(])([A-Za-z][A-Za-z0-9]*)(?=$|[\s>+~,).:#[])/g,
    (whole, before: string, name: string) => {
      const tag = BY_LOWER.get(name.toLowerCase());
      return tag ? `${before}.ns-${tag}` : whole;
    },
  );
}

/** One declaration (`font-size: 17`) as the web's. */
export function convertDeclaration(property: string, value: string): string {
  const name = property.trim().toLowerCase();
  const raw = value.trim();
  const important = /!important$/.test(raw) ? ' !important' : '';
  const plain = raw.replace(/\s*!important$/, '');
  if (name === 'horizontal-align') return `--ns-ha: ${ALIGN[plain] ?? plain}${important}`;
  if (name === 'vertical-align') return `--ns-va: ${ALIGN[plain] ?? plain}${important}`;
  if (name === 'letter-spacing' && /^-?\d*\.?\d+$/.test(plain)) return `letter-spacing: ${plain}em${important}`;
  if (LENGTHS.has(name)) {
    const withUnits = plain.replace(/(^|\s)(-?\d*\.?\d+)(?=\s|$)/g, (_, space: string, number: string) =>
      number === '0' ? `${space}0` : `${space}${number}px`,
    );
    return `${name}: ${withUnits}${important}`;
  }
  return `${name}: ${plain}${important}`;
}

/** A NativeScript stylesheet as the web's. Comments go; @-rules other than @media are kept as they are. */
export function convertNativeScriptCss(css: string): string {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return source.replace(/([^{}]+)\{([^{}]*)\}/g, (_whole, selector: string, body: string) => {
    const trimmed = selector.trim();
    if (trimmed.startsWith('@')) return `${trimmed} {${body}}`;
    const declarations = body
      .split(';')
      .map((each) => each.trim())
      .filter(Boolean)
      .map((each) => {
        const colon = each.indexOf(':');
        return colon === -1 ? each : convertDeclaration(each.slice(0, colon), each.slice(colon + 1));
      });
    return `${convertSelector(trimmed)} { ${declarations.join('; ')}; }\n`;
  });
}
