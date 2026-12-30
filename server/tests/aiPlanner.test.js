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
});
