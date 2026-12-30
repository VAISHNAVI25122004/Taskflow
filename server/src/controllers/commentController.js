import { Comment } from '../models/Comment.js';
import { Task } from '../models/Task.js';
import { Project } from '../models/Project.js';
import { ACTIVITY_ENTITY_TYPES, NOTIFICATION_TYPES, ROLES } from '../constants/enums.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getProjectMemberRole } from '../middleware/projectAuth.js';
import { ApiError } from '../utils/ApiError.js';
import { sanitizeUser } from '../utils/sanitizeUser.js';
import { ACTIVITY_ACTIONS, recordActivity } from '../services/activityService.js';
import { createBulkNotifications } from '../services/notificationService.js';

const AUTHOR_PUBLIC_FIELDS = 'name email globalRole avatar isActive';

function validateCommentContent(body = {}) {
  const content = typeof body.content === 'string' ? body.content.trim() : '';
  if (!content) {
    throw ApiError.badRequest('Comment content cannot be empty.', [
      { field: 'content', message: 'Comment content is required' },
    ]);
  }
  if (content.length > 2000) {
    throw ApiError.badRequest('Comment content cannot exceed 2000 characters.', [
      { field: 'content', message: 'Comment content cannot exceed 2000 characters' },
    ]);
  }
  return content;
}

function previewText(text, max = 120) {
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function formatComment(comment, requester) {
  const authorDoc = comment.author?._id ? comment.author : null;
  const authorId = authorDoc ? authorDoc._id.toString() : comment.author?.toString();
  const isAuthor = authorId === requester._id.toString();
  const isAdmin = requester.globalRole === ROLES.ADMIN;

  const createdMs = new Date(comment.createdAt).getTime();
  const updatedMs = new Date(comment.updatedAt).getTime();
  const isEdited = Number.isFinite(createdMs) && Number.isFinite(updatedMs) && updatedMs - createdMs > 500;

  return {
    id: comment._id.toString(),
    task: comment.task?.toString(),
    content: comment.content,
    author: authorDoc ? sanitizeUser(authorDoc) : { id: authorId },
    isEdited,
    permissions: {
      canEdit: isAuthor,
      canDelete: isAuthor || isAdmin,
    },
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
  };
}

async function resolveCommentAccess(commentId, user) {
  const comment = await Comment.findById(commentId);
  if (!comment) {
    throw ApiError.notFound('Comment not found.');
  }

  const task = await Task.findById(comment.task);
  if (!task) {
    throw ApiError.notFound('Parent task not found.');
  }

  const project = await Project.findById(task.project);
  if (!project) {
    throw ApiError.notFound('Parent project not found.');
  }

  const isAdmin = user.globalRole === ROLES.ADMIN;
  const projectRole = getProjectMemberRole(project, user._id);

  if (!isAdmin && !projectRole) {
    throw ApiError.forbidden('You do not have access to this comment.');
  }

  const isAuthor = comment.author.toString() === user._id.toString();
  return { comment, task, project, isAuthor, isAdmin };
}

export const listTaskComments = asyncHandler(async (req, res) => {
  const comments = await Comment.find({ task: req.task._id })
    .populate('author', AUTHOR_PUBLIC_FIELDS)
    .sort({ createdAt: 1 });

  res.status(200).json({
    success: true,
    count: comments.length,
    comments: comments.map((comment) => formatComment(comment, req.user)),
  });
});

export const createComment = asyncHandler(async (req, res) => {
  const content = validateCommentContent(req.body);

  const comment = await Comment.create({
    task: req.task._id,
    author: req.user._id,
    content,
  });

  await comment.populate('author', AUTHOR_PUBLIC_FIELDS);

  await recordActivity({
    project: req.project._id,
    actor: req.user._id,
    action: ACTIVITY_ACTIONS.COMMENT_ADDED,
    entityType: ACTIVITY_ENTITY_TYPES.COMMENT,
    entityId: comment._id,
    previousValue: null,
    newValue: previewText(content),
    details: {
      taskId: req.task._id.toString(),
      taskTitle: req.task.title,
    },
  });

  // Notify assigned users & task creator (excluding the commenter)
  const recipientIds = new Set();
  for (const uid of req.task.assignedUsers || []) {
    recipientIds.add(uid.toString());
  }
  if (req.task.createdBy) recipientIds.add(req.task.createdBy.toString());
  recipientIds.delete(req.user._id.toString());

  if (recipientIds.size > 0) {
    await createBulkNotifications(
      [...recipientIds].map((recipient) => ({
        recipient,
        type: NOTIFICATION_TYPES.COMMENT_ADDED,
        message: `${req.user.name} commented on "${req.task.title}".`,
        relatedProject: req.project._id,
        relatedTask: req.task._id,
      }))
    );
  }

  res.status(201).json({
    success: true,
    comment: formatComment(comment, req.user),
  });
});

export const updateComment = asyncHandler(async (req, res) => {
  const { comment, task, project, isAuthor } = await resolveCommentAccess(req.params.id, req.user);

  if (!isAuthor) {
    throw ApiError.forbidden('You can only edit your own comments.');
  }

  const content = validateCommentContent(req.body);
  const previousContent = comment.content;

  comment.content = content;
  await comment.save();
  await comment.populate('author', AUTHOR_PUBLIC_FIELDS);

  if (previousContent !== content) {
    await recordActivity({
      project: project._id,
      actor: req.user._id,
      action: ACTIVITY_ACTIONS.COMMENT_UPDATED,
      entityType: ACTIVITY_ENTITY_TYPES.COMMENT,
      entityId: comment._id,
      previousValue: previewText(previousContent),
      newValue: previewText(content),
      details: {
        taskId: task._id.toString(),
        taskTitle: task.title,
      },
    });
  }

  res.status(200).json({
    success: true,
    comment: formatComment(comment, req.user),
  });
});

export const deleteComment = asyncHandler(async (req, res) => {
  const { comment, task, project, isAuthor, isAdmin } = await resolveCommentAccess(
    req.params.id,
    req.user
  );

  if (!isAuthor && !isAdmin) {
    throw ApiError.forbidden('You can only delete your own comments.');
  }

  const previousContent = comment.content;
  await Comment.deleteOne({ _id: comment._id });

  await recordActivity({
    project: project._id,
    actor: req.user._id,
    action: ACTIVITY_ACTIONS.COMMENT_DELETED,
    entityType: ACTIVITY_ENTITY_TYPES.COMMENT,
    entityId: comment._id,
    previousValue: previewText(previousContent),
    newValue: null,
    details: {
      taskId: task._id.toString(),
      taskTitle: task.title,
    },
  });

  res.status(200).json({
    success: true,
    message: 'Comment deleted successfully.',
  });
});
