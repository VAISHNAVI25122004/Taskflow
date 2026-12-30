import { useDroppable } from '@dnd-kit/core';
import { Inbox } from 'lucide-react';
import { KanbanCard } from './KanbanCard.jsx';

export function KanbanColumn({
  column,
  tasks = [],
  showProject = false,
  pendingTaskIds = new Set(),
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: { status: column.id },
  });

  return (
    <section
      ref={setNodeRef}
      aria-label={`${column.title} column`}
      className={`flex min-h-[28rem] flex-col rounded-2xl border p-3 transition-colors ${
        isOver
          ? 'border-indigo-400 bg-indigo-50/70 ring-2 ring-indigo-200'
          : 'border-slate-200 bg-slate-100/75'
      }`}
    >
      <header className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${column.dotClass}`} />
          <h2 className="text-sm font-semibold text-slate-800">{column.title}</h2>
        </div>
        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600 shadow-xs ring-1 ring-inset ring-slate-200">
          {tasks.length}
        </span>
      </header>

      <div className="flex flex-1 flex-col gap-2.5">
        {tasks.length === 0 ? (
          <div
            className={`flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed px-4 py-10 text-center transition-colors ${
              isOver
                ? 'border-indigo-400 bg-white/80 text-indigo-700'
                : 'border-slate-300 bg-white/40 text-slate-400'
            }`}
          >
            <Inbox className="h-6 w-6 opacity-70" />
            <p className="mt-2 text-xs font-medium">
              {isOver ? `Drop to move to ${column.title}` : `No tasks in ${column.title}`}
            </p>
            <p className="mt-0.5 text-[11px] opacity-80">Drag a task card here</p>
          </div>
        ) : (
          tasks.map((task) => (
            <KanbanCard
              key={task.id}
              task={task}
              showProject={showProject}
              isSaving={pendingTaskIds.has(task.id)}
            />
          ))
        )}
      </div>
    </section>
  );
}

export default KanbanColumn;
