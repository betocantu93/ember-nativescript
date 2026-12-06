import { describe, expect, it } from 'vitest';

import { cssLength, gridTemplate } from '../src/web-adapter.ts';
import { convertDeclaration, convertNativeScriptCss, convertSelector } from '../src/web-css.ts';
import { WebRouter } from '../src/web-router.ts';

describe('web CSS', () => {
  it('selects views by their ns- class, in any case, and leaves other names alone', () => {
    expect(convertSelector('Label')).toBe('.ns-label');
    expect(convertSelector('.new textfield, Page > StackLayout')).toBe(
      '.new .ns-textField, .ns-page > .ns-stackLayout',
    );
    expect(convertSelector('button:highlighted')).toBe('.ns-button:highlighted');
    expect(convertSelector('.label .title #page')).toBe('.label .title #page');
    expect(convertSelector('div p')).toBe('div p');
  });

  it('gives plain numbers units where they are lengths', () => {
    expect(convertDeclaration('font-size', '17')).toBe('font-size: 17px');
    expect(convertDeclaration('padding', '12 16 0 4.5')).toBe('padding: 12px 16px 0 4.5px');
    expect(convertDeclaration('margin', '-8 !important')).toBe('margin: -8px !important');
    expect(convertDeclaration('opacity', '0.5')).toBe('opacity: 0.5');
    expect(convertDeclaration('font-weight', '600')).toBe('font-weight: 600');
    expect(convertDeclaration('width', '50%')).toBe('width: 50%');
    expect(convertDeclaration('letter-spacing', '0.1')).toBe('letter-spacing: 0.1em');
  });

  it('turns alignment in the parent into the variables the layouts read', () => {
    expect(convertDeclaration('horizontal-align', 'center')).toBe('--ns-ha: center');
    expect(convertDeclaration('vertical-align', 'bottom')).toBe('--ns-va: end');
    expect(convertDeclaration('horizontal-align', 'stretch')).toBe('--ns-ha: stretch');
  });

  it('converts a stylesheet, keeping @media and dropping comments', () => {
    const css = convertNativeScriptCss(`
      /* the title */
      .title { font-size: 28; horizontal-align: center }
      @media (prefers-color-scheme: dark) {
        Label { color: white }
      }
    `);
    expect(css).not.toContain('the title');
    expect(css).toContain('.title { font-size: 28px; --ns-ha: center; }');
    expect(css).toContain('@media (prefers-color-scheme: dark) {');
    expect(css).toContain('.ns-label { color: white; }');
  });
});

describe('web layout', () => {
  it('reads lengths as pixels', () => {
    expect(cssLength(12)).toBe('12px');
    expect(cssLength('12')).toBe('12px');
    expect(cssLength('50%')).toBe('50%');
    expect(cssLength('auto')).toBe('auto');
  });

  it("reads GridLayout's rows and columns as a CSS grid template", () => {
    expect(gridTemplate('*, auto, 2*, 100')).toBe('minmax(0, 1fr) auto minmax(0, 2fr) 100px');
    expect(gridTemplate('auto *')).toBe('auto minmax(0, 1fr)');
  });
});

describe('WebRouter', () => {
  const Home = { name: 'Home' };
  const Todo = { name: 'Todo' };
  const Contacts = { name: 'Contacts' };
  const router = new WebRouter({
    '/': Home,
    '/todos/:id': { screen: Todo, args: ({ id }) => ({ id: Number(id) }), title: (args) => `To-do ${String(args.id)}` },
    '/contacts': { screen: Contacts, title: 'Contacts' },
  });

  it('matches a path to its route and parameters', () => {
    expect(router.match('/')?.route.screen).toBe(Home);
    const found = router.match('/todos/42/')!;
    expect(found.route.screen).toBe(Todo);
    expect(found.params).toEqual({ id: '42' });
    expect(router.argsFor(found.route, found.params)).toEqual({ id: 42 });
    expect(router.match('/todos/a%20b')?.params).toEqual({ id: 'a b' });
    expect(router.match('/todos')).toBeUndefined();
    expect(router.match('/nowhere')).toBeUndefined();
  });

  it('passes the parameters as strings when a route has no args', () => {
    const plain = new WebRouter({ '/users/:name': { screen: Home } });
    const found = plain.match('/users/ana')!;
    expect(plain.argsFor(found.route, found.params)).toEqual({ name: 'ana' });
  });

  it("fills a route's parameters from the screen's arguments", () => {
    expect(router.pathFor({ component: Todo, args: { id: 7 } })).toBe('/todos/7');
    expect(router.pathFor({ component: Todo, args: { id: 'a/b' } })).toBe('/todos/a%2Fb');
    expect(router.pathFor({ component: Contacts })).toBe('/contacts');
  });

  it('has no path for a screen without a route, or without the arguments its route needs', () => {
    expect(router.pathFor({ component: { name: 'Other' } })).toBeUndefined();
    expect(router.pathFor({ component: Todo })).toBeUndefined();
    expect(router.pathFor(undefined)).toBeUndefined();
  });

  it("names the document from the route's title", () => {
    expect(router.titleFor({ component: Todo, args: { id: 3 } })).toBe('To-do 3');
    expect(router.titleFor({ component: Contacts })).toBe('Contacts');
    expect(router.titleFor({ component: Home })).toBeUndefined();
  });

  it('matches below the base it is served from', () => {
    const below = new WebRouter({ '/': Home, '/contacts': Contacts }, '/app/');
    expect(below.base).toBe('/app');
    expect(below.match('/app')?.route.screen).toBe(Home);
    expect(below.match('/app/contacts')?.route.screen).toBe(Contacts);
  });
});
