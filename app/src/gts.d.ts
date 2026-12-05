// .gts modules default-export a component; inertia-ember's Vite plugin compiles them.
declare module '*.gts' {
  const component: object;
  export default component;
}
