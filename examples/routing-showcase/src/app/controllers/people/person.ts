// ?tab=activity: each person entry keeps its own tab, as it keeps its own model.
import Controller from '@ember/controller';

export default class PersonController extends Controller {
  queryParams = ['tab'];
  tab: string | null = null;
}
