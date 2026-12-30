import {
  PRODUCTION_STAGES,
  PROJECT_CATEGORIES,
  TASK_PRIORITIES,
} from './enums.js';

export const PRODUCTION_STAGE_LIST = Object.freeze([
  {
    key: PRODUCTION_STAGES.PRE_PRODUCTION,
    label: 'Pre-production',
    description: 'Concept, planning, casting, locations, budgeting, and schedule lock.',
    order: 1,
  },
  {
    key: PRODUCTION_STAGES.PRODUCTION,
    label: 'Production',
    description: 'Active shoot execution, crew coordination, equipment, and monitoring.',
    order: 2,
  },
  {
    key: PRODUCTION_STAGES.POST_PRODUCTION,
    label: 'Post-production',
    description: 'Editing, sound design, color grading, and final quality assurance.',
    order: 3,
  },
  {
    key: PRODUCTION_STAGES.DISTRIBUTION,
    label: 'Distribution',
    description: 'Final sign-off, promotional rollout, publishing, and performance tracking.',
    order: 4,
  },
]);

const BASE_CREATIVE_TASKS = [
  // Pre-production
  {
    title: 'Script preparation',
    description: 'Finalize screenplay/creative brief, beat sheet, and dialogue lock.',
    stage: PRODUCTION_STAGES.PRE_PRODUCTION,
    priority: TASK_PRIORITIES.HIGH,
    tags: ['pre-production', 'script'],
  },
  {
    title: 'Casting',
    description: 'Shortlist talent, run auditions, and confirm talent agreements.',
    stage: PRODUCTION_STAGES.PRE_PRODUCTION,
    priority: TASK_PRIORITIES.MEDIUM,
    tags: ['pre-production', 'casting'],
  },
  {
    title: 'Location selection',
    description: 'Scout venues, secure permits, and finalize location releases.',
    stage: PRODUCTION_STAGES.PRE_PRODUCTION,
    priority: TASK_PRIORITIES.HIGH,
    tags: ['pre-production', 'location'],
  },
  {
    title: 'Budget planning',
    description: 'Allocate line-item budget estimates and approve contingencies.',
    stage: PRODUCTION_STAGES.PRE_PRODUCTION,
    priority: TASK_PRIORITIES.HIGH,
    tags: ['pre-production', 'budget'],
  },
  {
    title: 'Scheduling',
    description: 'Build production calendar, shoot stripboard, and call sheets.',
    stage: PRODUCTION_STAGES.PRE_PRODUCTION,
    priority: TASK_PRIORITIES.MEDIUM,
    tags: ['pre-production', 'schedule'],
  },

  // Production
  {
    title: 'Shooting',
    description: 'Execute principal photography and capture required coverage.',
    stage: PRODUCTION_STAGES.PRODUCTION,
    priority: TASK_PRIORITIES.URGENT,
    tags: ['production', 'shoot'],
  },
  {
    title: 'Crew coordination',
    description: 'Manage daily crew call times, department handoffs, and safety checks.',
    stage: PRODUCTION_STAGES.PRODUCTION,
    priority: TASK_PRIORITIES.HIGH,
    tags: ['production', 'crew'],
  },
  {
    title: 'Equipment management',
    description: 'Track cameras, lighting, audio kits, rentals, and backup media.',
    stage: PRODUCTION_STAGES.PRODUCTION,
    priority: TASK_PRIORITIES.MEDIUM,
    tags: ['production', 'equipment'],
  },
  {
    title: 'Production monitoring',
    description: 'Review dailies, monitor schedule pacing, and resolve on-set blockers.',
    stage: PRODUCTION_STAGES.PRODUCTION,
    priority: TASK_PRIORITIES.HIGH,
    tags: ['production', 'monitoring'],
  },

  // Post-production
  {
    title: 'Video editing',
    description: 'Assemble rough cut, refine pacing, and deliver picture lock.',
    stage: PRODUCTION_STAGES.POST_PRODUCTION,
    priority: TASK_PRIORITIES.HIGH,
    tags: ['post-production', 'editing'],
  },
  {
    title: 'Sound design',
    description: 'Clean dialogue, mix SFX/music stems, and deliver stereo/5.1 masters.',
    stage: PRODUCTION_STAGES.POST_PRODUCTION,
    priority: TASK_PRIORITIES.MEDIUM,
    tags: ['post-production', 'sound'],
  },
  {
    title: 'Color grading',
    description: 'Balance shots, apply look LUT, and export graded master.',
    stage: PRODUCTION_STAGES.POST_PRODUCTION,
    priority: TASK_PRIORITIES.MEDIUM,
    tags: ['post-production', 'color'],
  },
  {
    title: 'Quality review',
    description: 'Complete QC check for audio sync, captions, graphics, and specs.',
    stage: PRODUCTION_STAGES.POST_PRODUCTION,
    priority: TASK_PRIORITIES.HIGH,
    tags: ['post-production', 'qc'],
  },

  // Distribution
  {
    title: 'Final approval',
    description: 'Obtain stakeholder and legal sign-off on final master deliverables.',
    stage: PRODUCTION_STAGES.DISTRIBUTION,
    priority: TASK_PRIORITIES.URGENT,
    tags: ['distribution', 'approval'],
  },
  {
    title: 'Promotion',
    description: 'Launch teaser assets, PR outreach, and social media rollout.',
    stage: PRODUCTION_STAGES.DISTRIBUTION,
    priority: TASK_PRIORITIES.HIGH,
    tags: ['distribution', 'promotion'],
  },
  {
    title: 'Publishing',
    description: 'Upload masters, metadata, thumbnails, and schedule release windows.',
    stage: PRODUCTION_STAGES.DISTRIBUTION,
    priority: TASK_PRIORITIES.HIGH,
    tags: ['distribution', 'publishing'],
  },
  {
    title: 'Distribution tracking',
    description: 'Monitor release performance, audience reach, and delivery metrics.',
    stage: PRODUCTION_STAGES.DISTRIBUTION,
    priority: TASK_PRIORITIES.MEDIUM,
    tags: ['distribution', 'analytics'],
  },
];

export const PRODUCTION_TEMPLATES = Object.freeze([
  {
    key: 'FILM_PRODUCTION_WORKFLOW',
    name: 'Full Film Production',
    category: PROJECT_CATEGORIES.FILM_PRODUCTION,
    description: 'Complete 4-stage pipeline from script & casting through shoot, post, and distribution.',
    suggestedTasks: BASE_CREATIVE_TASKS,
  },
  {
    key: 'OTT_LAUNCH_WORKFLOW',
    name: 'OTT Content Launch',
    category: PROJECT_CATEGORIES.OTT_CONTENT_LAUNCH,
    description: 'End-to-end streaming release workflow tailored for platform QC, localization, and promotion.',
    suggestedTasks: BASE_CREATIVE_TASKS.filter((t) => t.title !== 'Location selection'),
  },
  {
    key: 'VIDEO_EDITING_WORKFLOW',
    name: 'Video Editing & Post Sprint',
    category: PROJECT_CATEGORIES.VIDEO_EDITING,
    description: 'Focused workflow emphasizing edit, sound design, color grading, QC, and publishing.',
    suggestedTasks: BASE_CREATIVE_TASKS.filter((t) =>
      [
        'Script preparation',
        'Scheduling',
        'Video editing',
        'Sound design',
        'Color grading',
        'Quality review',
        'Final approval',
        'Publishing',
      ].includes(t.title)
    ),
  },
  {
    key: 'MARKETING_CAMPAIGN_WORKFLOW',
    name: 'Marketing Campaign Launch',
    category: PROJECT_CATEGORIES.MARKETING_CAMPAIGN,
    description: 'Creative campaign plan covering brief, shoot, editing, final sign-off, and performance tracking.',
    suggestedTasks: BASE_CREATIVE_TASKS.filter((t) =>
      [
        'Script preparation',
        'Budget planning',
        'Scheduling',
        'Shooting',
        'Video editing',
        'Quality review',
        'Final approval',
        'Promotion',
        'Publishing',
        'Distribution tracking',
      ].includes(t.title)
    ),
  },
]);

export function findTemplateByKey(key) {
  if (!key) return null;
  return PRODUCTION_TEMPLATES.find((tpl) => tpl.key === key) || null;
}
