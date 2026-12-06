import { renderSettled } from '@ember/renderer';
import { describe, expect, it, vi } from 'vitest';

import { createDocument, renderNative } from '../src/render.ts';
import { FAKE_TAGS, FAKE_UNLOADED_TAGS, FakeAdapter, type FakeView } from '../src/fake-adapter.ts';
import { Bound, Composite, events, FailingDecoration, Form, instances, LateView, seen, Tapper } from './fixtures.gts';

function render(component: object, root = 'stackLayout', platform: 'ios' | 'android' = 'ios') {
  const document = createDocument(new FakeAdapter(platform));
  return { result: renderNative<FakeView>(component, { document, root }), document };
}

const items = (view: FakeView, property: string) => [view.slot(property)].flat().filter(Boolean) as FakeView[];

describe('attributes', () => {
  it('sets dynamic attributes as values and static ones as strings', async () => {
    const { result } = render(Form);
    await renderSettled();
    const view = result.view;

    const picker = view.byId('picker');
    expect(picker.values.get('items')).toEqual(['Apple', 'Banana']);
    expect(picker.values.get('selectedIndex')).toBe(1);
    expect(view.byId('date').values.get('date')).toBeInstanceOf(Date);
    expect(view.byId('switch').values.get('checked')).toBe(true);
    expect(view.byId('static').values.get('text')).toBe('5');
    result.destroy();
  });

  it('updates a dynamic value when the tracked state changes', async () => {
    const { result } = render(Form);
    await renderSettled();
    const form = instances.form!;
    const fruits = ['Cherry', 'Date', 'Elderberry'];

    form.fruits = fruits;
    form.selected = 2;
    form.on = false;
    await renderSettled();

    const view = result.view;
    expect(view.byId('picker').values.get('items')).toBe(fruits);
    expect(view.byId('picker').values.get('selectedIndex')).toBe(2);
    expect(view.byId('switch').values.get('checked')).toBe(false);
    result.destroy();
  });

  it('applies ios: and android: attributes only on their platform', async () => {
    const ios = render(Form, 'stackLayout', 'ios');
    const android = render(Form, 'stackLayout', 'android');
    await renderSettled();

    expect(ios.result.view.byId('platform').text).toBe('iPhone');
    expect(android.result.view.byId('platform').text).toBe('Android');
    ios.result.destroy();
    android.result.destroy();
  });
});

describe('composite views', () => {
  it("puts an ActionBar in the page's actionBar and its buttons in their properties", async () => {
    const { result } = render(Composite, 'page');
    await renderSettled();
    const page = result.view;

    const bar = page.slot('actionBar') as FakeView;
    expect(bar.props.get('title')).toBe('Inbox');
    expect(page.content!.props.get('id')).toBe('body');
    expect((bar.slot('navigationButton') as FakeView).text).toBe('Back');
    expect(items(bar, 'actionItems').map((item) => item.props.get('id'))).toEqual(['compose']);
    expect(page.byId('compose').props.get('ios.position')).toBe('right');

    // An item added by {{#if}} goes in before the one after it, and leaves again.
    instances.composite!.editing = true;
    await renderSettled();
    expect(items(bar, 'actionItems').map((item) => item.props.get('id'))).toEqual(['done', 'compose']);
    instances.composite!.editing = false;
    await renderSettled();
    expect(items(bar, 'actionItems').map((item) => item.props.get('id'))).toEqual(['compose']);
    result.destroy();
  });

  it('puts spans in a FormattedString, and SegmentedBar and TabView items in their lists', async () => {
    const { result } = render(Composite, 'page');
    await renderSettled();
    const page = result.view;

    const formatted = page.byId('rich').slot('formattedText') as FakeView;
    expect(items(formatted, 'spans').map((span) => span.text)).toEqual(['Bold ', 'plain']);
    expect(items(formatted, 'spans')[0]!.props.get('fontWeight')).toBe('bold');

    const segments = () => items(page.byId('segments'), 'items').map((item) => item.props.get('title'));
    expect(segments()).toEqual(['Day', 'Week']);
    instances.composite!.segments = ['Month', 'Day', 'Week'];
    await renderSettled();
    expect(segments()).toEqual(['Month', 'Day', 'Week']);
    instances.composite!.segments = ['Week'];
    await renderSettled();
    expect(segments()).toEqual(['Week']);

    const tabs = items(page.byId('tabs'), 'items');
    expect(tabs.map((tab) => tab.props.get('title'))).toEqual(['One', 'Two']);
    expect(tabs.map((tab) => (tab.slot('view') as FakeView).text)).toEqual(['First', 'Second']);
    result.destroy();
  });

  it('prints slots the way NativeScript XML writes properties', async () => {
    const { result } = render(Composite, 'page');
    await renderSettled();
    const xml = result.view.toXML();
    expect(xml).toContain('<page.actionBar>');
    expect(xml).toContain('<actionBar.actionItems>');
    expect(xml).toContain('<formattedString.spans>');
    result.destroy();
  });

  it('empties the slots when the screen is destroyed', async () => {
    const { result } = render(Composite, 'page');
    await renderSettled();
    result.destroy();
    await renderSettled();
    // A page keeps an ActionBar, as NativeScript's does: a blank one.
    expect([...result.view.slots.keys()]).toEqual(['actionBar']);
    const bar = result.view.slot('actionBar') as FakeView;
    expect(bar.props.size).toBe(0);
    expect(bar.slots.size).toBe(0);
    expect(result.view.children).toEqual([]);
  });
});

describe('events', () => {
  it("passes NativeScript's event data with the element as currentTarget", async () => {
    const { result } = render(Tapper);
    await renderSettled();
    const button = result.view.byId('tapper');
    button.notify('tap');
    expect(events).toHaveLength(1);
    expect(events[0]!.eventName).toBe('tap');
    expect((events[0]!.currentTarget as unknown as { view: FakeView }).view).toBe(button);
    result.destroy();
  });
});

describe('bind, nativeView, platform blocks and gestures', () => {
  it('hands over a view that has no native view yet once it loads', async () => {
    FAKE_TAGS.add('lateView');
    FAKE_UNLOADED_TAGS.add('lateView');
    seen.length = 0;
    const { result } = render(LateView);
    await renderSettled();
    const late = result.view.byId('late');
    expect(seen).toEqual([]);
    late.notify('loaded');
    expect(seen).toEqual([late]);
    late.notify('loaded');
    expect(seen).toEqual([late]);
    result.destroy();
    await renderSettled();
    expect(seen).toEqual([late, 'gone']);
    expect(late.listenerCount).toBe(0);
  });

  it('logs a nativeView callback that throws, and still installs the modifiers after it', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    events.length = 0;
    const { result } = render(FailingDecoration);
    await renderSettled();
    expect(String(logged.mock.calls[0])).toContain('FLT_MAX');
    result.view.byId('tapper').notify('tap');
    expect(events).toHaveLength(1);
    logged.mockRestore();
    result.destroy();
  });

  it('keeps a field and its view in step both ways', async () => {
    const { result } = render(Bound);
    await renderSettled();
    const view = result.view;
    const bound = instances.bound!;

    expect(view.byId('name').values.get('text')).toBe('Ada');
    expect(view.byId('notify').values.get('checked')).toBe(true);
    expect(view.byId('volume').values.get('value')).toBe(3);

    // The user changes the views.
    view.byId('name').type('Grace');
    view.byId('notify').values.set('checked', false);
    view.byId('notify').notify('checkedChange', { value: false });
    view.byId('volume').notify('valueChange', { value: 7 });
    await renderSettled();
    expect([bound.name, bound.notify, bound.volume]).toEqual(['Grace', false, 7]);
    expect(view.byId('summary').text).toBe('Grace false 7');

    // The code changes the fields.
    bound.name = 'Linus';
    bound.volume = 1;
    await renderSettled();
    expect(view.byId('name').values.get('text')).toBe('Linus');
    expect(view.byId('volume').values.get('value')).toBe(1);

    const name = view.byId('name');
    result.destroy();
    await renderSettled();
    expect(name.listenerCount).toBe(0);
  });

  it('hands out the native view, and lets go of it', async () => {
    const { result } = render(Bound);
    await renderSettled();
    const bound = instances.bound!;
    const summary = result.view.byId('summary');
    expect(bound.views).toEqual([summary]);
    result.destroy();
    await renderSettled();
    expect(bound.released).toEqual([summary]);
  });

  it('shows platform blocks on their platform only', async () => {
    const ios = render(Bound, 'stackLayout', 'ios');
    const android = render(Bound, 'stackLayout', 'android');
    await renderSettled();
    expect(ios.result.view.find((view) => view.props.get('id') === 'ios-only')).toBeDefined();
    expect(ios.result.view.find((view) => view.props.get('id') === 'android-only')).toBeUndefined();
    expect(android.result.view.find((view) => view.props.get('id') === 'android-only')).toBeDefined();
    expect(android.result.view.find((view) => view.props.get('id') === 'ios-only')).toBeUndefined();
    ios.result.destroy();
    android.result.destroy();
  });

  it('passes gesture data through {{on}}', async () => {
    const { result } = render(Bound);
    await renderSettled();
    const swipeable = result.view.byId('swipeable');
    swipeable.notify('swipe', { direction: 2 });
    swipeable.notify('swipe', { direction: 8 });
    await renderSettled();
    expect(instances.bound!.swipes).toEqual(['2', '8']);
    expect(result.view.byId('swipes').text).toBe('2');
    result.destroy();
  });
});
