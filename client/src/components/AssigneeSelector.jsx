import { Check } from 'lucide-react';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function AssigneeSelector({
  members = [],
  selectedIds = [],
  onChange,
  disabled = false,
}) {
  const toggleUser = (userId) => {
    if (disabled) return;
    if (selectedIds.includes(userId)) {
      onChange(selectedIds.filter((id) => id !== userId));
    } else {
      onChange([...selectedIds, userId]);
    }
  };

  if (!members.length) {
    return (
      <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
        Select a project with members to assign users.
      </p>
    );
  }

  return (
    <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-slate-300 bg-white p-2">
      {members.map((member) => {
        const user = member.user || member;
        const selected = selectedIds.includes(user.id);

        return (
          <button
            key={user.id}
            type="button"
            disabled={disabled}
            onClick={() => toggleUser(user.id)}
            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              selected
                ? 'bg-indigo-50 text-indigo-900 ring-1 ring-inset ring-indigo-200'
                : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-semibold text-indigo-700">
                {getInitials(user.name)}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{user.name}</span>
                <span className="block truncate text-xs text-slate-500">{user.email}</span>
              </span>
            </span>
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                selected
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-300 bg-white'
              }`}
            >
              {selected && <Check className="h-3.5 w-3.5" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default AssigneeSelector;
