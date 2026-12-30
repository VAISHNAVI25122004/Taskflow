import { Notification } from '../models/Notification.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { syncDeadlineNotificationsForUser } from '../services/notificationService.js';

function formatNotification(doc) {
  return {
    id: doc._id.toString(),
    type: doc.type,
    message: doc.message,
    isRead: Boolean(doc.isRead),
    relatedProject: doc.relatedProject?._id
      ? { id: doc.relatedProject._id.toString(), title: doc.relatedProject.title }
      : doc.relatedProject
      ? { id: doc.relatedProject.toString() }
      : null,
    relatedTask: doc.relatedTask?._id
      ? { id: doc.relatedTask._id.toString(), title: doc.relatedTask.title }
      : doc.relatedTask
      ? { id: doc.relatedTask.toString() }
      : null,
    createdAt: doc.createdAt,
  };
}

export const listNotifications = asyncHandler(async (req, res) => {
  // Keep deadline/overdue reminders fresh & deduplicated without background cron jobs.
  await syncDeadlineNotificationsForUser(req.user);

  const unreadOnly = String(req.query.unreadOnly || '').toLowerCase() === 'true';
  const parsedLimit = req.query.limit ? Number(req.query.limit) : 30;
  const limit = Number.isInteger(parsedLimit) && parsedLimit >= 1 && parsedLimit <= 100 ? parsedLimit : 30;

  const filter = { recipient: req.user._id };
  if (unreadOnly) filter.isRead = false;

  const [rows, unreadCount] = await Promise.all([
    Notification.find(filter)
      .populate('relatedProject', 'title')
      .populate('relatedTask', 'title')
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean(),
    Notification.countDocuments({ recipient: req.user._id, isRead: false }),
  ]);

  res.status(200).json({
    success: true,
    unreadCount,
    notifications: rows.map(formatNotification),
  });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const updated = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { $set: { isRead: true } },
    { returnDocument: 'after' }
  )
    .populate('relatedProject', 'title')
    .populate('relatedTask', 'title');

  if (!updated) {
    throw ApiError.notFound('Notification not found.');
  }

  const unreadCount = await Notification.countDocuments({
    recipient: req.user._id,
    isRead: false,
  });

  res.status(200).json({
    success: true,
    unreadCount,
    notification: formatNotification(updated),
  });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user._id, isRead: false },
    { $set: { isRead: true } }
  );

  res.status(200).json({
    success: true,
    unreadCount: 0,
    message: 'All notifications marked as read.',
  });
});

export const deleteNotification = asyncHandler(async (req, res) => {
  const deleted = await Notification.deleteOne({
    _id: req.params.id,
    recipient: req.user._id,
  });

  if (!deleted.deletedCount) {
    throw ApiError.notFound('Notification not found.');
  }

  const unreadCount = await Notification.countDocuments({
    recipient: req.user._id,
    isRead: false,
  });

  res.status(200).json({
    success: true,
    unreadCount,
    message: 'Notification removed.',
  });
});
