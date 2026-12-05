import { renderSettled } from '@ember/renderer';
import { afterEach, describe, expect, it } from 'vitest';

import type { FakeView } from '../src/fake-adapter.ts';
import { renderNative } from '../src/render.ts';
import { StrayText, Styled, Svg, TripleCurly, UnknownTag } from './fixtures.gts';
import { setup } from './helpers.ts';

// Ember reports render errors through its error handling and can leave the renderer unusable for the
// rest of the file, so each case gets its own owner.
const render = (component: object) => {
  const { document } = setup();
  return { document, root: () => renderNative<FakeView>(component, { document, root: 'stackLayout', owner: {} }) };
};

afterEach(() => renderSettled());

describe('what has no native counterpart', () => {
  it('rejects triple-curly HTML with a clear error', () => {
    expect(render(TripleCurly).root).toThrow(/insertAdjacentHTML|innerHTML/);
  });

  it('rejects SVG', () => {
    expect(render(Svg).root).toThrow(/SVG/);
  });

  it('passes style and class through as view properties', async () => {
    const { root } = render(Styled);
    const view = root().view;
    await renderSettled();
    expect(view.children[0]!.props.get('style')).toBe('background-color: red; padding: 8');
    expect(view.children[0]!.children[0]!.props.get('class')).toBe('a b');
  });

  it('drops text outside a text view and records it', async () => {
    const { document, root } = render(StrayText);
    const view = root().view;
    await renderSettled();
    expect(view.toXML()).toContain('<label text="Kept" />');
    expect(document.droppedText).toEqual(['Loose text']);
  });

  it('rejects a view inside an element with no view', () => {
    expect(render(UnknownTag).root).toThrow(/<label> inside <div>/);
  });
});
