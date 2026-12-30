import { AlertTriangle, CheckCircle2, Clapperboard, Flag } from 'lucide-react';
import {
  PRODUCTION_STAGE_BADGE_CLASSES,
  PRODUCTION_STAGE_LABELS,
  TASK_PRIORITY_BADGE_CLASSES,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_BADGE_CLASSES,
  TASK_STATUS_LABELS,
} from '../constants/tasks.js';

export function StageBadge({ stage }) {
  if (!stage) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
        PRODUCTION_STAGE_BADGE_CLASSES[stage] || 'bg-slate-100 text-slate-700 ring-slate-200'
      }`}
    >
      <Clapperboard className="h-3 w-3" />
      {PRODUCTION_STAGE_LABELS[stage] || stage}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
        TASK_PRIORITY_BADGE_CLASSES[priority] || 'bg-slate-100 text-slate-700 ring-slate-200'
      }`}
    >
      <Flag className="h-3 w-3" />
      {TASK_PRIORITY_LABELS[priority] || priority}
    </span>
  );
}

export function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
        TASK_STATUS_BADGE_CLASSES[status] || 'bg-slate-100 text-slate-700 ring-slate-200'
      }`}
    >
      {TASK_STATUS_LABELS[status] || status}
    </span>
  );
}

export function OverdueBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white">
      <AlertTriangle className="h-3 w-3" />
      Overdue
    </span>
  );
}

export function CompletionBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
      <CheckCircle2 className="h-3 w-3" />
      Completed
    </span>
  );
}
