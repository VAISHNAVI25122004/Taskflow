import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, PieChart as PieChartIcon } from 'lucide-react';

const STATUS_COLORS = Object.freeze({
  TODO: '#94a3b8',
  IN_PROGRESS: '#6366f1',
  IN_REVIEW: '#f59e0b',
  DONE: '#10b981',
});

const PRIORITY_COLORS = Object.freeze({
  LOW: '#64748b',
  MEDIUM: '#3b82f6',
  HIGH: '#f59e0b',
  URGENT: '#e11d48',
});

function ChartEmptyState({ icon: Icon, title, description }) {
  return (
    <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 text-center">
      <Icon className="h-8 w-8 text-slate-300" />
      <p className="mt-2.5 text-sm font-medium text-slate-700">{title}</p>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  );
}

function CustomTooltipBox({ active, payload, label, mode }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      {label && <p className="mb-1 font-semibold text-slate-900">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const raw = entry.payload || {};
          if (mode === 'status') {
            const pct = raw.percentage ?? 0;
            return (
              <div key={idx} className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: STATUS_COLORS[raw.status] || entry.color }}
                  />
                  {raw.label || entry.name}
                </span>
                <span className="font-semibold text-slate-900">
                  {entry.value} ({pct}%)
                </span>
              </div>
            );
          }

          if (mode === 'priority') {
            const pct = raw.percentage ?? 0;
            return (
              <div key={idx} className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: PRIORITY_COLORS[raw.priority] || entry.color }}
                  />
                  {raw.label || entry.name}
                </span>
                <span className="font-semibold text-slate-900">
                  {entry.value} task{entry.value === 1 ? '' : 's'} ({pct}%)
                </span>
              </div>
            );
          }

          return (
            <div key={idx} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: entry.color }}
                />
                {entry.name}
              </span>
              <span className="font-semibold text-slate-900">{entry.value}</span>
            </div>
          );
        })}

        {mode === 'productivity' && payload[0]?.payload && (
          <div className="mt-1.5 border-t border-slate-100 pt-1 text-[11px] text-slate-500">
            Completion rate:{' '}
            <strong className="text-slate-800">{payload[0].payload.completionRate ?? 0}%</strong>
            {payload[0].payload.overdueTasks > 0 && (
              <span className="ml-2 font-medium text-rose-600">
                · {payload[0].payload.overdueTasks} overdue
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function TaskDistributionChart({ data = [] }) {
  const total = data.reduce((sum, item) => sum + (item.count || 0), 0);
  const enriched = data.map((item) => ({
    ...item,
    percentage: total > 0 ? Math.round(((item.count || 0) / total) * 100) : 0,
  }));

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Task Distribution</h2>
          <p className="text-xs text-slate-500">Breakdown of tasks across workflow statuses</p>
        </div>
        {total > 0 && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
            {total} total
          </span>
        )}
      </div>

      {total === 0 ? (
        <ChartEmptyState
          icon={PieChartIcon}
          title="No task data yet"
          description="Create tasks inside your projects to see status distribution."
        />
      ) : (
        <div className="relative h-64 w-full min-w-0 sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={enriched}
                dataKey="count"
                nameKey="label"
                cx="50%"
                cy="45%"
                innerRadius={56}
                outerRadius={84}
                paddingAngle={3}
              >
                {enriched.map((entry) => (
                  <Cell
                    key={entry.status}
                    fill={STATUS_COLORS[entry.status] || '#6366f1'}
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltipBox mode="status" />} />
              <Legend
                verticalAlign="bottom"
                height={40}
                iconType="circle"
                iconSize={8}
                formatter={(value, entry) => (
                  <span className="text-xs font-medium text-slate-600">
                    {value}{' '}
                    <span className="text-slate-400">({entry?.payload?.count ?? 0})</span>
                  </span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>

          <div className="pointer-events-none absolute inset-x-0 top-[45%] -translate-y-1/2 text-center">
            <p className="text-2xl font-semibold tracking-tight text-slate-900">{total}</p>
            <p className="text-[11px] font-medium text-slate-500">Tasks</p>
          </div>
        </div>
      )}
    </section>
  );
}

export function PriorityDistributionChart({ data = [] }) {
  const total = data.reduce((sum, item) => sum + (item.count || 0), 0);
  const enriched = data.map((item) => ({
    ...item,
    percentage: total > 0 ? Math.round(((item.count || 0) / total) * 100) : 0,
  }));

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Priority Distribution</h2>
          <p className="text-xs text-slate-500">Task volume grouped by priority level</p>
        </div>
        {total > 0 && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
            {total} total
          </span>
        )}
      </div>

      {total === 0 ? (
        <ChartEmptyState
          icon={BarChart3}
          title="No priority data yet"
          description="Assign priorities to tasks to visualize workload urgency."
        />
      ) : (
        <div className="h-64 w-full min-w-0 sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={enriched} margin={{ top: 12, right: 12, left: -8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#475569', fontSize: 12 }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                width={32}
                tick={{ fill: '#64748b', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                content={<CustomTooltipBox mode="priority" />}
              />
              <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={56}>
                {enriched.map((entry) => (
                  <Cell
                    key={entry.priority}
                    fill={PRIORITY_COLORS[entry.priority] || '#3b82f6'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function TeamProductivityChart({ data = [] }) {
  const needsCompactLabels = data.length > 4;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Team Productivity Overview</h2>
          <p className="text-xs text-slate-500">Completed vs. pending assigned tasks per member</p>
        </div>
        {data.length > 0 && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
            {data.length} {data.length === 1 ? 'member' : 'members'}
          </span>
        )}
      </div>

      {data.length === 0 ? (
        <ChartEmptyState
          icon={BarChart3}
          title="No assigned tasks yet"
          description="Assign team members to tasks to track productivity across the team."
        />
      ) : (
        <div className="h-64 w-full min-w-0 sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 12, right: 12, left: -8, bottom: needsCompactLabels ? 20 : 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="name"
                interval={0}
                angle={needsCompactLabels ? -20 : 0}
                textAnchor={needsCompactLabels ? 'end' : 'middle'}
                tick={{ fill: '#475569', fontSize: 11 }}
                tickFormatter={(name) => {
                  const first = String(name || '').split(' ')[0];
                  return first.length > 11 ? `${first.slice(0, 10)}…` : first;
                }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                width={32}
                tick={{ fill: '#64748b', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                content={<CustomTooltipBox mode="productivity" />}
              />
              <Legend
                verticalAlign="top"
                height={28}
                iconType="circle"
                iconSize={8}
                formatter={(value) => (
                  <span className="text-xs font-medium text-slate-600">{value}</span>
                )}
              />
              <Bar
                dataKey="completedTasks"
                name="Completed"
                stackId="a"
                fill="#10b981"
                maxBarSize={44}
              />
              <Bar
                dataKey="pendingTasks"
                name="Pending"
                stackId="a"
                fill="#6366f1"
                radius={[6, 6, 0, 0]}
                maxBarSize={44}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export default {
  TaskDistributionChart,
  PriorityDistributionChart,
  TeamProductivityChart,
};
