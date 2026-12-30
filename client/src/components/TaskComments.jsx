import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Edit3,
  Loader2,
  MessageSquare,
  Send,
  Trash2,
} from 'lucide-react';
import {
  createComment,
  deleteComment,
  fetchTaskComments,
  updateComment,
} from '../api/comments.js';
import { getApiErrorMessage } from '../api/axios.js';
import { ROLE_BADGE_CLASSES, ROLE_LABELS, ROLES } from '../constants/roles.js';
import { formatExactTimestamp, formatRelativeTime } from '../utils/relativeTime.js';
import { Spinner } from './Spinner.jsx';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function TaskComments({ taskId }) {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState('');
  const [editDraft, setEditDraft] = useState('');
  const [savingId, setSavingId] = useState('');
  const [deletingId, setDeletingId] = useState('');

  const loadComments = useCallback(async () => {
    setError('');
    try {
      const data = await fetchTaskComments(taskId);
      setComments(data.comments || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load comments.'));
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) {
      setActionError('Please enter a comment before posting.');
      return;
    }
    if (trimmed.length > 2000) {
      setActionError('Comments cannot exceed 2000 characters.');
      return;
    }

    setSubmitting(true);
    setActionError('');
    try {
      const created = await createComment(taskId, trimmed);
      setComments((prev) => [...prev, created]);
      setDraft('');
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to post comment.'));
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (comment) => {
    setEditingId(comment.id);
    setEditDraft(comment.content);
    setActionError('');
  };

  const cancelEdit = () => {
    setEditingId('');
    setEditDraft('');
  };

  const handleUpdate = async (commentId) => {
    const trimmed = editDraft.trim();
    if (!trimmed) {
      setActionError('Comment content cannot be empty.');
      return;
    }
    setSavingId(commentId);
    setActionError('');
    try {
      const updated = await updateComment(commentId, trimmed);
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
      cancelEdit();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to update comment.'));
    } finally {
      setSavingId('');
    }
  };

  const handleDelete = async (commentId) => {
    if (!window.confirm('Delete this comment? This cannot be undone.')) return;
    setDeletingId(commentId);
    setActionError('');
    try {
      await deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to delete comment.'));
    } finally {
      setDeletingId('');
    }
  };

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
          <MessageSquare className="h-5 w-5 text-indigo-600" />
          Discussion ({comments.length})
        </h2>
      </div>

      {(error || actionError) && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error || actionError}</span>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-10">
          <Spinner label="Loading comments..." />
        </div>
      ) : comments.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">
          No comments yet. Start the discussion below.
        </p>
      ) : (
        <ul className="mt-5 space-y-4">
          {comments.map((comment) => {
            const isEditing = editingId === comment.id;
            const isSaving = savingId === comment.id;
            const isDeleting = deletingId === comment.id;
            const author = comment.author || {};

            return (
              <li
                key={comment.id}
                className="flex gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4"
              >
                {author.avatar ? (
                  <img
                    src={author.avatar}
                    alt={author.name}
                    className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-white"
                  />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700 ring-2 ring-white">
                    {getInitials(author.name) || '?'}
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {author.name || 'Unknown User'}
                      </span>
                      {author.globalRole && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${
                            ROLE_BADGE_CLASSES[author.globalRole] ||
                            ROLE_BADGE_CLASSES[ROLES.TEAM_MEMBER]
                          }`}
                        >
                          {ROLE_LABELS[author.globalRole] || author.globalRole}
                        </span>
                      )}
                      <span
                        title={formatExactTimestamp(comment.createdAt)}
                        className="text-xs text-slate-500"
                      >
                        {formatRelativeTime(comment.createdAt)}
                      </span>
                      {comment.isEdited && (
                        <span
                          title={`Edited ${formatExactTimestamp(comment.updatedAt)}`}
                          className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                        >
                          edited
                        </span>
                      )}
                    </div>

                    {!isEditing && (comment.permissions?.canEdit || comment.permissions?.canDelete) && (
                      <div className="flex items-center gap-1">
                        {comment.permissions?.canEdit && (
                          <button
                            type="button"
                            onClick={() => startEdit(comment)}
                            title="Edit comment"
                            className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-indigo-600"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {comment.permissions?.canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(comment.id)}
                            disabled={isDeleting}
                            title="Delete comment"
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                          >
                            {isDeleting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="mt-2.5 space-y-2">
                      <textarea
                        rows={3}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        disabled={isSaving}
                        maxLength={2000}
                        className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-400">{editDraft.length}/2000</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={cancelEdit}
                            disabled={isSaving}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdate(comment.id)}
                            disabled={isSaving}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                          >
                            {isSaving && <Loader2 className="h-3 w-3 animate-spin" />}
                            Save
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                      {comment.content}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <form onSubmit={handleSubmit} className="mt-6 border-t border-slate-100 pt-5">
        <label htmlFor="new-comment" className="mb-1.5 block text-sm font-medium text-slate-700">
          Add a comment
        </label>
        <textarea
          id="new-comment"
          rows={3}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (actionError) setActionError('');
          }}
          disabled={submitting}
          maxLength={2000}
          placeholder="Share an update, question, or review note..."
          className="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-100"
        />
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400">{draft.length}/2000</span>
          <button
            type="submit"
            disabled={submitting || !draft.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {submitting ? 'Posting...' : 'Post Comment'}
          </button>
        </div>
      </form>
    </section>
  );
}

export default TaskComments;
