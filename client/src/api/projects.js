import api from './axios.js';

export async function fetchProjects(params = {}) {
  const { data } = await api.get('/projects', { params });
  return data;
}

export async function fetchProjectTemplates() {
  const { data } = await api.get('/projects/templates');
  return data;
}

export async function fetchProjectById(projectId) {
  const { data } = await api.get(`/projects/${projectId}`);
  return data;
}

export async function fetchProjectActivity(projectId, params = {}) {
  const { data } = await api.get(`/projects/${projectId}/activity`, { params });
  return data;
}

export async function createProject(payload) {
  const { data } = await api.post('/projects', payload);
  return data.project;
}

export async function updateProject(projectId, payload) {
  const { data } = await api.put(`/projects/${projectId}`, payload);
  return data.project;
}

export async function updateProjectStatus(projectId, status) {
  const { data } = await api.patch(`/projects/${projectId}/status`, { status });
  return data.project;
}

export async function deleteProject(projectId) {
  const { data } = await api.delete(`/projects/${projectId}`);
  return data;
}

export async function addProjectMember(projectId, payload) {
  const { data } = await api.post(`/projects/${projectId}/members`, payload);
  return data.project;
}

export async function updateProjectMemberRole(projectId, userId, role) {
  const { data } = await api.patch(`/projects/${projectId}/members/${userId}`, { role });
  return data.project;
}

export async function removeProjectMember(projectId, userId) {
  const { data } = await api.delete(`/projects/${projectId}/members/${userId}`);
  return data.project;
}
