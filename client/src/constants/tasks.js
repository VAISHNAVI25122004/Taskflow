export const TASK_PRIORITIES = Object.freeze({
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  URGENT: 'URGENT',
});

export const TASK_PRIORITY_OPTIONS = Object.freeze([
  { value: TASK_PRIORITIES.LOW, label: 'Low' },
  { value: TASK_PRIORITIES.MEDIUM, label: 'Medium' },
  { value: TASK_PRIORITIES.HIGH, label: 'High' },
  { value: TASK_PRIORITIES.URGENT, label: 'Urgent' },
]);

export const TASK_PRIORITY_LABELS = Object.freeze(
  Object.fromEntries(TASK_PRIORITY_OPTIONS.map((item) => [item.value, item.label]))
);

export const TASK_PRIORITY_BADGE_CLASSES = Object.freeze({
  [TASK_PRIORITIES.LOW]: 'bg-slate-100 text-slate-700 ring-slate-200',
  [TASK_PRIORITIES.MEDIUM]: 'bg-blue-50 text-blue-700 ring-blue-200',
  [TASK_PRIORITIES.HIGH]: 'bg-amber-50 text-amber-700 ring-amber-200',
  [TASK_PRIORITIES.URGENT]: 'bg-rose-50 text-rose-700 ring-rose-200',
});

export const TASK_STATUSES = Object.freeze({
  TODO: 'TODO',
  IN_PROGRESS: 'IN_PROGRESS',
  IN_REVIEW: 'IN_REVIEW',
  DONE: 'DONE',
});

export const TASK_STATUS_OPTIONS = Object.freeze([
  { value: TASK_STATUSES.TODO, label: 'To Do' },
  { value: TASK_STATUSES.IN_PROGRESS, label: 'In Progress' },
  { value: TASK_STATUSES.IN_REVIEW, label: 'In Review' },
  { value: TASK_STATUSES.DONE, label: 'Done' },
]);

export const TASK_STATUS_LABELS = Object.freeze(
  Object.fromEntries(TASK_STATUS_OPTIONS.map((item) => [item.value, item.label]))
);

export const TASK_STATUS_BADGE_CLASSES = Object.freeze({
  [TASK_STATUSES.TODO]: 'bg-slate-100 text-slate-700 ring-slate-200',
  [TASK_STATUSES.IN_PROGRESS]: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  [TASK_STATUSES.IN_REVIEW]: 'bg-amber-50 text-amber-700 ring-amber-200',
  [TASK_STATUSES.DONE]: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
});

export const TASK_SORT_OPTIONS = Object.freeze([
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'deadline', label: 'Due Date (Soonest)' },
  { value: 'priority', label: 'Priority (High → Low)' },
  { value: 'priority_asc', label: 'Priority (Low → High)' },
]);

export const PRODUCTION_STAGES = Object.freeze({
  PRE_PRODUCTION: 'PRE_PRODUCTION',
  PRODUCTION: 'PRODUCTION',
  POST_PRODUCTION: 'POST_PRODUCTION',
  DISTRIBUTION: 'DISTRIBUTION',
});

export const PRODUCTION_STAGE_OPTIONS = Object.freeze([
  { value: PRODUCTION_STAGES.PRE_PRODUCTION, label: 'Pre-production' },
  { value: PRODUCTION_STAGES.PRODUCTION, label: 'Production' },
  { value: PRODUCTION_STAGES.POST_PRODUCTION, label: 'Post-production' },
  { value: PRODUCTION_STAGES.DISTRIBUTION, label: 'Distribution' },
]);

export const PRODUCTION_STAGE_LABELS = Object.freeze(
  Object.fromEntries(PRODUCTION_STAGE_OPTIONS.map((item) => [item.value, item.label]))
);

export const PRODUCTION_STAGE_BADGE_CLASSES = Object.freeze({
  [PRODUCTION_STAGES.PRE_PRODUCTION]: 'bg-sky-50 text-sky-700 ring-sky-200',
  [PRODUCTION_STAGES.PRODUCTION]: 'bg-violet-50 text-violet-700 ring-violet-200',
  [PRODUCTION_STAGES.POST_PRODUCTION]: 'bg-amber-50 text-amber-700 ring-amber-200',
  [PRODUCTION_STAGES.DISTRIBUTION]: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
});
