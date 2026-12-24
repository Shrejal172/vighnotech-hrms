import api from './api';

export const getAttendance = async (params) => {
  const response = await api.get('/attendance', { params });
  return response.data;
};

export const getMyAttendance = async (params) => {
  const response = await api.get('/attendance/my', { params });
  return response.data;
};

export const checkIn = async () => {
  const response = await api.post('/attendance/checkin');
  return response.data;
};

export const checkOut = async (id) => {
  const response = await api.put(`/attendance/checkout/${id}`);
  return response.data;
};

export const createManualAttendance = async (data) => {
  const response = await api.post('/attendance/manual', data);
  return response.data;
};

export const updateAttendance = async (id, data) => {
  const response = await api.put(`/attendance/${id}`, data);
  return response.data;
};

export const deleteAttendance = async (id) => {
  const response = await api.delete(`/attendance/${id}`);
  return response.data;
};
