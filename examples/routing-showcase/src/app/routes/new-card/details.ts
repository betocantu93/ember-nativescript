import Route from '@ember/routing/route';

export default class NewCardDetailsRoute extends Route {
  model() {
    return this.modelFor('new-card');
  }
}
