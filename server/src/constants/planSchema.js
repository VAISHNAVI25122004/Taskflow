import {
  PRODUCTION_STAGES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from './enums.js';

export const PLAN_STAGES = Object.freeze([...Object.values(PRODUCTION_STAGES)]);
export const PLAN_PRIORITIES = Object.freeze([...Object.values(TASK_PRIORITIES)]);
export const PLAN_STATUSES = Object.freeze([...Object.values(TASK_STATUSES)]);

function isIsoDate(value) {
  if (typeof value !== 'string') return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return false;
  return !Number.isNaN(new Date(value).getTime());
}

export function validatePlan(plan, allowedAssigneeIds = []) {
  const errors = [];
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
    return { valid: false, errors: [{ field: 'plan', message: 'Plan must be an object.' }], plan: null };
  }

  const goal = typeof plan.goal === 'string' ? plan.goal.trim() : '';
  if (goal.length < 3) {
    errors.push({ field: 'goal', message: 'Goal must be at least 3 characters long.' });
  } else if (goal.length > 300) {
    errors.push({ field: 'goal', message: 'Goal cannot exceed 300 characters.' });
  }

  if (!Array.isArray(plan.tasks)) {
    errors.push({ field: 'tasks', message: 'Tasks must be an array.' });
  } else {
    if (plan.tasks.length < 1) {
      errors.push({ field: 'tasks', message: 'Plan must include at least 1 task.' });
    } else if (plan.tasks.length > 40) {
      errors.push({ field: 'tasks', message: 'Plan cannot include more than 40 tasks.' });
    }

    const allowedIds = new Set((allowedAssigneeIds || []).map((id) => String(id)));

    plan.tasks.forEach((task, index) => {
      const prefix = `tasks.${index}`;
      if (!task || typeof task !== 'object' || Array.isArray(task)) {
        errors.push({ field: prefix, message: 'Task must be an object.' });
        return;
      }

      const title = typeof task.title === 'string' ? task.title.trim() : '';
      if (title.length < 2) {
        errors.push({ field: `${prefix}.title`, message: 'Task title must be at least 2 characters long.' });
      } else if (title.length > 200) {
        errors.push({ field: `${prefix}.title`, message: 'Task title cannot exceed 200 characters.' });
      }

      const description = typeof task.description === 'string' ? task.description : '';
      if (description.length > 1000) {
        errors.push({ field: `${prefix}.description`, message: 'Task description cannot exceed 1000 characters.' });
      }

      if (!PLAN_STAGES.includes(task.stage)) {
        errors.push({ field: `${prefix}.stage`, message: 'Task stage is invalid.' });
      }

      const priority = task.priority ?? 'MEDIUM';
      if (!PLAN_PRIORITIES.includes(priority)) {
        errors.push({ field: `${prefix}.priority`, message: 'Task priority is invalid.' });
      }

      if (task.dueDate !== null && task.dueDate !== undefined && !isIsoDate(task.dueDate)) {
        errors.push({ field: `${prefix}.dueDate`, message: 'Due date must be an ISO date or null.' });
      }

      if (!Array.isArray(task.assigneeIds)) {
        errors.push({ field: `${prefix}.assigneeIds`, message: 'Assignee IDs must be an array.' });
      } else {
        task.assigneeIds.forEach((id, assigneeIndex) => {
          if (typeof id !== 'string' || !allowedIds.has(id)) {
            errors.push({
              field: `${prefix}.assigneeIds.${assigneeIndex}`,
              message: 'Assignee is not a member of this project.',
            });
          }
        });
      }
    });
  }

  if (errors.length) {
    return { valid: false, errors, plan: null };
  }

  return {
    valid: true,
    errors: [],
    plan: {
      goal,
      tasks: plan.tasks.map((task) => ({
        title: typeof task.title === 'string' ? task.title.trim() : '',
        description: typeof task.description === 'string' ? task.description.trim() : '',
        stage: task.stage,
        priority: task.priority ?? 'MEDIUM',
        dueDate: task.dueDate ?? null,
        assigneeIds: Array.isArray(task.assigneeIds) ? task.assigneeIds : [],
      })),
    },
  };
}
