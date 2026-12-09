// A layout inside a tab: a project's page holds <Tabs> of its own, Board and Files, each with its stack. Two projects
// open one over the other (project 3, then project 4 from its "related" list) each keep their own.
import { Tabs, type TabSpec } from 'ember-nativescript/routing';

const TABS: TabSpec[] = [
  { route: 'main.projects.project.board', title: 'Board' },
  { route: 'main.projects.project.files', title: 'Files' },
];

<template><Tabs class='inner-tabs' @tabs={{TABS}} /></template>
