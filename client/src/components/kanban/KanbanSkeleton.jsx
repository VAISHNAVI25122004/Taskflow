const SKELETON_COLUMNS = ['To Do', 'In Progress', 'In Review', 'Done'];

export function KanbanSkeleton() {
  return (
    <div
      className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
      aria-busy="true"
      aria-label="Loading Kanban board"
    >
      {SKELETON_COLUMNS.map((title) => (
        <div
          key={title}
          className="min-h-[28rem] rounded-2xl border border-slate-200 bg-slate-100/75 p-3"
        >
          <div className="mb-3 flex items-center justify-between px-1">
            <div className="h-4 w-24 animate-pulse rounded bg-slate-300/70" />
            <div className="h-5 w-7 animate-pulse rounded-full bg-slate-200" />
          </div>

          <div className="space-y-2.5">
            {[1, 2].map((card) => (
              <div
                key={card}
                className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="h-5 w-16 animate-pulse rounded-full bg-slate-200" />
                  <div className="h-4 w-4 animate-pulse rounded bg-slate-200" />
                </div>
                <div className="mt-3 h-4 w-4/5 animate-pulse rounded bg-slate-200" />
                <div className="mt-2 h-3 w-full animate-pulse rounded bg-slate-100" />
                <div className="mt-1 h-3 w-2/3 animate-pulse rounded bg-slate-100" />
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <div className="h-3 w-20 animate-pulse rounded bg-slate-200" />
                  <div className="flex -space-x-1.5">
                    <div className="h-6 w-6 animate-pulse rounded-full bg-slate-200 ring-2 ring-white" />
                    <div className="h-6 w-6 animate-pulse rounded-full bg-slate-200 ring-2 ring-white" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default KanbanSkeleton;
