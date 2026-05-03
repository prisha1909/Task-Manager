const BASE = '/api';

function getToken() { return localStorage.getItem('token'); }

async function request(method, path, body) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' }
  };
  const token = getToken();
  if (token) opts.headers['Authorization'] = 'Bearer ' + token;
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(BASE + path, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

const api = {
  // Auth
  login: (email, password) => request('POST', '/auth/login', { email, password }),
  signup: (name, email, password, role) => request('POST', '/auth/signup', { name, email, password, role }),
  me: () => request('GET', '/auth/me'),

  // Users
  getUsers: () => request('GET', '/users'),

  // Projects
  getProjects: () => request('GET', '/projects'),
  getProject: (id) => request('GET', '/projects/' + id),
  createProject: (data) => request('POST', '/projects', data),
  updateProject: (id, data) => request('PUT', '/projects/' + id, data),
  deleteProject: (id) => request('DELETE', '/projects/' + id),
  addMember: (projectId, userId, role) => request('POST', '/projects/' + projectId + '/members', { user_id: userId, role }),
  removeMember: (projectId, userId) => request('DELETE', '/projects/' + projectId + '/members/' + userId),

  // Tasks
  getTasks: (params) => request('GET', '/tasks' + (params ? '?' + new URLSearchParams(params) : '')),
  getDashboard: () => request('GET', '/tasks/dashboard'),
  getTask: (id) => request('GET', '/tasks/' + id),
  createTask: (data) => request('POST', '/tasks', data),
  updateTask: (id, data) => request('PUT', '/tasks/' + id, data),
  deleteTask: (id) => request('DELETE', '/tasks/' + id),
  addComment: (taskId, content) => request('POST', '/tasks/' + taskId + '/comments', { content }),
};
