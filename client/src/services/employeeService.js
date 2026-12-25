import api from './api';

export const getEmployees = async (params) => {
  const response = await api.get('/employees', { params });
  return response.data;
};

export const getUnlinkedUsers = async () => {
  const response = await api.get('/employees/unlinked-users');
  return response.data;
};

export const getEmployee = async (id) => {
  const response = await api.get(`/employees/${id}`);
  return response.data;
};

export const createEmployee = async (data) => {
  const response = await api.post('/employees', data);
  return response.data;
};

export const updateEmployee = async (id, data) => {
  const response = await api.put(`/employees/${id}`, data);
  return response.data;
};

export const regenerateSetupLink = async (id) => {
  const response = await api.post(`/employees/${id}/setup-link`);
  return response.data;
};

export const deleteEmployee = async (id) => {
  const response = await api.delete(`/employees/${id}`);
  return response.data;
};
