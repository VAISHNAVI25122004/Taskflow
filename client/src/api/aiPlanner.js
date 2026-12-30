import api from './axios.js';

export async function requestPlan(projectId, goal) {
  const { data } = await api.post(`/projects/${projectId}/ai/plan`, { goal });
  return data.plan;
}
