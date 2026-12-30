import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Link } from 'react-router-dom';
import {
  Calendar,
  ExternalLink,
  GripVertical,
  Loader2,
  Lock,
} from 'lucide-react';
import { TASK_PRIORITIES } from '../../constants/tasks.js';
import { formatShortDate } from '../../constants/projects.js';
import {
  CompletionBadge,
  OverdueBadge,
  PriorityBadge,
  StageBadge,
} from '../TaskBadges.jsx';

const PRIORITY_ACCENT_CLASSES = Object.freeze({
  [TASK_PRIORITIES.URGENT]: 'border-l-rose-500',
  [TASK_PRIORITIES.HIGH]: 'border-l-amber-500',
  [TASK_PRIORITIES.MEDIUM]: 'border-l-blue-500',
  [TASK_PRIORITIES.LOW]: 'border-l-slate-300',
});

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function KanbanCardView({
  task,
  showProject = false,
  isDragging = false,
  isOverlay = false,
  isSaving = false,
  dragHandleProps = null,
}) {
  const canMove = Boolean(task.permissions?.canChangeStatus);
  const accentClass = PRIORITY_ACCENT_CLASSES[task.priority] || 'border-l-slate-300';

  return (
    <article
      className={`group rounded-xl border border-l-4 border-slate-200 bg-white p-3.5 shadow-xs transition-all ${accentClass} ${
        isOverlay
          ? 'rotate-1 cursor-grabbing border-indigo-300 shadow-xl ring-2 ring-indigo-200'
          : isDragging
          ? 'opacity-40 ring-2 ring-dashed ring-indigo-300'
          : 'hover:border-slate-300 hover:shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <PriorityBadge priority={task.priority} />
          {task.stage && <StageBadge stage={task.stage} />}
          {task.isOverdue && <OverdueBadge />}
          {task.isCompleted && <CompletionBadge />}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {isSaving ? (
            <Loader2
              className="h-4 w-4 animate-spin text-indigo-600"
              aria-label="Saving status"
            />
          ) : canMove ? (
            <button
              type="button"
              {...(dragHandleProps || {})}
              aria-label={`Drag task ${task.title}`}
              className="cursor-grab rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing"
            >
              <GripVertical className="h-4 w-4" />
            </button>
          ) : (
            <span
              title="You do not have permission to move this task"
              className="rounded p-0.5 text-slate-300"
            >
              <Lock className="h-3.5 w-3.5" />
            </span>
          )}
        </div>
      </div>

      <div className="mt-2.5">
        {isOverlay ? (
          <h3 className="text-sm font-semibold leading-snug text-slate-900">
            {task.title}
          </h3>
        ) : (
          <Link
            to={`/tasks/${task.id}`}
            className={`inline-flex items-start gap-1 text-sm font-semibold leading-snug transition-colors hover:text-indigo-700 ${
              task.isCompleted ? 'text-slate-500 line-through' : 'text-slate-900'
            }`}
          >
            <span>{task.title}</span>
            <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-70" />
          </Link>
        )}

        {task.description && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
            {task.description}
          </p>
        )}
      </div>

      {showProject && task.project?.title && (
        <div className="mt-2">
          <Link
            to={`/projects/${task.project.id}`}
            className="inline-block max-w-full truncate rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
          >
            {task.project.title}
          </Link>
        </div>
      )}

      {task.tags?.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1">
          {task.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-indigo-50/70 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700"
            >
              #{tag}
            </span>
          ))}
          {task.tags.length > 4 && (
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
              +{task.tags.length - 4}
            </span>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
        <span
          className={`inline-flex items-center gap-1 text-[11px] ${
            task.isOverdue
              ? 'font-semibold text-rose-600'
              : task.dueDate
              ? 'text-slate-500'
              : 'text-slate-400'
          }`}
        >
          <Calendar className="h-3 w-3" />
          {task.dueDate ? formatShortDate(task.dueDate) : 'No due date'}
        </span>

        <div
          className="flex -space-x-1.5"
          title={
            task.assignedUsers?.length
              ? task.assignedUsers.map((u) => u.name).join(', ')
              : 'Unassigned'
          }
        >
          {task.assignedUsers?.length ? (
            <>
              {task.assignedUsers.slice(0, 3).map((assignee) =>
                assignee.avatar ? (
                  <img
                    key={assignee.id}
                    src={assignee.avatar}
                    alt={assignee.name}
                    className="h-6 w-6 rounded-full object-cover ring-2 ring-white"
                  />
                ) : (
                  <span
                    key={assignee.id}
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-semibold text-indigo-700 ring-2 ring-white"
                  >
                    {getInitials(assignee.name)}
                  </span>
                )
              )}
              {task.assignedUsers.length > 3 && (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-700 ring-2 ring-white">
                  +{task.assignedUsers.length - 3}
                </span>
              )}
            </>
          ) : (
            <span className="text-[11px] text-slate-400">Unassigned</span>
          )}
        </div>
      </div>
    </article>
  );
}

export function KanbanCard({
  task,
  showProject = false,
  isSaving = false,
}) {
  const canMove = Boolean(task.permissions?.canChangeStatus) && !isSaving;

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { task, status: task.status },
    disabled: !canMove,
  });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  return (
    <div ref={setNodeRef} style={style}>
      <KanbanCardView
        task={task}
        showProject={showProject}
        isDragging={isDragging}
        isSaving={isSaving}
        dragHandleProps={canMove ? { ...attributes, ...listeners } : null}
      />
    </div>
  );
}

export default KanbanCard;
