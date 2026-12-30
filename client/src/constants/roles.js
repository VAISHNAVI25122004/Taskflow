export const ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  PROJECT_MANAGER: 'PROJECT_MANAGER',
  TEAM_MEMBER: 'TEAM_MEMBER',
});

export const ROLE_LABELS = Object.freeze({
  [ROLES.ADMIN]: 'Admin',
  [ROLES.PROJECT_MANAGER]: 'Project Manager',
  [ROLES.TEAM_MEMBER]: 'Team Member',
});

export const ROLE_BADGE_CLASSES = Object.freeze({
  [ROLES.ADMIN]: 'bg-rose-50 text-rose-700 ring-rose-200',
  [ROLES.PROJECT_MANAGER]: 'bg-amber-50 text-amber-700 ring-amber-200',
  [ROLES.TEAM_MEMBER]: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
});
