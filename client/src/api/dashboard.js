import api from './axios.js';

export async function fetchDashboardStats() {
  const { data } = await api.get('/dashboard/stats');
  return data;
}

export async function fetchDashboardActivities(params = {}) {
  const { data } = await api.get('/dashboard/activities', { params });
  return data;
}

export async function fetchDashboardTasks(params = {}) {
  const { data } = await api.get('/dashboard/tasks', { params });
  return data;
}

export async function fetchDashboardDeadlines(params = {}) {
  const { data } = await api.get('/dashboard/deadlines', { params });
  return data;
}
