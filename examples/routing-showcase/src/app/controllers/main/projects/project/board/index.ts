// The board's filter is a query param: each board entry (project 3's, project 4's) keeps its own.
import Controller from '@ember/controller';

export default class BoardController extends Controller {
  queryParams = ['column'];
  column: string | null = null;
}
