import { Notification } from '../models/Notification.js';
import { Project } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { NOTIFICATION_TYPES, ROLES, TASK_STATUSES } from '../constants/enums.js';

export async function createNotification({
  recipient,
  type = NOTIFICATION_TYPES.GENERAL,
  message,
  relatedProject = null,
  relatedTask = null,
}) {
  if (!recipient || !message) return null;
  try {
    return await Notification.create({
      recipient,
      type,
      message: String(message).slice(0, 500),
      relatedProject,
      relatedTask,
      isRead: false,
    });
  } catch (error) {
    console.error(`[notifications] Failed to create notification: ${error.message}`);
    return null;
  }
}

export async function createBulkNotifications(items = []) {
  if (!items.length) return [];
  const valid = items.filter((item) => item?.recipient && item?.message);
  if (!valid.length) return [];

  try {
    return await Notification.insertMany(
      valid.map((item) => ({
        recipient: item.recipient,
        type: item.type || NOTIFICATION_TYPES.GENERAL,
        message: String(item.message).slice(0, 500),
        relatedProject: item.relatedProject || null,
        relatedTask: item.relatedTask || null,
        isRead: false,
      })),
      { ordered: false }
    );
  } catch (error) {
    console.error(`[notifications] Bulk insert failed: ${error.message}`);
    return [];
  }
}

/**
 * Generates deduplicated deadline/overdue notifications for a user's assigned tasks
 * due within 48 hours or already overdue (checked at most once per task per 24h).
 */
export async function syncDeadlineNotificationsForUser(user) {
  try {
    const projectFilter =
      user.globalRole === ROLES.ADMIN
        ? {}
        : { $or: [{ owner: user._id }, { 'members.user': user._id }] };

    const projectIds = await Project.find(projectFilter).distinct('_id');
    if (!projectIds.length) return;

    const now = new Date();
    const soonWindow = new Date(now.getTime() + 48 * 60 * 60 * 1000);
    const dedupeSince = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const tasks = await Task.find({
      project: { $in: projectIds },
      assignedUsers: user._id,
      status: { $ne: TASK_STATUSES.DONE },
      dueDate: { $ne: null, $lte: soonWindow },
    })
      .select('title project dueDate')
      .limit(20)
      .lean();

    if (!tasks.length) return;

    const existingTaskIds = await Notification.find({
      recipient: user._id,
      type: NOTIFICATION_TYPES.DEADLINE_APPROACHING,
      relatedTask: { $in: tasks.map((t) => t._id) },
      createdAt: { $gte: dedupeSince },
    }).distinct('relatedTask');

    const existingSet = new Set(existingTaskIds.map((id) => id.toString()));

    const toInsert = tasks
      .filter((task) => !existingSet.has(task._id.toString()))
      .map((task) => {
        const isOverdue = new Date(task.dueDate) < now;
        const message = isOverdue
          ? `Overdue task: "${task.title}" has passed its due date.`
          : `Upcoming deadline: "${task.title}" is due within 48 hours.`;

        return {
          recipient: user._id,
          type: NOTIFICATION_TYPES.DEADLINE_APPROACHING,
          message,
          relatedProject: task.project,
          relatedTask: task._id,
        };
      });

    if (toInsert.length) {
      await createBulkNotifications(toInsert);
    }
  } catch (error) {
    console.error(`[notifications] Deadline sync failed: ${error.message}`);
  }
}
