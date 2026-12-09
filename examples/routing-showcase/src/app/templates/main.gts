// The tab bar. Each tab keeps a stack of its own: Projects keeps its project open while you look at Inbox.
import { Tabs, type TabSpec } from 'ember-nativescript/routing';

const TABS: TabSpec[] = [
  { route: 'main.inbox', title: 'Inbox' },
  { route: 'main.projects', title: 'Projects' },
  { route: 'main.settings', title: 'Settings' },
];

<template><Tabs @tabs={{TABS}} /></template>
