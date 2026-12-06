import { describe, expect, it, vi } from 'vitest';

import { startApplication } from '../src/application-testing.ts';
import { LoginTemplate, modules, NoteModal, type Rides } from './application-fixtures.gts';

describe('the full Ember Application (opt-in)', () => {
  it('shows the route at the first URL, without an animation', async () => {
    // As on a phone: no window or document for Ember to lean on.
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    const app = await startApplication({ modules });
    expect(app.router.currentURL).toBe('/');
    expect(app.urls).toEqual(['/']);
    expect(app.frame.stack).toHaveLength(1);
    expect(app.frame.shown[0]!.animated).toBe(false);
    expect(app.find('#count').text).toBe('Count: 0');
    expect(app.nav.current).toBe('index');
    app.destroy();
  });

  it('pushes a screen for each route the router goes to, with its model', async () => {
    const app = await startApplication({ modules });
    await app.tap('#open-rides');
    expect(app.router.currentURL).toBe('/rides');
    expect(app.frame.stack).toHaveLength(2);
    expect(app.frame.shown[1]!.animated).toBe(true);
    expect(app.findAll('.ride').map((ride) => ride.text)).toEqual(['Desierto de los Leones', 'Ajusco', 'Xochimilco']);

    await app.tap(app.findAll('.ride')[1]!);
    expect(app.router.currentURL).toBe('/rides/2');
    expect(app.find('#name').text).toBe('Ajusco');
    expect(app.urls).toEqual(['/', '/rides', '/rides/2']);
    app.destroy();
  });

  it('pushes the same route twice as two screens, each keeping its own model', async () => {
    const app = await startApplication({ modules, url: '/rides/2', home: null });
    expect(app.find('#name').text).toBe('Ajusco');

    await app.tap('#next');
    expect(app.router.currentURL).toBe('/rides/3');
    expect(app.frame.stack).toHaveLength(2);
    expect(app.find('#name').text).toBe('Xochimilco');
    // The screen under it still shows its ride, though the route's model moved on.
    expect(app.frame.stack[0]!.byId('name').text).toBe('Ajusco');
    app.destroy();
  });

  it('opens a deep link over the home screen, so back goes home', async () => {
    const app = await startApplication({ modules, url: '/rides/3' });
    expect(app.urls).toEqual(['/', '/rides/3']);
    expect(app.frame.shown.map((shown) => shown.animated)).toEqual([false, false]);
    expect(app.find('#name').text).toBe('Xochimilco');
    await app.back();
    expect(app.router.currentURL).toBe('/');
    expect(app.find('#count').text).toBe('Count: 0');
    app.destroy();
  });

  it("follows the system's back with the router, without rendering the screen again", async () => {
    const app = await startApplication({ modules });
    await app.tap('#plus');
    await app.tap('#plus');
    await app.tap('#open-rides');
    await app.tap(app.findAll('.ride')[0]!);
    const rides = app.service<Rides>('rides');
    const shown = app.frame.shown.length;
    const calls = rides.modelCalls;

    await app.back();
    expect(app.router.currentURL).toBe('/rides');
    expect(app.urls).toEqual(['/', '/rides']);
    expect(app.frame.stack).toHaveLength(2);
    // No new page: the one under was already there.
    expect(app.frame.shown).toHaveLength(shown);
    expect(rides.modelCalls).toBe(calls);

    await app.back();
    expect(app.router.currentURL).toBe('/');
    // The first screen kept its state.
    expect(app.find('#count').text).toBe('Count: 2');
    app.destroy();
  });

  it('goes back with the navigator too', async () => {
    const app = await startApplication({ modules });
    await app.visit('rides');
    app.nav.back();
    await app.back(); // waits; the fake Frame has already popped, so this is a no-op back
    expect(app.router.currentURL).toBe('/');
    expect(app.frame.stack).toHaveLength(1);
    app.destroy();
  });

  it('shows where a guard sends the router, and only that', async () => {
    const app = await startApplication({ modules });
    await app.tap('#open-secret');
    await app.settled();
    expect(app.router.currentRouteName).toBe('login');
    expect(app.frame.stack).toHaveLength(2);
    expect(app.find('#login').text).toBe('Sign in first');
    app.destroy();
  });

  it('keeps the screen when only the query params change', async () => {
    const app = await startApplication({ modules });
    await app.visit('rides');
    await app.visit({ queryParams: { sort: 'name' } });
    expect(app.router.currentURL).toBe('/rides?sort=name');
    expect(app.frame.stack).toHaveLength(2);
    expect(app.find('#sort').text).toBe('Sorted by name');
    expect(app.urls.at(-1)).toBe('/rides?sort=name');
    app.destroy();
  });

  it('still opens screens and modals that are not routes, with the navigator', async () => {
    const app = await startApplication({ modules });
    app.nav.navigate(LoginTemplate, { name: 'not-a-route' });
    await app.settled();
    expect(app.frame.stack).toHaveLength(2);
    expect(app.find('#login').text).toBe('Sign in first');
    // The router didn't move: the screen has no URL.
    expect(app.router.currentURL).toBe('/');
    expect(app.urls).toEqual(['/']);

    await app.back();
    expect(app.frame.stack).toHaveLength(1);
    expect(app.router.currentURL).toBe('/');

    const result = app.nav.showModal<string>(NoteModal);
    await app.settled();
    expect(app.frame.modals).toHaveLength(1);
    expect(app.frame.modals[0]!.view.byId('note').text).toBe('A note');
    app.nav.closeModal('done');
    expect(await result).toBe('done');
    expect(app.router.currentURL).toBe('/');
    app.destroy();
  });

  it('shows which template is missing, rather than crashing', async () => {
    const { './templates/login.gts': _login, ...withoutLogin } = modules;
    const errors: unknown[] = [];
    const error = vi.spyOn(console, 'error').mockImplementation((message) => errors.push(message));
    const app = await startApplication({ modules: withoutLogin });
    await app.visit('login');
    expect(app.find('#ember-nativescript-error').text).toMatch(/route 'login' has no template.*templates\/login\.gts/);
    expect(errors).toHaveLength(1);
    error.mockRestore();
    app.destroy();
  });
});
