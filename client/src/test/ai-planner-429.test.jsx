import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../api/aiPlanner.js', () => ({ requestPlan: vi.fn() }));
vi.mock('../api/tasks.js', () => ({ createTask: vi.fn() }));

import { requestPlan } from '../api/aiPlanner.js';
import { AiPlannerPanel } from '../components/ai/AiPlannerPanel.jsx';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function submitGoal(user) {
  await user.type(screen.getByLabelText('Project goal'), 'Launch a three-stage campaign');
  await user.click(screen.getByRole('button', { name: 'Generate plan' }));
}

describe('AI planner 429 handling', () => {
  it('shows a wait time from the Axios Retry-After header', async () => {
    const user = userEvent.setup();
    requestPlan.mockRejectedValueOnce({
      response: {
        status: 429,
        headers: { 'retry-after': '3600' },
        data: { message: 'Too many AI planner requests. Try again later.' },
      },
    });

    render(<AiPlannerPanel projectId="project-1" />);
    await submitGoal(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Retry in 3600 seconds.');
  });

  it('shows the server 429 message without a wait when headers are absent', async () => {
    const user = userEvent.setup();
    requestPlan.mockRejectedValueOnce({
      response: {
        status: 429,
        data: { message: 'Too many AI planner requests. Try again later.' },
      },
    });

    render(<AiPlannerPanel projectId="project-1" />);
    await submitGoal(user);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Too many AI planner requests. Try again later.');
    expect(alert).not.toHaveTextContent(/retry in \d+ seconds/i);
  });
});