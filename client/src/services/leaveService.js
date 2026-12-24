import api from './api';
import { triggerBlobDownload } from '../utils/dateUtils';

export const getLeaves = async (params) => {
  const response = await api.get('/leaves', { params });
  return response.data;
};

export const getCalendarLeaves = async (params) => {
  const response = await api.get('/leaves/calendar', { params });
  return response.data;
};

export const getMyLeaves = async (params) => {
  const response = await api.get('/leaves/my', { params });
  return response.data;
};

export const createLeave = async (data) => {
  const formData = new FormData();
  Object.keys(data).forEach((key) => {
    const val = data[key];
    if (key === 'document' && val instanceof File) {
      formData.append('document', val);
    } else if (key !== 'document' && val !== undefined && val !== null && val !== '') {
      formData.append(key, val);
    }
  });
  const response = await api.post('/leaves', formData);
  return response.data;
};

export const updateLeaveStatus = async (id, data) => {
  const response = await api.put(`/leaves/${id}`, data);
  return response.data;
};

export const deleteLeave = async (id) => {
  const response = await api.delete(`/leaves/${id}`);
  return response.data;
};

export const downloadLeaveDocument = async (id, fallbackName = 'leave-document.pdf') => {
  const response = await api.get(`/leaves/${id}/document`, {
    responseType: 'blob'
  });
  triggerBlobDownload(response, fallbackName);
};
