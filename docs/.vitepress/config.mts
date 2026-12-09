import { defineConfig } from 'vitepress';

// Served from https://betocantu93.github.io/ember-nativescript/ by .github/workflows/docs.yml.
export default defineConfig({
  title: 'ember-nativescript',
  description: 'Ember components that render real native views on iOS and Android, through NativeScript.',
  base: '/ember-nativescript/',
  cleanUrls: true,
  lastUpdated: true,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/ember-nativescript/favicon.svg' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:title', content: 'ember-nativescript' }],
    [
      'meta',
      {
        property: 'og:description',
        content: 'Ember components that render real native views on iOS and Android, through NativeScript.',
      },
    ],
    ['meta', { property: 'og:image', content: 'https://betocantu93.github.io/ember-nativescript/hero.webp' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
  ],
  markdown: {
    // Glimmer's {{curlies}} in inline code would otherwise be read as Vue interpolation; code blocks are already safe.
    config(md) {
      const inline = md.renderer.rules.code_inline!;
      md.renderer.rules.code_inline = (...args) => inline(...args).replace('<code', '<code v-pre');
    },
  },
  themeConfig: {
    logo: '/logo.svg',
    nav: [
      { text: 'Guide', link: '/guide/', activeMatch: '/guide/' },
      { text: 'API', link: '/reference/api' },
      { text: 'Changelog', link: '/changelog' },
    ],
    sidebar: [
      {
        text: 'Introduction',
        items: [
          { text: 'What it is', link: '/guide/' },
          { text: 'Two ways: screens or routes', link: '/guide/two-ways' },
          { text: 'Getting started', link: '/guide/getting-started' },
          { text: 'Compared with NativeScript-Vue', link: '/guide/vs-nativescript-vue' },
        ],
      },
      {
        text: 'Templates',
        items: [
          { text: 'Native elements', link: '/guide/elements' },
          { text: 'Types with Glint', link: '/guide/types' },
          { text: 'bind and nativeView', link: '/guide/modifiers' },
          { text: 'Platforms', link: '/guide/platforms' },
        ],
      },
      {
        text: 'Apps',
        items: [
          { text: 'Screens and modals', link: '/guide/navigation' },
          { text: 'Services', link: '/guide/services' },
          { text: 'Long lists', link: '/guide/lists' },
          { text: 'Plugins and native APIs', link: '/guide/plugins' },
          { text: 'Tests without a phone', link: '/guide/testing' },
          { text: 'In a browser', link: '/guide/web' },
          { text: "With Ember's router", link: '/guide/application' },
          { text: 'Routing (preview)', link: '/guide/routing' },
        ],
      },
      {
        text: 'More',
        items: [
          { text: 'Pace, the showcase', link: '/guide/pace' },
          { text: 'Troubleshooting', link: '/guide/troubleshooting' },
          { text: 'How it works', link: '/guide/how-it-works' },
          { text: 'Status and known gaps', link: '/guide/status' },
        ],
      },
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/betocantu93/ember-nativescript' },
      { icon: 'npm', link: 'https://www.npmjs.com/package/ember-nativescript' },
    ],
    editLink: {
      pattern: 'https://github.com/betocantu93/ember-nativescript/edit/main/docs/:path',
      text: 'Edit this page on GitHub',
    },
    search: { provider: 'local' },
    outline: { level: [2, 3] },
    footer: { message: 'MIT licensed.' },
  },
});
