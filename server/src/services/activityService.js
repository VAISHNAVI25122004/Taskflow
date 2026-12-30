import { Activity } from '../models/Activity.js';
import { ACTIVITY_ENTITY_TYPES } from '../constants/enums.js';

export const ACTIVITY_ACTIONS = Object.freeze({
  PROJECT_CREATED: 'PROJECT_CREATED',
  PROJECT_UPDATED: 'PROJECT_UPDATED',
  PROJECT_STATUS_CHANGED: 'PROJECT_STATUS_CHANGED',
  MEMBER_ADDED: 'MEMBER_ADDED',
  MEMBER_ROLE_UPDATED: 'MEMBER_ROLE_UPDATED',
  MEMBER_REMOVED: 'MEMBER_REMOVED',
  TASK_CREATED: 'TASK_CREATED',
  TASK_UPDATED: 'TASK_UPDATED',
  TASK_ASSIGNED: 'TASK_ASSIGNED',
  TASK_PRIORITY_CHANGED: 'TASK_PRIORITY_CHANGED',
  TASK_STATUS_CHANGED: 'TASK_STATUS_CHANGED',
  TASK_COMPLETED: 'TASK_COMPLETED',
  TASK_DELETED: 'TASK_DELETED',
  COMMENT_ADDED: 'COMMENT_ADDED',
  COMMENT_UPDATED: 'COMMENT_UPDATED',
  COMMENT_DELETED: 'COMMENT_DELETED',
});

const STATUS_LABELS = Object.freeze({
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  IN_REVIEW: 'In Review',
  DONE: 'Done',
  PLANNING: 'Planning',
  ACTIVE: 'Active',
  ON_HOLD: 'On Hold',
  COMPLETED: 'Completed',
  ARCHIVED: 'Archived',
});

const PRIORITY_LABELS = Object.freeze({
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
});

const ROLE_LABELS = Object.freeze({
  ADMIN: 'Admin',
  PROJECT_MANAGER: 'Project Manager',
  TEAM_MEMBER: 'Team Member',
});

function labelStatus(val) {
  return STATUS_LABELS[val] || val || 'Unknown';
}

function labelPriority(val) {
  return PRIORITY_LABELS[val] || val || 'Unknown';
}

function labelRole(val) {
  return ROLE_LABELS[val] || val || 'Member';
}

function formatList(val) {
  if (Array.isArray(val)) {
    return val.length > 0 ? val.join(', ') : 'Unassigned';
  }
  return val ? String(val) : 'Unassigned';
}

export function buildActivitySummary(activity) {
  const actorName = activity.actor?.name || 'Someone';
  const details = activity.details || {};
  const prev = activity.previousValue;
  const next = activity.newValue;
  const taskTitle = details.taskTitle || details.title || 'a task';

  switch (activity.action) {
    case ACTIVITY_ACTIONS.PROJECT_CREATED:
      return `${actorName} created project "${details.title || next?.title || 'Untitled'}".`;
    case ACTIVITY_ACTIONS.PROJECT_UPDATED: {
      const fields = Array.isArray(details.updatedFields) ? details.updatedFields.join(', ') : '';
      return fields
        ? `${actorName} updated project settings (${fields}).`
        : `${actorName} updated the project.`;
    }
    case ACTIVITY_ACTIONS.PROJECT_STATUS_CHANGED:
      return `${actorName} changed project status from ${labelStatus(prev ?? details.from)} to ${labelStatus(next ?? details.to)}.`;
    case ACTIVITY_ACTIONS.MEMBER_ADDED:
      return `${actorName} added ${details.memberName || next?.name || 'a member'} as ${labelRole(details.role ?? next?.role)}.`;
    case ACTIVITY_ACTIONS.MEMBER_ROLE_UPDATED:
      return `${actorName} changed ${details.memberName || 'a member'}'s role from ${labelRole(prev ?? details.from)} to ${labelRole(next ?? details.to)}.`;
    case ACTIVITY_ACTIONS.MEMBER_REMOVED:
      return `${actorName} removed ${details.memberName || prev?.name || 'a member'} from the project.`;
    case ACTIVITY_ACTIONS.TASK_CREATED:
      return `${actorName} created task "${taskTitle}".`;
    case ACTIVITY_ACTIONS.TASK_UPDATED: {
      const fields = Array.isArray(details.updatedFields) ? details.updatedFields.join(', ') : '';
      return fields
        ? `${actorName} updated "${taskTitle}" (${fields}).`
        : `${actorName} updated "${taskTitle}".`;
    }
    case ACTIVITY_ACTIONS.TASK_ASSIGNED:
      return `${actorName} updated assignees on "${taskTitle}" from ${formatList(prev)} to ${formatList(next)}.`;
    case ACTIVITY_ACTIONS.TASK_PRIORITY_CHANGED:
      return `${actorName} changed priority of "${taskTitle}" from ${labelPriority(prev)} to ${labelPriority(next)}.`;
    case ACTIVITY_ACTIONS.TASK_STATUS_CHANGED:
      return `${actorName} moved "${taskTitle}" from ${labelStatus(prev ?? details.from)} to ${labelStatus(next ?? details.to)}.`;
    case ACTIVITY_ACTIONS.TASK_COMPLETED:
      return `${actorName} completed "${taskTitle}" (moved from ${labelStatus(prev ?? details.from)} to Done).`;
    case ACTIVITY_ACTIONS.TASK_DELETED:
      return `${actorName} deleted task "${taskTitle}".`;
    case ACTIVITY_ACTIONS.COMMENT_ADDED:
      return `${actorName} commented on "${taskTitle}".`;
    case ACTIVITY_ACTIONS.COMMENT_UPDATED:
      return `${actorName} edited a comment on "${taskTitle}".`;
    case ACTIVITY_ACTIONS.COMMENT_DELETED:
      return `${actorName} deleted a comment on "${taskTitle}".`;
    default:
      return `${actorName} performed ${String(activity.action).replace(/_/g, ' ').toLowerCase()}.`;
  }
}

export function formatActivity(item) {
  const actorObj = item.actor?._id ? item.actor : null;

  const formatted = {
    id: item._id.toString(),
    project: item.project?.toString(),
    action: item.action,
    entityType: item.entityType,
    entityId: item.entityId?.toString(),
    previousValue: item.previousValue ?? null,
    newValue: item.newValue ?? null,
    details: item.details || {},
    actor: actorObj
      ? {
          id: actorObj._id.toString(),
          name: actorObj.name,
          email: actorObj.email,
          avatar: actorObj.avatar || '',
          globalRole: actorObj.globalRole,
        }
      : null,
    timestamp: item.createdAt,
    createdAt: item.createdAt,
  };

  formatted.summary = buildActivitySummary(formatted);
  return formatted;
}

/**
 * Single centralized entry point for recording domain activity in MongoDB.
 * Controllers call this automatically so activity cannot be spoofed by clients.
 */
export async function recordActivity({
  project,
  actor,
  action,
  entityType,
  entityId,
  previousValue = null,
  newValue = null,
  details = {},
}) {
  try {
    const doc = await Activity.create({
      project,
      actor,
      action,
      entityType,
      entityId,
      previousValue,
      newValue,
      details,
    });
    return doc;
  } catch (error) {
    console.error(`[activity] Failed to record activity "${action}": ${error.message}`);
    return null;
  }
}

export async function getProjectActivities({
  projectId,
  entityType = null,
  action = null,
  page = 1,
  limit = 20,
}) {
  const filter = { project: projectId };

  if (entityType && Object.values(ACTIVITY_ENTITY_TYPES).includes(entityType)) {
    filter.entityType = entityType;
  }

  if (action) {
    filter.action = action;
  }

  const skip = (page - 1) * limit;

  const [rows, total] = await Promise.all([
    Activity.find(filter)
      .populate('actor', 'name email avatar globalRole')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Activity.countDocuments(filter),
  ]);

  return {
    activities: rows.map(formatActivity),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}
