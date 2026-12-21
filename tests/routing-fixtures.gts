// An app on the routing tree, for tests/routing-*.test.ts: stacks in stacks, tabs with stacks, a layout in a tab,
// dynamic segments that count their fetches, a modal route, query params, a redirect, an abort, and a layout that
// forgot its <Stack />.
import Component from '@glimmer/component';
import type { TOC } from '@ember/component/template-only';
import { on } from '@ember/modifier';
import { tracked } from '@glimmer/tracking';
import Controller from '@ember/controller';
import Route from '@ember/routing/route';
import EmberRouter from '@ember/routing/router';
import type RouterService from '@ember/routing/router-service';
import type Transition from '@ember/routing/transition';
import Service, { service } from '@ember/service';

import { fn, hash } from '@ember/helper';

import Link, { link } from '../components/routing/Link.gts';
import Stack from '../components/routing/Stack.gts';
import Tabs, { type TabSpec } from '../components/routing/Tabs.gts';
import type { EntryNavigation } from '../src/routing/controller.ts';

/** What the routing tree passes a route's template. */
interface Page<Model = unknown> {
  Args: { model: Model; query: Record<string, string | undefined>; nav: EntryNavigation; controller?: unknown };
}

export class Router extends EmberRouter {
  location = 'none';
  rootURL = '/';
}

Router.map(function () {
  this.route('todos', function () {
    this.route('todo', { path: ':todo_id' }, function () {
      this.route('edit');
    });
  });
  this.route('projects', function () {
    this.route('project', { path: ':project_id' }, function () {
      this.route('task', { path: 'tasks/:task_id' });
    });
  });
  this.route('app', function () {
    this.route('feed', function () {
      this.route('post', { path: 'posts/:post_id' });
    });
    this.route('settings');
    this.route('team', function () {
      this.route('member', { path: ':member_id' });
    });
  });
  this.route('compose');
  this.route('search');
  this.route('guarded');
  this.route('blocked');
  this.route('failing');
  this.route('broken', function () {
    this.route('child');
  });
});

export interface Item {
  type: string;
  id: string;
  title: string;
}

/** The app's data: counts each fetch, by type, to check a back doesn't fetch again. */
export class Store extends Service {
  fetches: Record<string, number> = {};
  @tracked feedTitle = 'Feed';
  /** Tabs ReactiveAppTemplate leaves out. */
  @tracked hiddenTabs: string[] = [];

  find(type: string, id: string): Item {
    this.fetches[type] = (this.fetches[type] ?? 0) + 1;
    return { type, id, title: `${type} ${id}` };
  }

  count(type: string): number {
    return this.fetches[type] ?? 0;
  }
}

class Find extends Route {
  @service declare store: Store;
}

export class TodosIndexRoute extends Find {
  model(): Item[] {
    this.store.find('todos', 'all');
    return ['1', '2', '3'].map((id) => ({ type: 'todo', id, title: `todo ${id}` }));
  }
}

export class TodoRoute extends Find {
  model({ todo_id }: { todo_id: string }): Item {
    return this.store.find('todo', todo_id);
  }
}

export class TodoIndexRoute extends Route {
  model(): unknown {
    return this.modelFor('todos.todo');
  }
}

export class TodoEditRoute extends Route {
  model(): unknown {
    return this.modelFor('todos.todo');
  }
}

export class TodoIndexController extends Controller {
  queryParams = ['tab'];
  @tracked tab: string | null = null;
}

export class ProjectRoute extends Find {
  model({ project_id }: { project_id: string }): Item {
    return this.store.find('project', project_id);
  }
}

export class ProjectIndexRoute extends Route {
  model(): unknown {
    return this.modelFor('projects.project');
  }
}

export class TaskRoute extends Find {
  model({ task_id }: { task_id: string }): Item {
    return this.store.find('task', task_id);
  }
}

export class PostRoute extends Find {
  model({ post_id }: { post_id: string }): Item {
    return this.store.find('post', post_id);
  }
}

export class MemberRoute extends Find {
  model({ member_id }: { member_id: string }): Item {
    return this.store.find('member', member_id);
  }
}

// /app has no page of its own: it opens the first tab.
export class AppIndexRoute extends Route {
  @service declare router: RouterService;

  beforeModel(): void {
    this.router.replaceWith('app.feed');
  }
}

export class ComposeRoute extends Route {
  presentation = 'modal';
}

export class SearchController extends Controller {
  queryParams = ['q'];
  @tracked q: string | null = null;
}

export class GuardedRoute extends Route {
  @service declare router: RouterService;

  beforeModel(): void {
    this.router.transitionTo('todos');
  }
}

export class FailingRoute extends Route {
  model(): never {
    throw new Error('The server is down');
  }
}

export class BlockedRoute extends Route {
  beforeModel(transition: Transition): void {
    transition.abort();
  }
}

const Back: TOC<{ Args: { nav: EntryNavigation } }> = <template>
  <button id='back' {{on 'tap' @nav.back}}>Back</button>
</template>;

export const IndexTemplate: TOC<Page<Item>> = <template>
  <actionBar title='Home' />
  <stackLayout>
    <label id='title' text='Home' />
    <Back @nav={{@nav}} />
  </stackLayout>
</template>;

export const TodosTemplate: TOC<Page<Item>> = <template>
  <actionBar title='Todos' />
  <label id='title' text='Todos' />
</template>;

export const TodoTemplate: TOC<Page<Item>> = <template>
  <actionBar title={{@model.title}} />
  <stackLayout>
    <label id='title' text={{@model.title}} />
    <label id='tab' text={{@query.tab}} />
    <Back @nav={{@nav}} />
  </stackLayout>
</template>;

export const TodoEditTemplate: TOC<Page<Item>> = <template>
  <actionBar title='Edit' />
  <label id='title' text='Edit {{@model.title}}' />
</template>;

export const ProjectsTemplate: TOC<Page<Item>> = <template>
  <actionBar title='Projects' />
  <label id='title' text='Projects' />
</template>;

// A layout: its child routes go in its own stack.
export const ProjectTemplate: TOC<Page<Item>> = <template>
  <actionBar title={{@model.title}} />
  <Stack id='project-stack' />
</template>;

export const ProjectIndexTemplate: TOC<Page<Item>> = <template>
  <actionBar title={{@model.title}} />
  <stackLayout>
    <label id='title' text='Project {{@model.id}}' />
    <Back @nav={{@nav}} />
  </stackLayout>
</template>;

export const TaskTemplate: TOC<Page<Item>> = <template>
  <actionBar title={{@model.title}} />
  <label id='title' text={{@model.title}} />
</template>;

export const TABS: TabSpec[] = [
  { route: 'app.feed', title: 'Feed' },
  { route: 'app.settings', title: 'Settings' },
  { route: 'app.team', title: 'Team' },
];

export const AppTemplate: TOC<Page<Item>> = <template>
  <actionBar title='App' />
  <Tabs @tabs={{TABS}} />
</template>;

export const NoBackAppTemplate: TOC<Page<Item>> = <template>
  <actionBar title='App' />
  <Tabs @tabs={{TABS}} @backBehavior='none' />
</template>;

export class ReactiveAppTemplate extends Component<{ Args: Page<Item>['Args'] }> {
  @service declare store: Store;

  get tabs(): TabSpec[] {
    const tabs = [
      { route: 'app.feed', title: this.store.feedTitle },
      { route: 'app.settings', title: 'Settings' },
      { route: 'app.team', title: 'Team' },
    ];
    return tabs.filter((tab) => !this.store.hiddenTabs.includes(tab.route));
  }

  <template>
    <actionBar title='App' />
    <Tabs @tabs={{this.tabs}} />
  </template>
}

export const OutletTemplate = <template>{{outlet}}</template>;
export const DoubleStackTemplate = <template><Stack /><Stack /></template>;

export const FeedTemplate: TOC<Page<Item>> = <template>
  <actionBar title='Feed' />
  <label id='title' text='Feed' />
</template>;

export const PostTemplate: TOC<Page<Item>> = <template>
  <actionBar title={{@model.title}} />
  <label id='title' text={{@model.title}} />
</template>;

export const SettingsTemplate: TOC<Page<Item>> = <template>
  <actionBar title='Settings' />
  <label id='title' text='Settings' />
</template>;

// A layout inside a tab: the team tab's page holds a stack of its own.
export const TeamTemplate: TOC<Page<Item>> = <template>
  <actionBar title='Team' />
  <Stack />
</template>;

export const TeamIndexTemplate: TOC<Page<Item>> = <template>
  <actionBar title='Members' />
  <label id='title' text='Members' />
</template>;

export const MemberTemplate: TOC<Page<Item>> = <template>
  <actionBar title={{@model.title}} />
  <label id='title' text={{@model.title}} />
</template>;

export const ComposeTemplate: TOC<Page<Item>> = <template><label id='title' text='Compose' /></template>;

export const SearchTemplate: TOC<Page<Item>> = <template>
  <actionBar title='Search' />
  <stackLayout>
    <label id='title' text='Search' />
    <label id='q' text={{@query.q}} />
  </stackLayout>
</template>;

// A layout that forgot its <Stack />.
export const BrokenTemplate = <template><label id='title' text='Broken' /></template>;

export const BrokenChildTemplate = <template><label id='title' text='Child' /></template>;

export const LoadingTemplate = <template><label id='loading' text='Loading…' /></template>;

export const modules = {
  './router.ts': { default: Router },
  './services/store.ts': { default: Store },
  './routes/todos/index.ts': { default: TodosIndexRoute },
  './routes/todos/todo.ts': { default: TodoRoute },
  './routes/todos/todo/index.ts': { default: TodoIndexRoute },
  './routes/todos/todo/edit.ts': { default: TodoEditRoute },
  './controllers/todos/todo/index.ts': { default: TodoIndexController },
  './routes/projects/project.ts': { default: ProjectRoute },
  './routes/projects/project/index.ts': { default: ProjectIndexRoute },
  './routes/projects/project/task.ts': { default: TaskRoute },
  './routes/app/feed/post.ts': { default: PostRoute },
  './routes/app/team/member.ts': { default: MemberRoute },
  './routes/app/index.ts': { default: AppIndexRoute },
  './routes/compose.ts': { default: ComposeRoute },
  './controllers/search.ts': { default: SearchController },
  './routes/guarded.ts': { default: GuardedRoute },
  './routes/blocked.ts': { default: BlockedRoute },
  './routes/failing.ts': { default: FailingRoute },
  './templates/index.gts': { default: IndexTemplate },
  './templates/todos/index.gts': { default: TodosTemplate },
  './templates/todos/todo/index.gts': { default: TodoTemplate },
  './templates/todos/todo/edit.gts': { default: TodoEditTemplate },
  './templates/projects/index.gts': { default: ProjectsTemplate },
  './templates/projects/project.gts': { default: ProjectTemplate },
  './templates/projects/project/index.gts': { default: ProjectIndexTemplate },
  './templates/projects/project/task.gts': { default: TaskTemplate },
  './templates/app.gts': { default: AppTemplate },
  './templates/app/feed/index.gts': { default: FeedTemplate },
  './templates/app/feed/post.gts': { default: PostTemplate },
  './templates/app/settings.gts': { default: SettingsTemplate },
  './templates/app/team.gts': { default: TeamTemplate },
  './templates/app/team/index.gts': { default: TeamIndexTemplate },
  './templates/app/team/member.gts': { default: MemberTemplate },
  './templates/compose.gts': { default: ComposeTemplate },
  './templates/search.gts': { default: SearchTemplate },
  './templates/broken.gts': { default: BrokenTemplate },
  './templates/broken/child.gts': { default: BrokenChildTemplate },
  './templates/loading.gts': { default: LoadingTemplate },
};

export const store = (app: { owner: { lookup(name: string): unknown } }): Store =>
  app.owner.lookup('service:store') as Store;

// Links (tests/routing-link.test.ts): a todo's page with a link of each kind.
export const TodoLinksTemplate: TOC<Page<Item>> = <template>
  <actionBar title={{@model.title}} />
  <stackLayout>
    <label id='title' text={{@model.title}} />
    <button id='to-todos' {{link 'todos'}}>Todos</button>
    <button id='to-home' {{link 'index'}}>Home</button>
    <button id='to-next' {{link 'todos.todo' '2'}}>Todo 2</button>
    <button id='push-same' {{link 'todos.todo' @model.id push=true}}>Again</button>
    <button id='push-1' {{link 'todos.todo' '1' push=true}}>Todo 1, pushed</button>
    <button id='replace-3' {{link 'todos.todo' '3' replace=true}}>Todo 3 instead</button>
    <button id='tab-a' {{link 'todos.todo' @model.id query=(hash tab='a')}}>Tab a</button>
    <Link id='self' @route='todos.todo' @model={{@model.id}} as |active|>
      <label id='self-active' text={{if active 'active' 'inactive'}} />
    </Link>
  </stackLayout>
</template>;

// A post's page in the feed tab, with links into the other tabs.
export const PostLinksTemplate: TOC<Page<Item>> = <template>
  <actionBar title={{@model.title}} />
  <stackLayout>
    <label id='title' text={{@model.title}} />
    <button id='to-settings' {{link 'app.settings'}}>Settings</button>
    <button id='to-self' {{link 'app.feed.post' @model.id}}>This post</button>
    <button id='to-member' {{link 'app.team.member' '9'}}>Member 9</button>
    <button id='push-post' {{on 'tap' (fn @nav.push 'app.feed.post' '5')}}>Post 5</button>
  </stackLayout>
</template>;

// Error substates (tests/routing-error.test.ts): the error is the page's @model, as in Ember.
export const ErrorTemplate: TOC<{ Args: { model: Error; nav: EntryNavigation } }> = <template>
  <actionBar title='Error' />
  <stackLayout>
    <label id='title' text={{@model.message}} />
    <Back @nav={{@nav}} />
  </stackLayout>
</template>;
