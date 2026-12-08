---
layout: home

hero:
  name: ember-nativescript
  text: Ember, on real native views
  tagline: Write iOS and Android apps as Ember components. NativeScript draws them with the platform's own views, not a WebView.
  image:
    src: /hero.webp
    alt: The template app on three phones, drawn by ember-nativescript's web adapter
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: Screens or routes
      link: /guide/two-ways
    - theme: alt
      text: GitHub
      link: https://github.com/betocantu93/ember-nativescript

features:
  - title: Native views, Ember templates
    details: Every NativeScript view is a tag. Glimmer builds, updates and tears down the native tree through Ember 7.4's public renderComponent.
  - title: Screens or routes, your choice
    details: Open screens with a navigator, as in NativeScript-Vue, or boot a full Ember Application and let the router push a native screen per route. Same views, same back, same tests.
    link: /guide/two-ways
  - title: Typed to the last attribute
    details: Glint checks every tag, attribute and event against @nativescript/core's own classes, and {{bind}} checks the field you bind.
  - title: Screens, modals and tabs
    details: A navigator kept in sync with Android's back button and iOS's swipe, modals that resolve with a result, and a frame per tab.
  - title: Lists that recycle
    details: NativeList drives ListView from Ember. Cells update in place as they scroll, with several kinds of rows.
  - title: Services, as in any Ember app
    details: '@service and getOwner work: services are lazy singletons, registered by name or found with import.meta.glob.'
  - title: Tests without a phone
    details: startApp runs your screens in Node on fake views. Tap, type, open a row, go back, and read the screen as XML.
  - title: And in a browser
    details: The same screens on HTML elements, each at its own URL, with the browser's back button as back. For links, demos and previews. Experimental.
    link: /guide/web
---

## Hello, native

```gts
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { bind, type Navigator } from 'ember-nativescript';

import About from './About.gts';

export default class Home extends Component<{ Args: { nav: Navigator } }> {
  @tracked name = 'Ember';

  about = () => this.args.nav.navigate(About, { args: { name: this.name } });

  <template>
    <actionBar title='Hello' />
    <stackLayout padding='16'>
      <label text='Hello, {{this.name}}' class='title' />
      <textField hint='Your name' {{bind this 'name'}} />
      <button {{on 'tap' this.about}}>About</button>
    </stackLayout>
  </template>
}
```

```bash
ns create my-app --template ember-nativescript-template
```

::: warning Early
ember-nativescript is at 0.3. It runs on iOS, on the simulator and on an iPhone. Android and release builds haven't
run yet. See [Status and known gaps](/guide/status).
:::
