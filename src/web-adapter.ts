// The adapter that shows an app's screens in a browser: each NativeScript view is an HTML element with the class
// `ns-<tag>` (a stackLayout is a flex column, a gridLayout a CSS grid, a textField an <input>), its properties set as
// the element's attributes and styles, and NativeScript's events (tap, textChange, checkedChange…) raised from DOM
// events with the data NativeScript gives them.
//
// The layout follows NativeScript's rules where CSS has a match: sizes in device-independent pixels are CSS pixels,
// GridLayout's `*` is `fr`, children of a layout stretch unless aligned. web-styles.ts holds the CSS that does it.
// What has no match yet (DockLayout, pan and pinch, a recycling list) is approximated or left out; see the spike notes.

import type { ListBinding, Listener, ListOptions, NativeAdapter } from './adapter.ts';
import type { FrameHost } from './navigator.ts';
import { WebFrameHost } from './web-host.ts';

type View = HTMLElement;

interface State {
  tag: string;
  listeners: Map<string, Set<Listener>>;
  /** DOM events already wired to raise a NativeScript event, by NativeScript event name. */
  wired: Set<string>;
  /** Properties as last set, for the ones read back (items, selectedIndex, the grid cell). */
  props: Map<string, unknown>;
  /** Parts of composite views: an ActionBar's title and its sides, a TabView's bar, a switch's input. */
  parts: Record<string, HTMLElement>;
}

const STATES = new WeakMap<View, State>();

const state = (view: View): State => {
  const found = STATES.get(view);
  if (!found) throw new Error('[ember-nativescript] Not a view made by the web adapter.');
  return found;
};

/** Raises a NativeScript event on a view, with NativeScript's data shape: `{ eventName, object, …data }`. */
export function emit(view: View, eventName: string, data: Record<string, unknown> = {}): void {
  const listeners = STATES.get(view)?.listeners.get(eventName);
  if (!listeners) return;
  for (const listener of [...listeners]) listener({ eventName, object: view, ...data });
}

/** Raises `loaded` on a view and everything in it, once it is in the document. */
export function emitLoaded(view: View): void {
  if (!view.isConnected) return;
  const all = [view, ...view.querySelectorAll<HTMLElement>('*')];
  for (const each of all) emit(each, 'loaded');
}

// Tag → the element that stands for it.
const ELEMENTS: Record<string, string> = {
  absoluteLayout: 'div',
  actionBar: 'header',
  actionItem: 'button',
  activityIndicator: 'div',
  button: 'button',
  contentView: 'div',
  datePicker: 'input',
  dockLayout: 'div',
  flexboxLayout: 'div',
  formattedString: 'span',
  frame: 'div',
  gridLayout: 'div',
  htmlView: 'div',
  image: 'img',
  label: 'div',
  listPicker: 'select',
  listView: 'div',
  navigationButton: 'button',
  page: 'div',
  placeholder: 'div',
  progress: 'progress',
  rootLayout: 'div',
  scrollView: 'div',
  searchBar: 'input',
  segmentedBar: 'div',
  segmentedBarItem: 'button',
  slider: 'input',
  span: 'span',
  stackLayout: 'div',
  switch: 'label',
  tabView: 'div',
  tabViewItem: 'div',
  textField: 'input',
  textView: 'textarea',
  timePicker: 'input',
  webView: 'iframe',
  wrapLayout: 'div',
};

const TEXT_TAGS = new Set(['label', 'button', 'textField', 'textView', 'span', 'searchBar']);
// Views that hold one child, replaced when another comes: NativeScript's ContentView, Page and ScrollView.
const SINGLE_CHILD = new Set(['page', 'scrollView', 'contentView']);
const LAYOUTS = new Set([
  'stackLayout',
  'gridLayout',
  'flexboxLayout',
  'wrapLayout',
  'absoluteLayout',
  'dockLayout',
  'rootLayout',
]);
// Not properties of a NativeScript view (what a layout or a stylesheet sets), and `element`, which renderComponent
// probes to tell a cursor from an element: these stay strings, as in the fake adapter.
const NOT_PROPERTIES = new Set(['class', 'style', 'element']);

const isTrue = (value: unknown): boolean => value === true || value === 'true';

/** A NativeScript length (device-independent pixels, a percentage, `auto`) as CSS. */
export function cssLength(value: unknown): string {
  if (typeof value === 'number') return `${value}px`;
  const text = String(value).trim();
  return /^-?\d*\.?\d+$/.test(text) ? `${text}px` : text;
}

const cssLengths = (value: unknown): string => String(value).trim().split(/\s+/).map(cssLength).join(' ');

/** GridLayout's `rows`/`columns` (`'*, auto, 2*, 100'`) as a CSS grid template. */
export function gridTemplate(value: unknown): string {
  return String(value)
    .split(/[,\s]+/)
    .filter(Boolean)
    .map((part) => {
      const star = /^(\d*\.?\d*)\*$/.exec(part);
      if (star) return `minmax(0, ${star[1] || 1}fr)`;
      return part === 'auto' ? 'auto' : cssLength(part);
    })
    .join(' ');
}

const ALIGN: Record<string, string> = {
  left: 'start',
  top: 'start',
  center: 'center',
  middle: 'center',
  right: 'end',
  bottom: 'end',
  stretch: 'stretch',
};

// NativeScript style properties that are CSS properties under another name, or need units.
const STYLE: Record<string, (style: CSSStyleDeclaration, value: unknown) => void> = {
  width: (s, v) => (s.width = cssLength(v)),
  height: (s, v) => (s.height = cssLength(v)),
  minWidth: (s, v) => (s.minWidth = cssLength(v)),
  minHeight: (s, v) => (s.minHeight = cssLength(v)),
  margin: (s, v) => (s.margin = cssLengths(v)),
  marginTop: (s, v) => (s.marginTop = cssLength(v)),
  marginRight: (s, v) => (s.marginRight = cssLength(v)),
  marginBottom: (s, v) => (s.marginBottom = cssLength(v)),
  marginLeft: (s, v) => (s.marginLeft = cssLength(v)),
  padding: (s, v) => (s.padding = cssLengths(v)),
  paddingTop: (s, v) => (s.paddingTop = cssLength(v)),
  paddingRight: (s, v) => (s.paddingRight = cssLength(v)),
  paddingBottom: (s, v) => (s.paddingBottom = cssLength(v)),
  paddingLeft: (s, v) => (s.paddingLeft = cssLength(v)),
  fontSize: (s, v) => (s.fontSize = cssLength(v)),
  lineHeight: (s, v) => (s.lineHeight = cssLength(v)),
  letterSpacing: (s, v) => (s.letterSpacing = `${Number(v)}em`),
  borderRadius: (s, v) => (s.borderRadius = cssLengths(v)),
  borderWidth: (s, v) => {
    s.borderWidth = cssLengths(v);
    s.borderStyle = 'solid';
  },
  textAlignment: (s, v) => (s.textAlign = String(v)),
  horizontalAlignment: (s, v) => s.setProperty('--ns-ha', ALIGN[String(v)] ?? 'stretch'),
  verticalAlignment: (s, v) => s.setProperty('--ns-va', ALIGN[String(v)] ?? 'stretch'),
  visibility: (s, v) => {
    s.display = v === 'collapse' || v === 'collapsed' ? 'none' : '';
    s.visibility = v === 'hidden' ? 'hidden' : '';
  },
  // AbsoluteLayout's and FlexboxLayout's properties, set on the child.
  left: (s, v) => (s.left = cssLength(v)),
  top: (s, v) => (s.top = cssLength(v)),
  order: (s, v) => (s.order = String(v)),
  flexGrow: (s, v) => (s.flexGrow = String(v)),
  flexShrink: (s, v) => (s.flexShrink = String(v)),
  alignSelf: (s, v) => (s.alignSelf = String(v)),
};

// Style properties whose NativeScript name is the CSS one and whose value needs nothing.
const PLAIN_STYLE = new Set([
  'color',
  'backgroundColor',
  'background',
  'backgroundImage',
  'backgroundPosition',
  'backgroundSize',
  'backgroundRepeat',
  'borderColor',
  'borderTopColor',
  'borderRightColor',
  'borderBottomColor',
  'borderLeftColor',
  'fontWeight',
  'fontStyle',
  'fontFamily',
  'textDecoration',
  'textTransform',
  'opacity',
  'zIndex',
  'boxShadow',
  // FlexboxLayout's own.
  'flexDirection',
  'flexWrap',
  'justifyContent',
  'alignItems',
  'alignContent',
]);

const GRID_CELL = new Set(['row', 'col', 'rowSpan', 'colSpan']);

const SWIPE = { right: 1, left: 2, up: 4, down: 8 };

/** The web adapter: NativeScript's views as HTML elements. */
export class WebAdapter implements NativeAdapter<View> {
  readonly platform = 'web' as const;

  createView(tag: string): View | null {
    const name = ELEMENTS[tag];
    if (!name) return null;
    const view = document.createElement(name);
    view.className = `ns-${tag}`;
    STATES.set(view, { tag, listeners: new Map(), wired: new Set(), props: new Map(), parts: {} });
    this.#build(view, tag);
    return view;
  }

  // The inside of views that are more than one element.
  #build(view: View, tag: string): void {
    const { parts } = state(view);
    const part = (name: string, className: string, element = 'div'): HTMLElement => {
      const made = document.createElement(element);
      made.className = className;
      parts[name] = made;
      return made;
    };

    switch (tag) {
      case 'actionBar':
        view.append(
          part('left', 'ns-actionBar-left'),
          part('title', 'ns-actionBar-title'),
          part('right', 'ns-actionBar-right'),
        );
        break;
      case 'tabView':
        view.append(part('items', 'ns-tabView-items'), part('bar', 'ns-tabView-bar', 'nav'));
        parts.bar!.setAttribute('role', 'tablist');
        break;
      case 'tabViewItem': {
        // Its button in the TabView's bar, made here and placed there when the item goes into a TabView.
        const tab = part('tab', 'ns-tabView-tab', 'button');
        tab.setAttribute('type', 'button');
        tab.setAttribute('role', 'tab');
        break;
      }
      case 'switch': {
        const input = part('input', 'ns-switch-input', 'input') as HTMLInputElement;
        input.type = 'checkbox';
        input.setAttribute('role', 'switch');
        view.append(input, part('track', 'ns-switch-track', 'span'));
        break;
      }
      case 'button':
      case 'actionItem':
      case 'navigationButton':
      case 'segmentedBarItem':
        view.setAttribute('type', 'button');
        break;
      case 'datePicker':
        (view as HTMLInputElement).type = 'date';
        break;
      case 'timePicker':
        (view as HTMLInputElement).type = 'time';
        break;
      case 'slider':
        (view as HTMLInputElement).type = 'range';
        break;
      case 'searchBar':
        (view as HTMLInputElement).type = 'search';
        break;
      case 'segmentedBar':
        view.setAttribute('role', 'tablist');
        break;
      case 'listView':
        view.setAttribute('role', 'list');
        break;
      case 'stackLayout':
        view.classList.add('ns-vertical');
        break;
      case 'label':
        // The text in a span of its own, so the label can center it vertically, as UILabel does, and still cut it
        // with an ellipsis.
        view.append(part('text', 'ns-label-text', 'span'));
        break;
    }
  }

  setProperty(view: View, name: string, value: unknown): void {
    const { tag, props, parts } = state(view);
    if (value === null) props.delete(name);
    else props.set(name, value);
    const style = view.style;

    if (name === 'class') {
      // Keep the classes the adapter put there.
      const own = [...view.classList].filter((each) => each.startsWith('ns-'));
      view.className = [...own, ...(value === null ? [] : String(value).split(/\s+/).filter(Boolean))].join(' ');
      return;
    }
    if (name === 'style') {
      style.cssText = value === null ? '' : String(value);
      return;
    }
    if (name === 'id') {
      if (value === null) view.removeAttribute('id');
      else view.id = String(value);
      return;
    }
    if (GRID_CELL.has(name)) {
      const at = (key: string, fallback: number): number => Number(props.get(key) ?? fallback);
      style.gridRow = `${at('row', 0) + 1} / span ${at('rowSpan', 1)}`;
      style.gridColumn = `${at('col', 0) + 1} / span ${at('colSpan', 1)}`;
      return;
    }
    if (value === null) {
      this.#unset(view, name);
      return;
    }
    if (this.#setOwn(view, tag, name, value, parts)) return;
    if (STYLE[name]) STYLE[name](style, value);
    else if (PLAIN_STYLE.has(name)) style.setProperty(kebab(name), String(value));
  }

  #unset(view: View, name: string): void {
    const kebabName = kebab(name);
    if (STYLE[name] || PLAIN_STYLE.has(name)) {
      view.style.removeProperty(kebabName);
      if (name === 'horizontalAlignment') view.style.removeProperty('--ns-ha');
      if (name === 'verticalAlignment') view.style.removeProperty('--ns-va');
      if (name === 'borderWidth') view.style.removeProperty('border-style');
      return;
    }
    if (name === 'text') this.#setText(view, '');
    else if (name === 'isEnabled') this.#setOwn(view, state(view).tag, name, true, state(view).parts);
  }

  // Properties a view of this tag handles itself. False when the name is a plain style property instead.
  #setOwn(view: View, tag: string, name: string, value: unknown, parts: Record<string, HTMLElement>): boolean {
    const input = view as HTMLInputElement;
    switch (name) {
      case 'text':
        if (TEXT_TAGS.has(tag) || tag === 'actionItem' || tag === 'navigationButton') {
          this.#setText(view, String(value));
          return true;
        }
        return false;
      case 'title':
        if (tag === 'actionBar') parts.title!.textContent = String(value);
        else if (tag === 'tabViewItem') parts.tab!.textContent = String(value);
        else if (tag === 'segmentedBarItem') view.textContent = String(value);
        else view.title = String(value);
        return true;
      case 'hint':
        view.setAttribute('placeholder', String(value));
        return true;
      case 'secure':
        if (tag === 'textField') input.type = isTrue(value) ? 'password' : 'text';
        return true;
      case 'keyboardType': {
        const types: Record<string, string> = {
          email: 'email',
          number: 'text',
          phone: 'tel',
          url: 'url',
          integer: 'text',
        };
        const modes: Record<string, string> = {
          number: 'decimal',
          integer: 'numeric',
          phone: 'tel',
          email: 'email',
          url: 'url',
        };
        if (tag === 'textField' && input.type !== 'password') input.type = types[String(value)] ?? 'text';
        view.setAttribute('inputmode', modes[String(value)] ?? 'text');
        return true;
      }
      case 'returnKeyType':
        view.setAttribute('enterkeyhint', String(value));
        return true;
      case 'editable':
        (input as HTMLInputElement | HTMLTextAreaElement).readOnly = !isTrue(value);
        return true;
      case 'maxLength':
        view.setAttribute('maxlength', String(value));
        return true;
      case 'autocorrect':
        view.setAttribute('autocorrect', isTrue(value) ? 'on' : 'off');
        return true;
      case 'autocapitalizationType':
        view.setAttribute('autocapitalize', String(value) === 'none' ? 'off' : String(value));
        return true;
      case 'isEnabled': {
        const enabled = isTrue(value);
        if ('disabled' in view) (view as HTMLButtonElement).disabled = !enabled;
        if (parts.input) (parts.input as HTMLInputElement).disabled = !enabled;
        view.classList.toggle('ns-disabled', !enabled);
        return true;
      }
      case 'isUserInteractionEnabled':
        view.style.pointerEvents = isTrue(value) ? '' : 'none';
        return true;
      case 'textWrap':
        view.classList.toggle('ns-wrap', isTrue(value));
        return true;
      case 'orientation':
        if (tag === 'stackLayout' || tag === 'wrapLayout' || tag === 'scrollView') {
          view.classList.toggle('ns-horizontal', value === 'horizontal');
          view.classList.toggle('ns-vertical', value !== 'horizontal');
          return true;
        }
        return false;
      case 'rows':
        if (tag === 'gridLayout') view.style.gridTemplateRows = gridTemplate(value);
        return tag === 'gridLayout';
      case 'columns':
        if (tag === 'gridLayout') view.style.gridTemplateColumns = gridTemplate(value);
        return tag === 'gridLayout';
      case 'itemWidth':
        view.style.setProperty('--ns-item-width', cssLength(value));
        return true;
      case 'itemHeight':
        view.style.setProperty('--ns-item-height', cssLength(value));
        return true;
      case 'checked':
        if (tag === 'switch') (parts.input as HTMLInputElement).checked = isTrue(value);
        return true;
      case 'value':
        if (tag === 'slider' || tag === 'progress') (view as HTMLInputElement).value = String(value);
        return true;
      case 'minValue':
        view.setAttribute('min', String(value));
        return true;
      case 'maxValue':
        view.setAttribute('max', String(value));
        return true;
      case 'date':
        if (tag === 'datePicker') input.value = toDateInput(value);
        return true;
      case 'minDate':
        view.setAttribute('min', toDateInput(value));
        return true;
      case 'maxDate':
        view.setAttribute('max', toDateInput(value));
        return true;
      case 'time':
        if (tag === 'timePicker') input.value = toTimeInput(value);
        return true;
      case 'items':
        if (tag === 'listPicker') this.#setOptions(view as HTMLSelectElement, value);
        return true;
      case 'selectedIndex':
        this.#select(view, tag, Number(value), false);
        return true;
      case 'busy':
        view.classList.toggle('ns-busy', isTrue(value));
        return true;
      case 'src':
        if (tag === 'image') (view as HTMLImageElement).src = imageUrl(value);
        else if (tag === 'webView') (view as HTMLIFrameElement).src = String(value);
        return true;
      case 'stretch':
        view.style.objectFit =
          { none: 'none', aspectFit: 'contain', aspectFill: 'cover', fill: 'fill' }[String(value)] ?? '';
        return true;
      case 'html':
        // HtmlView renders HTML; here it shows as text until there's a sanitizer in between.
        view.textContent = String(value);
        return true;
      case 'busyIndicator':
        return true;
      default:
        return false;
    }
  }

  // The text of a label or button, or the value of a field (left alone when it already says that, so the cursor
  // stays where it is while typing).
  #setText(view: View, text: string): void {
    const { tag } = state(view);
    if (tag === 'textField' || tag === 'textView' || tag === 'searchBar') {
      const field = view as HTMLInputElement;
      if (field.value !== text) field.value = text;
    } else if (tag === 'label') {
      const { parts } = state(view);
      if (!parts.text!.isConnected) view.replaceChildren(parts.text!);
      parts.text!.textContent = text;
    } else if (!view.querySelector(':scope > .ns-formattedString')) {
      view.textContent = text;
    }
  }

  #setOptions(select: HTMLSelectElement, items: unknown): void {
    const list = Array.isArray(items) ? items : typeof items === 'string' ? items.split(',') : [];
    select.replaceChildren(
      ...list.map((item, index) => {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = String(item);
        return option;
      }),
    );
    const selected = state(select).props.get('selectedIndex');
    if (selected !== undefined) select.value = String(selected);
  }

  // A ListPicker's, SegmentedBar's or TabView's selection: from a property (raise = false) or from a tap or a change
  // in the browser (raise = true), which also raises selectedIndexChange.
  #select(view: View, tag: string, index: number, raise: boolean): void {
    const { props, parts } = state(view);
    const old = Number(props.get('currentIndex') ?? -1);
    props.set('currentIndex', index);
    if (raise) props.set('selectedIndex', index);

    if (tag === 'listPicker') {
      (view as HTMLSelectElement).value = String(index);
    } else if (tag === 'segmentedBar') {
      [...view.children].forEach((item, each) => item.setAttribute('aria-selected', String(each === index)));
    } else if (tag === 'tabView') {
      [...parts.items!.children].forEach((item, each) => ((item as HTMLElement).hidden = each !== index));
      [...parts.bar!.children].forEach((tab, each) => tab.setAttribute('aria-selected', String(each === index)));
      const shown = parts.items!.children[index] as HTMLElement | undefined;
      if (shown) emitLoaded(shown);
    }
    if (raise && old !== index) emit(view, 'selectedIndexChange', { oldIndex: old, newIndex: index, value: index });
  }

  hasProperty(_view: View, name: string): boolean {
    return !NOT_PROPERTIES.has(name.replace(/^(ios|android|web):/, ''));
  }

  takesText(view: View): boolean {
    return TEXT_TAGS.has(state(view).tag);
  }

  insertChild(parent: View, child: View, index: number): void {
    const { tag } = state(parent);
    if (SINGLE_CHILD.has(tag)) {
      // The page's ActionBar stays: the content is the page's other child.
      for (const each of [...parent.children]) if (!each.classList.contains('ns-actionBar')) each.remove();
      parent.append(child);
    } else if (LAYOUTS.has(tag) || tag === 'listView') {
      parent.insertBefore(child, parent.children[index] ?? null);
    } else {
      throw new Error(`[ember-nativescript] <${tag}> can't hold views.`);
    }
    if (parent.isConnected) emitLoaded(child);
  }

  removeChild(_parent: View, child: View): void {
    child.remove();
  }

  setSlot(parent: View, property: string, child: View | null): void {
    const { parts } = state(parent);
    const into: HTMLElement | undefined =
      property === 'navigationButton' ? parts.left : property === 'titleView' ? parts.title : undefined;

    if (property === 'actionBar') {
      parent.querySelector(':scope > .ns-actionBar')?.remove();
      if (child) parent.prepend(child);
    } else if (into) {
      into.replaceChildren(...(child ? [child] : []));
    } else {
      // A label's formattedText, an ActionItem's actionView, a TabViewItem's view: the child is all it shows.
      parent.replaceChildren(...(child ? [child] : []));
    }
  }

  insertInSlot(parent: View, property: string, child: View, index: number): void {
    const { tag, parts } = state(parent);
    if (tag === 'actionBar') {
      parts.right!.insertBefore(child, parts.right!.children[index] ?? null);
    } else if (tag === 'tabView') {
      parts.items!.insertBefore(child, parts.items!.children[index] ?? null);
      const tab = state(child).parts.tab!;
      parts.bar!.insertBefore(tab, parts.bar!.children[index] ?? null);
      tab.onclick = () => this.#select(parent, 'tabView', [...parts.bar!.children].indexOf(tab), true);
      this.#select(parent, 'tabView', Number(state(parent).props.get('selectedIndex') ?? 0), false);
    } else if (tag === 'segmentedBar') {
      parent.insertBefore(child, parent.children[index] ?? null);
      child.onclick = () => this.#select(parent, 'segmentedBar', [...parent.children].indexOf(child), true);
      this.#select(parent, 'segmentedBar', Number(state(parent).props.get('selectedIndex') ?? 0), false);
    } else {
      parent.insertBefore(child, parent.children[index] ?? null);
    }
  }

  removeFromSlot(parent: View, _property: string, child: View): void {
    if (state(parent).tag === 'tabView') state(child).parts.tab!.remove();
    child.remove();
  }

  on(view: View, event: string, listener: Listener): void {
    const { listeners } = state(view);
    let set = listeners.get(event);
    if (!set) listeners.set(event, (set = new Set()));
    set.add(listener);
    this.#wire(view, event);
  }

  off(view: View, event: string, listener: Listener): void {
    state(view).listeners.get(event)?.delete(listener);
  }

  // Raises a NativeScript event from the DOM events that stand for it, wired the first time someone listens.
  #wire(view: View, event: string): void {
    const { wired, tag, parts } = state(view);
    if (wired.has(event)) return;
    wired.add(event);
    const field = view as HTMLInputElement;

    switch (event) {
      case 'tap':
        view.addEventListener('click', () => emit(view, 'tap'));
        break;
      case 'doubleTap':
        view.addEventListener('dblclick', () => emit(view, 'doubleTap'));
        break;
      case 'longPress':
        pressAndHold(view, () => emit(view, 'longPress'));
        break;
      case 'swipe':
        swipes(view, (direction) => emit(view, 'swipe', { direction }));
        break;
      case 'textChange':
        view.addEventListener('input', () => emit(view, 'textChange', { value: field.value }));
        break;
      case 'returnPress':
        view.addEventListener('keydown', (key) => {
          if (key.key === 'Enter' && tag !== 'textView') emit(view, 'returnPress');
        });
        break;
      case 'submit':
        view.addEventListener('keydown', (key) => key.key === 'Enter' && emit(view, 'submit'));
        break;
      case 'focus':
      case 'blur':
        view.addEventListener(event, () => emit(view, event));
        break;
      case 'checkedChange':
        parts.input?.addEventListener('change', () =>
          emit(view, 'checkedChange', { value: (parts.input as HTMLInputElement).checked }),
        );
        break;
      case 'valueChange':
        view.addEventListener('input', () => emit(view, 'valueChange', { value: Number(field.value) }));
        break;
      case 'dateChange':
        view.addEventListener(
          'change',
          () => field.value && emit(view, 'dateChange', { value: new Date(`${field.value}T00:00`) }),
        );
        break;
      case 'timeChange':
        view.addEventListener('change', () => emit(view, 'timeChange', { value: fromTimeInput(field.value) }));
        break;
      case 'selectedIndexChange':
        if (tag === 'listPicker')
          view.addEventListener('change', () => this.#select(view, tag, Number(field.value), true));
        break;
    }
  }

  frameHost(view: View): FrameHost<View> | null {
    return state(view).tag === 'frame' ? new WebFrameHost(view) : null;
  }

  // A list in the browser: a cell per row, added as the user scrolls near the end, rather than a pool of recycled
  // cells. It raises itemTap with the row's index, and loadMoreItems when the last row comes into view.
  bindList(view: View, cell: (container: View, index: number) => void, _options?: ListOptions): ListBinding | null {
    if (state(view).tag !== 'listView') return null;
    const PAGE = 40;
    let count = 0;
    let shown = 0;
    let lastAsked = -1;

    const makeCell = (index: number): void => {
      const container = this.createView('stackLayout')!;
      container.classList.add('ns-listView-cell');
      container.setAttribute('role', 'listitem');
      container.addEventListener('click', (click) => {
        // A tap on a button inside the row is the button's.
        if ((click.target as HTMLElement).closest('button, input, select, textarea, a') !== null) return;
        emit(view, 'itemTap', { index: [...view.children].indexOf(container) });
      });
      view.append(container);
      cell(container, index);
    };

    const fill = (): void => {
      const target = Math.min(count, Math.max(shown + PAGE, PAGE));
      // Cells already there show the first rows again when the items change.
      [...view.children].forEach((container, index) => index < count && cell(container as View, index));
      for (let index = shown; index < target; index++) makeCell(index);
      shown = Math.max(shown, target);
    };

    const nearEnd = (): void => {
      if (view.scrollTop + view.clientHeight < view.scrollHeight - 400) return;
      if (shown < count) fill();
      else if (count > 0 && lastAsked !== count) {
        lastAsked = count;
        emit(view, 'loadMoreItems');
      }
    };
    view.addEventListener('scroll', nearEnd, { passive: true });

    return {
      setCount(next) {
        count = next;
        // Rows past the end go; the rest show their (maybe new) items.
        while (view.children.length > count) view.lastElementChild!.remove();
        shown = Math.min(shown, count);
        fill();
        requestAnimationFrame(nearEnd);
      },
      release() {
        view.removeEventListener('scroll', nearEnd);
      },
    };
  }
}

const kebab = (name: string): string => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

function toDateInput(value: unknown): string {
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toTimeInput(value: unknown): string {
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function fromTimeInput(value: string): Date {
  const [hours, minutes] = value.split(':').map(Number);
  const date = new Date();
  date.setHours(hours ?? 0, minutes ?? 0, 0, 0);
  return date;
}

// `~/images/logo.png` is the app's folder, `res://logo` an App_Resources image: both served from the site's root.
function imageUrl(value: unknown): string {
  const src = String(value);
  if (src.startsWith('~/')) return `/${src.slice(2)}`;
  if (src.startsWith('res://')) return `/res/${src.slice('res://'.length)}.png`;
  return src;
}

function pressAndHold(view: View, held: () => void): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = (): void => clearTimeout(timer);
  view.addEventListener('pointerdown', () => {
    cancel();
    timer = setTimeout(held, 500);
  });
  for (const name of ['pointerup', 'pointerleave', 'pointercancel']) view.addEventListener(name, cancel);
}

function swipes(view: View, swiped: (direction: number) => void): void {
  let start: { x: number; y: number } | undefined;
  view.addEventListener('pointerdown', (down) => (start = { x: down.clientX, y: down.clientY }));
  view.addEventListener('pointerup', (up) => {
    if (!start) return;
    const dx = up.clientX - start.x;
    const dy = up.clientY - start.y;
    start = undefined;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 40) return;
    if (Math.abs(dx) > Math.abs(dy)) swiped(dx > 0 ? SWIPE.right : SWIPE.left);
    else swiped(dy > 0 ? SWIPE.down : SWIPE.up);
  });
}
