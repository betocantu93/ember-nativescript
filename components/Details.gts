import type { TOC } from '@ember/component/template-only';
import { on } from '@ember/modifier';

import type { Navigator } from '../src/navigator.ts';

interface Signature {
  Args: { title: string; nav: Navigator };
}

<template>
  <actionBar title={{@title}}>
    <navigationButton text='Back' {{on 'tap' @nav.back}} />
  </actionBar>
  <stackLayout id='details' class='card'>
    <label id='details-title' class='h1'>{{@title}}</label>
    <label id='depth'>Screen {{@nav.depth}}</label>
    <button id='back' {{on 'tap' @nav.back}}>Back</button>
  </stackLayout>
</template> satisfies TOC<Signature>;
