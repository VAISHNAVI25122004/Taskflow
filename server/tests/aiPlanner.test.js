import { describe, expect, it } from 'vitest';
import { generatePlan } from '../src/services/aiPlannerService.js';
import { validatePlan } from '../src/constants/planSchema.js';

describe('AI planner mock service', () => {
  it('returns eight validated tasks with real project assignee IDs', async () => {
    const ownerId = '507f1f77bcf86cd799439011';
    const memberId = '507f191e810c19729de860ea';
    const project = {
      owner: ownerId,
      members: [{ user: memberId }],
    };

    const plan = await generatePlan({
      goal: 'Launch a three-stage campaign',
      project,
      members: project.members,
    });

    expect(plan.tasks).toHaveLength(8);
    const validation = validatePlan(plan, [ownerId, memberId]);
    expect(validation.valid).toBe(true);
    expect(validation.errors).toHaveLength(0);
  });

  it('rejects invalid assignees instead of returning them as valid plan tasks', () => {
    const plan = {
      goal: 'Valid goal',
      tasks: [{
        title: 'Valid title',
        description: '',
        stage: 'PRE_PRODUCTION',
        priority: 'MEDIUM',
        dueDate: null,
        assigneeIds: ['not-a-member'],
      }],
    };

    const validation = validatePlan(plan, ['507f1f77bcf86cd799439011']);
    expect(validation.valid).toBe(false);
    expect(validation.errors[0].field).toBe('tasks.0.assigneeIds.0');
  });

  it('limits mock assignments to project members and rejects outsider IDs', async () => {
    const ownerId = '507f1f77bcf86cd799439011';
    const memberId = '507f191e810c19729de860ea';
    const outsiderId = '507f1f77bcf86cd799439012';
    const project = {
      owner: ownerId,
      members: [{ user: memberId }],
    };

    const plan = await generatePlan({
      goal: 'Launch a three-stage campaign',
      project,
      members: project.members,
    });
    const allowedIds = new Set([ownerId, memberId]);
    const assigneeIds = plan.tasks.flatMap((task) => task.assigneeIds);

    expect(assigneeIds.length).toBeGreaterThan(0);
    expect(assigneeIds.every((id) => allowedIds.has(id))).toBe(true);

    const planWithOutsider = structuredClone(plan);
    const outsiderIndex = planWithOutsider.tasks[0].assigneeIds.length;
    planWithOutsider.tasks[0].assigneeIds.push(outsiderId);
    const validation = validatePlan(planWithOutsider, [ownerId, memberId]);

    expect(validation.valid).toBe(false);
    expect(validation.errors).toContainEqual(expect.objectContaining({
      field: `tasks.0.assigneeIds.${outsiderIndex}`,
      message: 'Assignee is not a member of this project.',
    }));
  });
});
