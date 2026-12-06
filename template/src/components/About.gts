import type { TOC } from '@ember/component/template-only';
import { on } from '@ember/modifier';
import type { Navigator } from 'ember-nativescript';

<template>
  <actionBar title='About'>
    <navigationButton text='Back' {{on 'tap' @nav.back}} />
  </actionBar>
  <stackLayout class='home'>
    <label textWrap='true'>{{@name}}, this screen is a Glimmer component rendering native views.</label>
  </stackLayout>
</template> satisfies TOC<{ Args: { name: string; nav: Navigator } }>;
