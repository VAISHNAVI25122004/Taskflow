import { asyncHandler } from '../middleware/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { validatePlan } from '../constants/planSchema.js';
import { generatePlan } from '../services/aiPlannerService.js';
import { env } from '../config/env.js';

function getAllowedAssigneeIds(project) {
  const ids = new Set();
  const ownerId = project.owner?._id
    ? project.owner._id.toString()
    : project.owner?.toString();
  if (ownerId) ids.add(ownerId);

  for (const entry of project.members || []) {
    const id = entry?.user?._id
      ? entry.user._id.toString()
      : entry?.user?.toString();
    if (id) ids.add(id);
  }

  return [...ids];
}

export const createAiPlan = asyncHandler(async (req, res) => {
  const goal = typeof req.body?.goal === 'string' ? req.body.goal.trim() : '';

  if (goal.length < 3) {
    throw ApiError.badRequest('Goal must be at least 3 characters long.', [
      { field: 'goal', message: 'Goal must be at least 3 characters long.' },
    ]);
  }
  if (goal.length > 300) {
    throw ApiError.badRequest('Goal cannot exceed 300 characters.', [
      { field: 'goal', message: 'Goal cannot exceed 300 characters.' },
    ]);
  }

  const allowedAssigneeIds = getAllowedAssigneeIds(req.project);
  let generated;
  try {
    generated = await generatePlan({
      goal,
      project: req.project,
      members: req.project.members || [],
    });
  } catch (error) {
    if (error?.code === 'AI_INVALID_OUTPUT' || error?.code === 'AI_UNAVAILABLE') {
      return res.status(502).json({
        success: false,
        message: 'AI planner is temporarily unavailable.',
        code: error.code,
      });
    }
    throw error;
  }

  const source = env.aiPlannerMode === 'live' ? 'live' : 'mock';
  const generatedPlan = source === 'live' ? generated.plan : generated;
  const warnings = source === 'live' && Array.isArray(generated.warnings) ? generated.warnings : [];
  const validation = validatePlan(generatedPlan, allowedAssigneeIds);
  if (!validation.valid) {
    throw new ApiError(422, 'Generated plan validation failed.', validation.errors);
  }

  res.status(200).json({
    success: true,
    plan: validation.plan,
    warnings,
    source,
  });
});
