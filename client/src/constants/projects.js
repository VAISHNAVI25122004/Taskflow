import { ROLES } from './roles.js';

export const PROJECT_CATEGORIES = Object.freeze({
  FILM_PRODUCTION: 'FILM_PRODUCTION',
  VIDEO_EDITING: 'VIDEO_EDITING',
  MARKETING_CAMPAIGN: 'MARKETING_CAMPAIGN',
  CONTENT_CREATION: 'CONTENT_CREATION',
  OTT_CONTENT_LAUNCH: 'OTT_CONTENT_LAUNCH',
  GENERAL_BUSINESS: 'GENERAL_BUSINESS',
});

export const PROJECT_CATEGORY_OPTIONS = Object.freeze([
  { value: PROJECT_CATEGORIES.FILM_PRODUCTION, label: 'Film Production' },
  { value: PROJECT_CATEGORIES.VIDEO_EDITING, label: 'Video Editing' },
  { value: PROJECT_CATEGORIES.MARKETING_CAMPAIGN, label: 'Marketing Campaign' },
  { value: PROJECT_CATEGORIES.CONTENT_CREATION, label: 'Content Creation' },
  { value: PROJECT_CATEGORIES.OTT_CONTENT_LAUNCH, label: 'OTT Content Launch' },
  { value: PROJECT_CATEGORIES.GENERAL_BUSINESS, label: 'General Business Projects' },
]);

export const PROJECT_CATEGORY_LABELS = Object.freeze(
  Object.fromEntries(PROJECT_CATEGORY_OPTIONS.map((item) => [item.value, item.label]))
);

export const PROJECT_STATUSES = Object.freeze({
  PLANNING: 'PLANNING',
  ACTIVE: 'ACTIVE',
  ON_HOLD: 'ON_HOLD',
  COMPLETED: 'COMPLETED',
  ARCHIVED: 'ARCHIVED',
});

export const PROJECT_STATUS_OPTIONS = Object.freeze([
  { value: PROJECT_STATUSES.PLANNING, label: 'Planning' },
  { value: PROJECT_STATUSES.ACTIVE, label: 'Active' },
  { value: PROJECT_STATUSES.ON_HOLD, label: 'On Hold' },
  { value: PROJECT_STATUSES.COMPLETED, label: 'Completed' },
  { value: PROJECT_STATUSES.ARCHIVED, label: 'Archived' },
]);

export const PROJECT_STATUS_LABELS = Object.freeze(
  Object.fromEntries(PROJECT_STATUS_OPTIONS.map((item) => [item.value, item.label]))
);

export const PROJECT_STATUS_BADGE_CLASSES = Object.freeze({
  [PROJECT_STATUSES.PLANNING]: 'bg-slate-100 text-slate-700 ring-slate-200',
  [PROJECT_STATUSES.ACTIVE]: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  [PROJECT_STATUSES.ON_HOLD]: 'bg-amber-50 text-amber-700 ring-amber-200',
  [PROJECT_STATUSES.COMPLETED]: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  [PROJECT_STATUSES.ARCHIVED]: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
});

export const PROJECT_MEMBER_ROLE_OPTIONS = Object.freeze([
  { value: ROLES.TEAM_MEMBER, label: 'Team Member' },
  { value: ROLES.PROJECT_MANAGER, label: 'Project Manager' },
]);

export const CATEGORY_GRADIENTS = Object.freeze({
  [PROJECT_CATEGORIES.FILM_PRODUCTION]: 'from-rose-500 to-orange-500',
  [PROJECT_CATEGORIES.VIDEO_EDITING]: 'from-violet-600 to-indigo-600',
  [PROJECT_CATEGORIES.MARKETING_CAMPAIGN]: 'from-amber-500 to-pink-500',
  [PROJECT_CATEGORIES.CONTENT_CREATION]: 'from-cyan-500 to-blue-600',
  [PROJECT_CATEGORIES.OTT_CONTENT_LAUNCH]: 'from-indigo-600 to-purple-700',
  [PROJECT_CATEGORIES.GENERAL_BUSINESS]: 'from-slate-600 to-slate-800',
});

export function formatShortDate(value) {
  if (!value) return 'No deadline';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function toDateInputValue(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}
