// .gts modules default-export a component; vite-plugin-ember-gts compiles them.
declare module '*.gts' {
  const component: object;
  export default component;
}
