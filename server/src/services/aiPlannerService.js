import { env } from '../config/env.js';
import { createAnthropicClient } from '../config/anthropic.js';
import { generateLivePlan } from './aiPlannerLive.js';
import {
  PRODUCTION_STAGES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../constants/enums.js';

function goalLabel(goal) {
  const clean = String(goal || '').trim().replace(/\s+/g, ' ');
  return clean.length > 48 ? `${clean.slice(0, 45).trim()}...` : clean;
}

function getMemberIds(project, members = []) {
  const ids = new Set();
  const ownerId = project?.owner?._id
    ? project.owner._id.toString()
    : project?.owner?.toString();
  if (ownerId) ids.add(ownerId);

  for (const member of members) {
    const id = member?.id
      ? member.id.toString()
      : member?._id
      ? member._id.toString()
      : member?.user?._id
      ? member.user._id.toString()
      : member?.user?.toString();
    if (id && /^[a-fA-F0-9]{24}$/.test(id)) ids.add(id);
  }

  for (const entry of project?.members || []) {
    const id = entry?.user?._id
      ? entry.user._id.toString()
      : entry?.user?.toString();
    if (id && /^[a-fA-F0-9]{24}$/.test(id)) ids.add(id);
  }

  return [...ids];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const FALLBACK_WINDOW_DAYS = 28;
const MOCK_STAGE_RATIOS = Object.freeze({
  [PRODUCTION_STAGES.PRE_PRODUCTION]: 0.25,
  [PRODUCTION_STAGES.PRODUCTION]: 0.55,
  [PRODUCTION_STAGES.POST_PRODUCTION]: 0.85,
  [PRODUCTION_STAGES.DISTRIBUTION]: 1.0,
});

function mockDueDate(stage, startDate, deadline, now = Date.now()) {
  const rawStart = startDate ? new Date(startDate).getTime() : NaN;
  const fallbackNow = now instanceof Date ? now.getTime() : Number(now);
  const startMs = Number.isFinite(rawStart) ? rawStart : (Number.isFinite(fallbackNow) ? fallbackNow : Date.now());
  const rawEnd = deadline ? new Date(deadline).getTime() : NaN;
  const endMs = Number.isFinite(rawEnd) && rawEnd > startMs
    ? rawEnd
    : startMs + FALLBACK_WINDOW_DAYS * DAY_MS;
  const ratio = MOCK_STAGE_RATIOS[stage] ?? 1.0;
  const due = new Date(Math.round(startMs + (endMs - startMs) * ratio));
  due.setUTCHours(0, 0, 0, 0);
  return due.toISOString().slice(0, 10);
}

function createMockPlan(goal, assigneeIds, project = null, now = Date.now()) {
  const label = goalLabel(goal);
  const stages = [
    PRODUCTION_STAGES.PRE_PRODUCTION,
    PRODUCTION_STAGES.PRODUCTION,
    PRODUCTION_STAGES.POST_PRODUCTION,
    PRODUCTION_STAGES.DISTRIBUTION,
  ];
  const priorities = [
    TASK_PRIORITIES.HIGH,
    TASK_PRIORITIES.MEDIUM,
  ];
  const taskNames = [
    'Define scope and success criteria',
    'Identify stakeholders and approval owners',
    'Create the first production checklist',
    'Coordinate execution milestones',
    'Review work-in-progress and risks',
    'Complete quality assurance review',
    'Prepare final release checklist',
    'Schedule delivery and follow-up',
  ];

  return {
    goal: label,
    tasks: taskNames.map((title, index) => {
      const stage = stages[Math.floor(index / 2)];
      const assigneeId = assigneeIds[index % assigneeIds.length];
      return {
        title: `${label}: ${title}`,
        description: `Draft task generated for the project goal: ${label}.`,
        stage,
        priority: priorities[index % priorities.length],
        status: TASK_STATUSES.TODO,
        dueDate: mockDueDate(stage, project?.startDate, project?.deadline, now),
        assigneeIds: assigneeId ? [assigneeId] : [],
      };
    }),
  };
}

export async function generatePlan({ goal, project, members = [] }) {
  if (env.aiPlannerMode !== 'live') {
    const assigneeIds = getMemberIds(project, members);
    return createMockPlan(goal, assigneeIds, project);
  }

  // live branch
  return generateLivePlan({
    goal,
    project,
    members,
    client: createAnthropicClient(),
    model: env.anthropicModel,
    timeoutMs: env.aiPlannerTimeoutMs,
  });
}
