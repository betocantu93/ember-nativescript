// For NativeScript's build-time TypeScript check, which doesn't know .gts files. Glint (`pnpm typecheck`) reads the
// components themselves.
declare module '*.gts' {
  const component: object;
  export default component;
}
