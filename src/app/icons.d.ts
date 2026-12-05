// Types for icon imports (`import IconPlay from '~icons/lucide/play'`), made by unplugin-icons at build time.
// The plugin's own unplugin-icons/types/solid imports JSX from solid-js, where Solid 1 kept it; Solid 2 moved it to
// @solidjs/web, so these declarations say the same with Solid 2's types.
declare module '~icons/*' {
  import type { ComponentProps, JSX } from '@solidjs/web';
  const component: (props: ComponentProps<'svg'>) => JSX.Element;
  export default component;
}
