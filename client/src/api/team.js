import api from './axios.js';

export async function fetchTeamMembers(params = {}) {
  const { data } = await api.get('/team', { params });
  return data;
}

export async function fetchTeamMemberProfile(userId) {
  const { data } = await api.get(`/team/${userId}`);
  return data.member;
}
