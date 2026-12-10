import Route from '@ember/routing/route';

export default class NewCardIndexRoute extends Route {
  model() {
    return this.modelFor('new-card');
  }
}
