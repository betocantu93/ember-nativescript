# The to-dos, on the full Ember Application

The template's app with Ember's router choosing the screens (opt-in, `ember-nativescript/application`): routes with
`model()` hooks, `router.transitionTo`, and each route a native screen. Compare `src/` here with `template/src/`.

```bash
pnpm web:routed
```

- `src/router.ts`: the routes. `/` is the list, `/todos/:id` one to-do.
- `src/routes/todos/todo.ts`: the model hook.
- `src/templates/`: one screen per route, given `@model` and `@controller`.
- `src/app.ts` starts it on a phone, `src/main.web.ts` in a browser.
