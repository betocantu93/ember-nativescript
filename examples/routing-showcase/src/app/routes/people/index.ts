import Route from '@ember/routing/route';

import { PEOPLE } from '../../data.ts';

export default class PeopleRoute extends Route {
  model() {
    return PEOPLE;
  }
}
