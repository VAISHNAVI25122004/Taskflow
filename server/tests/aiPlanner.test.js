import { afterEach, describe, expect, it, vi } from 'vitest';
import { generatePlan } from '../src/services/aiPlannerService.js';
import { validatePlan } from '../src/constants/planSchema.js';
import { generateLivePlan } from '../src/services/aiPlannerLive.js';
import { createAiPlannerRateLimiter } from '../src/middleware/aiPlannerRateLimiter.js';

const OWNER_ID = '507f1f77bcf86cd799439011';
const PM_ID = '507f191e810c19729de860ea';
const MEMBER_ID = '507f1f77bcf86cd799439012';
const OUTSIDER_ID = '507f1f77bcf86cd799439013';
const STAGES = ['PRE_PRODUCTION', 'PRODUCTION', 'POST_PRODUCTION', 'DISTRIBUTION'];

function makeProject() {
  return {
    owner: { _id: OWNER_ID, name: 'Owner One' },
    startDate: '2026-01-01T00:00:00.000Z',
    deadline: '2026-12-31T23:59:59.999Z',
    members: [
      { user: { _id: PM_ID, name: 'PM One' }, role: 'PROJECT_MANAGER' },
      { user: { _id: MEMBER_ID, name: 'Member One' }, role: 'TEAM_MEMBER' },
    ],
  };
}

function makePlan(assigneeId = OWNER_ID) {
  return {
    goal: 'Launch a three-stage campaign',
    tasks: Array.from({ length: 8 }, (_, index) => ({
      title: `Task ${index + 1}`,
      description: 'A generated task.',
      stage: STAGES[index % STAGES.length],
      priority: index % 2 ? 'MEDIUM' : 'HIGH',
      dueDate: null,
      assigneeIds: [index % 2 ? PM_ID : assigneeId],
    })),
  };
}

function makeResponse(text) {
  return {
    content: [{ type: 'text', text }],
    usage: { input_tokens: 10, output_tokens: 20 },
    _request_id: 'stub-request-id',
  };
}

function makeStubClient(responses) {
  const calls = [];
  return {
    calls,
    client: {
      messages: {
        create(...args) {
          calls.push(args);
          const next = responses.shift();
          return typeof next === 'function' ? next(...args) : Promise.resolve(next);
        },
      },
    },
  };
}

function generateWith(client, overrides = {}) {
  const project = makeProject();
  return generateLivePlan({
    goal: 'Launch a three-stage campaign',
    project,
    members: project.members,
    client,
    model: 'stub-model',
    timeoutMs: 200,
    ...overrides,
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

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

  it('assigns non-null due dates within the project window and non-decreasing across stages', async () => {
    const startIso = '2026-01-01';
    const endIso = '2026-12-31';
    const project = {
      owner: { _id: OWNER_ID, name: 'Owner One' },
      startDate: startIso,
      deadline: endIso,
      members: [
        { user: { _id: PM_ID, name: 'PM One' }, role: 'PROJECT_MANAGER' },
        { user: { _id: MEMBER_ID, name: 'Member One' }, role: 'TEAM_MEMBER' },
      ],
    };

    const plan = await generatePlan({
      goal: 'Launch a three-stage campaign',
      project,
      members: project.members,
    });

    expect(plan.tasks.every((task) => typeof task.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate))).toBe(true);
    expect(validatePlan(plan, [OWNER_ID, PM_ID, MEMBER_ID]).valid).toBe(true);

    const stageDates = STAGES.map((stage) => plan.tasks.find((task) => task.stage === stage).dueDate);
    for (const date of stageDates) {
      expect(date >= startIso && date <= endIso).toBe(true);
    }
    for (let i = 1; i < stageDates.length; i += 1) {
      expect(stageDates[i] >= stageDates[i - 1]).toBe(true);
    }
    expect(stageDates[stageDates.length - 1]).toBe(endIso);
  });

  it('uses a 28-day fallback window from startDate when deadline is missing', async () => {
    const project = {
      owner: OWNER_ID,
      startDate: '2026-03-01T00:00:00.000Z',
      members: [{ user: MEMBER_ID }],
    };

    const plan = await generatePlan({
      goal: 'Launch a three-stage campaign',
      project,
      members: project.members,
    });

    expect(plan.tasks.every((task) => task.dueDate !== null && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate))).toBe(true);
    const distributionTask = plan.tasks.find((task) => task.stage === 'DISTRIBUTION');
    expect(distributionTask.dueDate).toBe('2026-03-29');
  });
});

describe('AI planner live generator with an injected stub client', () => {
  it('accepts a plain JSON plan', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const stub = makeStubClient([makeResponse(JSON.stringify(makePlan()))]);

    const result = await generateWith(stub.client);

    expect(result.plan.tasks).toHaveLength(8);
    expect(result.warnings).toEqual([]);
    expect(stub.calls).toHaveLength(1);
    expect(stub.calls[0][0].max_tokens).toBe(4000);
    expect(stub.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it('strips an optional JSON fence', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const stub = makeStubClient([makeResponse(`\`\`\`json\n${JSON.stringify(makePlan())}\n\`\`\``)]);

    const result = await generateWith(stub.client);

    expect(result.plan.tasks).toHaveLength(8);
    expect(stub.calls).toHaveLength(1);
  });

  it('rejects prose before JSON and retries exactly once', async () => {
    const proseBeforeJson = `Here is the plan:\n${JSON.stringify(makePlan())}`;
    const stub = makeStubClient([
      makeResponse(proseBeforeJson),
      makeResponse(proseBeforeJson),
    ]);

    await expect(generateWith(stub.client)).rejects.toMatchObject({ code: 'AI_INVALID_OUTPUT' });
    expect(stub.calls).toHaveLength(2);
    expect(stub.calls[1][0].messages.at(-1).content).toContain('validation');
  });

  it('rejects empty output after exactly one retry', async () => {
    const stub = makeStubClient([makeResponse(''), makeResponse('')]);

    await expect(generateWith(stub.client)).rejects.toMatchObject({ code: 'AI_INVALID_OUTPUT' });
    expect(stub.calls).toHaveLength(2);
  });

  it('drops outsider assignees and returns one warning', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const plan = makePlan();
    plan.tasks[0].assigneeIds = [OUTSIDER_ID];
    const stub = makeStubClient([makeResponse(JSON.stringify(plan))]);

    const result = await generateWith(stub.client);

    expect(result.plan.tasks[0].assigneeIds).toEqual([]);
    expect(result.warnings).toEqual(['Removed assignees that are not project members.']);
  });

  it('returns AI_INVALID_OUTPUT after two invalid responses without exposing model text', async () => {
    const modelText = 'MODEL_OUTPUT_MUST_NOT_LEAK';
    const stub = makeStubClient([makeResponse(modelText), makeResponse(modelText)]);

    await expect(generateWith(stub.client)).rejects.toMatchObject({
      code: 'AI_INVALID_OUTPUT',
      message: expect.not.stringContaining(modelText),
    });
    expect(stub.calls).toHaveLength(2);
  });

  it('maps an SDK error with a fake key to a sanitized AI_UNAVAILABLE error', async () => {
    const fakeKey = 'sk-ant-fake-key-1234567890';
    const stub = makeStubClient([() => Promise.reject(new Error(`SDK failed ${fakeKey}\nError: fake body\n    at fakeCall (sdk.js:1:1)`))]);

    await expect(generateWith(stub.client)).rejects.toSatisfy((error) => (
      error.code === 'AI_UNAVAILABLE' &&
      !error.message.includes(fakeKey) &&
      !error.message.includes('Error:') &&
      !error.message.includes('at ')
    ));
  });

  it('aborts a never-resolving stub request at the timeout', async () => {
    const stub = makeStubClient([new Promise(() => {})]);

    await expect(generateWith(stub.client, { timeoutMs: 10 })).rejects.toMatchObject({ code: 'AI_UNAVAILABLE' });
    expect(stub.calls[0][1].signal.aborted).toBe(true);
  });
});

describe('AI planner in-memory rate limiter', () => {
  it('allows ten requests and blocks the eleventh with Retry-After', () => {
    let allowed = 0;
    const limiter = createAiPlannerRateLimiter({ now: () => 1000 });
    const hit = (userId = 'user-a') => {
      const response = {
        headers: {},
        set(name, value) { this.headers[name] = value; },
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; },
      };
      limiter({ user: { _id: userId } }, response, () => { allowed += 1; });
      return response;
    };

    for (let index = 0; index < 10; index += 1) expect(hit().statusCode).toBeUndefined();
    const blocked = hit();

    expect(allowed).toBe(10);
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers['Retry-After']).toBe('3600');
    expect(blocked.headers['Access-Control-Expose-Headers']).toBe('Retry-After');
    expect(hit('user-b').statusCode).toBeUndefined();
  });
});
