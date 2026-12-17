import apiClient from './apiClient';

export const authApi = {
  getRegistrationDepartments: () => apiClient.get('/auth/departments'),
  register: (payload) => apiClient.post('/auth/register', payload),
  login: (payload) => apiClient.post('/auth/login', payload),
  logout: () => apiClient.post('/auth/logout'),
  me: () => apiClient.get('/auth/me'),
  changePassword: (payload) => apiClient.patch('/auth/change-password', payload)
};

export const dashboardApi = {
  summary: () => apiClient.get('/dashboard/summary'),
  analytics: () => apiClient.get('/dashboard/analytics'),
  statusDistribution: () => apiClient.get('/dashboard/status-distribution'),
  recentActivity: () => apiClient.get('/dashboard/recent-activity')
};

export const requestsApi = {
  list: (params) => apiClient.get('/requests', { params }),
  getById: (id) => apiClient.get(`/requests/${id}`),
  create: (payload) => apiClient.post('/requests', payload),
  updateDraft: (id, payload) => apiClient.put(`/requests/${id}`, payload),
  submit: (id) => apiClient.patch(`/requests/${id}/submit`),
  approve: (id, comment = '') => apiClient.patch(`/requests/${id}/approve`, { comment }),
  reject: (id, reason, comment = '') => apiClient.patch(`/requests/${id}/reject`, { reason, comment }),
  cancel: (id) => apiClient.patch(`/requests/${id}/cancel`)
};

export const ordersApi = {
  list: (params) => apiClient.get('/orders', { params }),
  getById: (id) => apiClient.get(`/orders/${id}`),
  create: (payload) => apiClient.post('/orders', payload),
  updateStatus: (id, payload) => apiClient.patch(`/orders/${id}/status`, payload)
};

export const suppliersApi = {
  list: (params) => apiClient.get('/suppliers', { params }),
  getById: (id) => apiClient.get(`/suppliers/${id}`),
  create: (payload) => apiClient.post('/suppliers', payload),
  update: (id, payload) => apiClient.put(`/suppliers/${id}`, payload),
  updateStatus: (id, isActive) => apiClient.patch(`/suppliers/${id}/status`, { isActive })
};

export const usersApi = {
  list: (params) => apiClient.get('/users', { params }),
  getById: (id) => apiClient.get(`/users/${id}`),
  updateProfile: (payload) => apiClient.patch('/users/me', payload),
  updateRole: (id, role) => apiClient.patch(`/users/${id}/role`, { role }),
  updateStatus: (id, isActive) => apiClient.patch(`/users/${id}/status`, { isActive }),
  updateDepartment: (id, departmentId) => apiClient.patch(`/users/${id}/department`, { departmentId })
};

export const catalogApi = {
  listDepartments: (params) => apiClient.get('/departments', { params }),
  createDepartment: (payload) => apiClient.post('/departments', payload),
  updateDepartment: (id, payload) => apiClient.put(`/departments/${id}`, payload),
  listCategories: (params) => apiClient.get('/categories', { params }),
  createCategory: (payload) => apiClient.post('/categories', payload),
  updateCategory: (id, payload) => apiClient.put(`/categories/${id}`, payload)
};

export const activityApi = {
  list: (params) => apiClient.get('/activity-logs', { params })
};
