// The showcase's data: a few projects, their cards and files, people and messages. In memory, as a server would send.

export interface Person {
  id: string;
  name: string;
  role: string;
  initials: string;
  colleagues: string[];
  activity: string[];
}

export interface Card {
  id: string;
  projectId: string;
  title: string;
  column: 'To do' | 'Doing' | 'Done';
  assignee: string;
  notes: string;
}

export interface Project {
  id: string;
  name: string;
  emoji: string;
  related: string[];
}

export interface FileItem {
  id: string;
  projectId: string;
  name: string;
  size: string;
}

export interface Message {
  id: string;
  from: string;
  subject: string;
  body: string;
  unread: boolean;
  projectId?: string;
  cardId?: string;
}

export const PEOPLE: Person[] = [
  {
    id: '1',
    name: 'Ana Garza',
    role: 'Product',
    initials: 'AG',
    colleagues: ['2', '3'],
    activity: ['Moved “Pricing page” to Doing', 'Commented on “Onboarding flow”', 'Created Design system'],
  },
  {
    id: '2',
    name: 'Diego Treviño',
    role: 'iOS',
    initials: 'DT',
    colleagues: ['1', '4'],
    activity: ['Shipped build 2.3 to TestFlight', 'Closed “Crash on launch”'],
  },
  {
    id: '3',
    name: 'Mariana Lozano',
    role: 'Design',
    initials: 'ML',
    colleagues: ['1'],
    activity: ['Uploaded tokens.json', 'Renamed “Colors” to “Palette”'],
  },
  {
    id: '4',
    name: 'Luis Salinas',
    role: 'Backend',
    initials: 'LS',
    colleagues: ['2'],
    activity: ['Deployed the billing API', 'Rotated the API keys'],
  },
];

export const PROJECTS: Project[] = [
  { id: '1', name: 'Website relaunch', emoji: '🌐', related: ['4'] },
  { id: '2', name: 'Mobile app', emoji: '📱', related: ['3', '4'] },
  { id: '3', name: 'EmberConf talk', emoji: '🎤', related: ['4', '2'] },
  { id: '4', name: 'Design system', emoji: '🎨', related: ['1', '3'] },
];

const TITLES = [
  ['Landing page', 'Pricing page', 'SEO audit', 'Launch post'],
  ['Crash on launch', 'Push notifications', 'Dark mode', 'App Store screenshots'],
  ['Outline', 'Slides', 'Live demo', 'Rehearsal'],
  ['Palette', 'Typography', 'Buttons', 'Docs site'],
];
const COLUMNS: Card['column'][] = ['To do', 'Doing', 'Done', 'To do'];

// Project p has cards (p - 1) * 4 + 1 … + 4: project 3 has cards 9 to 12.
export const CARDS: Card[] = PROJECTS.flatMap((project, p) =>
  TITLES[p]!.map((title, i) => ({
    id: String(p * 4 + i + 1),
    projectId: project.id,
    title,
    column: COLUMNS[i]!,
    assignee: PEOPLE[(p + i) % PEOPLE.length]!.id,
    notes: `Part of ${project.name}.`,
  })),
);

export const FILES: FileItem[] = PROJECTS.flatMap((project) =>
  ['brief.pdf', 'notes.md', 'mockups.fig'].map((name, i) => ({
    id: `${project.id}-${i + 1}`,
    projectId: project.id,
    name,
    size: ['240 KB', '12 KB', '8.1 MB'][i]!,
  })),
);

export const MESSAGES: Message[] = [
  {
    id: '1',
    from: '1',
    subject: 'Slides for the talk',
    body: 'Can you look at the live demo card before Friday?',
    unread: true,
    projectId: '3',
    cardId: '11',
  },
  { id: '2', from: '2', subject: 'Build 2.3', body: 'TestFlight is up. Dark mode is in.', unread: true },
  { id: '3', from: '3', subject: 'New palette', body: 'Tokens are in the design system project.', unread: false },
  { id: '4', from: '4', subject: 'Billing API', body: 'Deployed. The invoices page reads from it now.', unread: false },
];
