// The showcase's routes: one map, the same on a phone and in a browser. Which routes are pages, stacks or tabs isn't
// said here: a route whose template renders <Stack /> or <Tabs /> is a layout, the others are pages.
import EmberRouter from '@ember/routing/router';

export default class Router extends EmberRouter {
  location = 'none';
  rootURL = '/';
}

Router.map(function () {
  // The tab bar: templates/main.gts renders <Tabs>, each tab with its own stack.
  this.route('main', { path: '/' }, function () {
    this.route('inbox', function () {
      this.route('message', { path: ':message_id' });
    });
    this.route('projects', function () {
      // A project: templates/main/projects/project.gts renders <Tabs> again (Board, Files), in the Projects tab.
      this.route('project', { path: ':project_id' }, function () {
        this.route('board', function () {
          this.route('card', { path: 'cards/:card_id' });
        });
        this.route('files', function () {
          this.route('file', { path: ':file_id' });
        });
      });
    });
    this.route('settings', function () {
      this.route('billing');
    });
  });

  // Over the tabs, in the root stack: a person (the same route, twice, with its own model and query params each time),
  // the login page, and the new-card wizard, a modal with a stack of its own.
  this.route('people', function () {
    this.route('person', { path: ':person_id' });
  });
  this.route('login');
  this.route('new-card', { path: '/projects/:project_id/new' }, function () {
    this.route('details');
  });
});
