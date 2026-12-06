// The to-do's id is the model: the screen reads the to-do from the service, so it shows changes made anywhere.
import Route from '@ember/routing/route';

export default class TodoRoute extends Route {
  model({ id }: { id: string }): { id: number } {
    return { id: Number(id) };
  }
}
