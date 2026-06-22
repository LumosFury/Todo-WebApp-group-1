// ./frontend/js/api.js
const API_BASE_URL = 'http://localhost:3000/api';

function getToken() {
    const session = localStorage.getItem('todo_user_session');
    if (!session) return null;
    const parsed = JSON.parse(session);
    return parsed.token || null;
}

function getAuthHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    const token = getToken();
    if (token) {
        headers['Authorization'] = 'Bearer ' + token;
    }
    return headers;
}

const TodoAPI = {
    async signUp(name, email, password) {
        try {
            const response = await fetch(`${API_BASE_URL}/signup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Account creation encountered an error.');
            if (data.token) {
                const session = JSON.parse(localStorage.getItem('todo_user_session') || '{}');
                session.token = data.token;
                localStorage.setItem('todo_user_session', JSON.stringify(session));
            }
            return data;
        } catch (netErr) {
            throw new Error(netErr.message || "Cannot establish connection to backend API server.");
        }
    },

    async login(email, password) {
        try {
            const response = await fetch(`${API_BASE_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Authentication credential validation failed.');
            if (data.token) {
                const session = JSON.parse(localStorage.getItem('todo_user_session') || '{}');
                session.token = data.token;
                localStorage.setItem('todo_user_session', JSON.stringify(session));
            }
            return data;
        } catch (netErr) {
            throw new Error(netErr.message || "Cannot establish connection to backend API server.");
        }
    },

    async getTasks() {
        const res = await fetch(`${API_BASE_URL}/todos`, { headers: getAuthHeaders() });
        if (!res.ok) throw new Error('Could not pull user tasks.');
        return res.json();
    },

    async createTask(taskData) {
        const res = await fetch(`${API_BASE_URL}/todos`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(taskData)
        });
        if (!res.ok) throw new Error('Could not instantiate task item.');
        return res.json();
    },

    async updateTask(id, updateData) {
        const res = await fetch(`${API_BASE_URL}/todos/${id}`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify(updateData)
        });
        if (!res.ok) throw new Error('Could not commit task modification.');
        return res.json();
    },

    async deleteTask(id) {
        const res = await fetch(`${API_BASE_URL}/todos/${id}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        if (!res.ok) throw new Error('Could not remove task execution context.');
        return res.json();
    },

    async getWorkspaces() {
        const res = await fetch(`${API_BASE_URL}/workspaces`, { headers: getAuthHeaders() });
        if (!res.ok) throw new Error('Could not pull user workspace maps.');
        return res.json();
    },

    async createWorkspace(workspaceData) {
        const res = await fetch(`${API_BASE_URL}/workspaces`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(workspaceData)
        });
        if (!res.ok) throw new Error('Could not instantiate workspace configuration block.');
        return res.json();
    },

    async updateWorkspace(id, updateData) {
        const res = await fetch(`${API_BASE_URL}/workspaces/${id}`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify(updateData)
        });
        if (!res.ok) throw new Error('Could not commit workspace modifications.');
        return res.json();
    },

    async deleteWorkspace(id) {
        const res = await fetch(`${API_BASE_URL}/workspaces/${id}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        if (!res.ok) throw new Error('Could not clear targeted workspace pipeline.');
        return res.json();
    }
};

window.TodoAPI = TodoAPI;
