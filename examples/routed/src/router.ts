import EmberRouter from '@ember/routing/router';

export default class Router extends EmberRouter {
  location = 'none';
  rootURL = '/';
}

Router.map(function () {
  this.route('todos', function () {
    this.route('todo', { path: ':id' });
  });
});
