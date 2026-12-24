import api from './api';
import { triggerBlobDownload } from '../utils/dateUtils';

export const getCandidates = async (params) => {
  const response = await api.get('/candidates', { params });
  return response.data;
};

export const getCandidate = async (id) => {
  const response = await api.get(`/candidates/${id}`);
  return response.data;
};

const toCandidateFormData = (data) => {
  const formData = new FormData();
  Object.keys(data).forEach((key) => {
    const val = data[key];
    if (key === 'resume' && val instanceof File) {
      formData.append('resume', val);
    } else if (key !== 'resume' && val !== undefined && val !== null) {
      formData.append(key, val);
    }
  });
  return formData;
};

export const createCandidate = async (data) => {
  const response = await api.post('/candidates', toCandidateFormData(data));
  return response.data;
};

export const updateCandidate = async (id, data) => {
  const response = await api.put(`/candidates/${id}`, toCandidateFormData(data));
  return response.data;
};

export const deleteCandidate = async (id) => {
  const response = await api.delete(`/candidates/${id}`);
  return response.data;
};

export const downloadResume = async (id, fallbackName = 'resume.pdf') => {
  const response = await api.get(`/candidates/${id}/resume`, {
    responseType: 'blob'
  });
  triggerBlobDownload(response, fallbackName);
};

export const convertToEmployee = async (id, payload = {}) => {
  const response = await api.post(`/candidates/${id}/convert`, payload);
  return response.data;
};
