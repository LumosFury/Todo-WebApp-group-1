// ./frontend/js/app.js

document.addEventListener('DOMContentLoaded', async () => {
    const sessionToken = localStorage.getItem('todo_user_session');
    if (!sessionToken) {
        window.location.href = '../index.html';
        return;
    }

    const currentUser = JSON.parse(sessionToken);
    const userNameEl = document.getElementById('userName');
    if (userNameEl) userNameEl.textContent = currentUser.name || currentUser.email || 'User';

    // Apply saved theme
    const savedTheme = localStorage.getItem('todo_theme') || 'light';
    if (savedTheme === 'dark') {
        document.documentElement.classList.add('dark');
    }
    updateThemeToggleUI();

    let tasks = [];
    let workspaces = [];
    let currentView = 'dashboard';
    let currentWorkspace = null;
    let contextTaskId = null;
    let contextWorkspaceId = null;
    const MAX_VISIBLE = 3;
    const expandedSections = {};

    async function initApp() {
        try {
            const [fetchedTasks, fetchedWorkspaces] = await Promise.all([
                TodoAPI.getTasks(),
                TodoAPI.getWorkspaces()
            ]);
            tasks = fetchedTasks;
            workspaces = fetchedWorkspaces;
            
            renderWorkspaces();
            renderDashboard();
            window.showToast("Cloud synchronization complete", "success");
        } catch (error) {
            console.error("Initialization error:", error);
            window.showToast("Could not sync data banks securely.", "error");
        }
    }

    const priorityColors = {
        high: { bg: '#fee2e2', text: '#991b1b' },
        medium: { bg: '#fef3c7', text: '#92400e' },
        low: { bg: '#dcfce7', text: '#166534' },
        none: { bg: '#e1e2ed', text: '#737686' }
    };

    const priorityLabels = { high: 'High', medium: 'Medium', low: 'Low', none: 'Done' };
    const viewTitles = { today: "Today's Focus", upcoming: 'Upcoming', completed: 'Completed', archive: 'Archive' };

    function formatDateTime(dateStr) {
        if (!dateStr) return 'No due date';
        const date = new Date(dateStr);
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        const timeStr = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
        
        if (date.toDateString() === today.toDateString()) return `Today, ${timeStr}`;
        if (date.toDateString() === tomorrow.toDateString()) return `Tomorrow, ${timeStr}`;
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + `, ${timeStr}`;
    }

    function isTodayTask(task) {
        if (!task.dueDate) return false;
        return new Date(task.dueDate).toDateString() === new Date().toDateString();
    }

    window.toggleUserMenu = function(e) {
        e.stopPropagation();
        const menu = document.getElementById('userMenu');
        if (menu) menu.classList.toggle('hidden');
    };

    document.addEventListener('click', () => {
        if(document.getElementById('userMenu')) document.getElementById('userMenu').classList.add('hidden');
        if(document.getElementById('taskContextMenu')) document.getElementById('taskContextMenu').classList.add('hidden');
        if(document.getElementById('workspaceContextMenu')) document.getElementById('workspaceContextMenu').classList.add('hidden');
    });

    function clearWorkspaceHighlight() {
        document.querySelectorAll('.workspace-nav').forEach(el => {
            el.classList.remove('text-primary', 'font-semibold', 'bg-secondary-container');
            el.classList.add('text-secondary');
        });
        const dashNav = document.getElementById('dashboardNav');
        if (dashNav) {
            dashNav.classList.remove('text-primary', 'font-semibold', 'bg-secondary-container');
            dashNav.classList.add('text-secondary');
        }
    }

    window.setView = function(view) {
        currentView = view;
        const createBtn = document.getElementById('createTaskBtn');
        if (view === 'archive') {
            document.getElementById('pageTitle').textContent = 'Archive';
            if (createBtn) createBtn.style.display = 'none';
            document.getElementById('section-today').innerHTML = '';
            document.getElementById('section-upcoming').innerHTML = '';
            document.getElementById('section-completed').innerHTML = '';
            clearWorkspaceHighlight();
            renderArchive();
        } else {
            document.getElementById('pageTitle').textContent = "Today's Focus";
            if (createBtn) createBtn.style.display = '';
            renderDashboard();
        }
    };

    window.setWorkspace = function(workspaceId) {
        currentWorkspace = workspaceId;
        currentView = 'dashboard';
        const ws = workspaces.find(w => w.id === workspaceId);
        document.getElementById('pageTitle').textContent = ws ? ws.name : "Today's Focus";
        const createBtn = document.getElementById('createTaskBtn');
        if (createBtn) createBtn.style.display = '';
        clearWorkspaceHighlight();
        const wsEl = document.querySelector(`.workspace-nav[data-id="${workspaceId}"]`);
        if (wsEl) {
            wsEl.classList.add('text-primary', 'font-semibold', 'bg-secondary-container');
            wsEl.classList.remove('text-secondary');
        }
        renderDashboard();
    };

    window.showTaskContext = function(e, taskId) {
        e.preventDefault(); e.stopPropagation();
        contextTaskId = taskId;
        const menu = document.getElementById('taskContextMenu');
        const task = tasks.find(t => t.id === taskId);
        const archiveBtn = document.getElementById('contextArchiveBtn');
        if (archiveBtn) {
            archiveBtn.style.display = (task && task.status === 'done') ? '' : 'none';
        }
        menu.style.left = e.clientX + 'px'; menu.style.top = e.clientY + 'px';
        menu.classList.remove('hidden');
    };

    window.showWorkspaceContext = function(e, workspaceId) {
        e.preventDefault(); e.stopPropagation();
        contextWorkspaceId = workspaceId;
        const menu = document.getElementById('workspaceContextMenu');
        menu.style.left = e.clientX + 'px'; menu.style.top = e.clientY + 'px';
        menu.classList.remove('hidden');
    };

    window.contextEditTask = function() {
        const task = tasks.find(t => t.id === contextTaskId);
        if (task) openTaskModal(task);
        document.getElementById('taskContextMenu').classList.add('hidden');
    };

    window.contextDeleteTask = async function() {
        if (confirm('Permanently remove this task?')) {
            try {
                await TodoAPI.deleteTask(contextTaskId);
                tasks = tasks.filter(t => t.id !== contextTaskId);
                if (currentView === 'archive') renderArchive(); else renderDashboard();
                window.showToast("Task removed.", "info");
            } catch (err) { window.showToast("Action execution error.", "error"); }
        }
        document.getElementById('taskContextMenu').classList.add('hidden');
    };

    window.contextArchiveTask = async function() {
        const task = tasks.find(t => t.id === contextTaskId);
        if (task) {
            try {
                const updatedTask = await TodoAPI.updateTask(contextTaskId, { archived: true });
                Object.assign(task, updatedTask);
                if (currentView === 'archive') renderArchive(); else renderDashboard();
                window.showToast("Task archived.", "success");
            } catch (err) { window.showToast("Could not archive task.", "error"); }
        }
        document.getElementById('taskContextMenu').classList.add('hidden');
    };

    window.contextEditWorkspace = function() {
        const ws = workspaces.find(w => w.id === contextWorkspaceId);
        if (ws) openWorkspaceModal(ws);
        document.getElementById('workspaceContextMenu').classList.add('hidden');
    };

    window.contextDeleteWorkspace = async function() {
        if (confirm('Delete this workspace? Tasks will return safely to Personal.')) {
            try {
                await TodoAPI.deleteWorkspace(contextWorkspaceId);
                tasks = await TodoAPI.getTasks();
                workspaces = workspaces.filter(w => w.id !== contextWorkspaceId);
                renderWorkspaces();
                if (currentWorkspace === contextWorkspaceId) {
                    currentWorkspace = null;
                    currentView = 'dashboard';
                    document.getElementById('pageTitle').textContent = "Today's Focus";
                    renderDashboard();
                } else {
                    renderDashboard();
                }
                window.showToast("Workspace removed.", "info");
            } catch (err) { window.showToast("Workspace execution error.", "error"); }
        }
        document.getElementById('workspaceContextMenu').classList.add('hidden');
    };

    function renderWorkspaces() {
        const list = document.getElementById('workspaceList'); if (!list) return;
        if (workspaces.length === 0) {
            list.innerHTML = '<p class="px-sm text-secondary text-body-sm">No workspaces yet</p>'; return;
        }
        list.innerHTML = workspaces.map(ws => {
            return `
                <a onclick="setWorkspace('${ws.id}')" data-id="${ws.id}" class="workspace-nav flex items-center gap-sm px-sm py-sm ${currentWorkspace === ws.id ? 'text-primary font-semibold bg-secondary-container' : 'text-secondary hover:bg-surface-variant'} transition-colors duration-200 rounded-lg cursor-pointer" href="#" oncontextmenu="showWorkspaceContext(event, '${ws.id}')">
                    <span class="material-symbols-outlined" style="color: ${ws.color}; font-variation-settings: 'FILL' 1;" data-icon="${ws.icon}">${ws.icon}</span>
                    <span class="font-body-md text-body-md">${ws.name}</span>
                </a>`;
        }).join('');
    }

    function updateStats() {
        const todayCompleted = tasks.filter(t => t.status === 'done' && !t.archived && isTodayTask(t)).length;
        const todayTotal = tasks.filter(t => !t.archived && isTodayTask(t)).length;
        const completionRate = todayTotal > 0 ? Math.round((todayCompleted / todayTotal) * 100) : 0;
        if(document.getElementById('completionRate')) document.getElementById('completionRate').textContent = completionRate;
        if(document.getElementById('completionBar')) document.getElementById('completionBar').style.width = completionRate + '%';
        if(document.getElementById('taskProgressCount')) document.getElementById('taskProgressCount').textContent = `${todayCompleted}/${todayTotal}`;

        const totalTasks = tasks.filter(t => !t.archived).length;
        const doneTasks = tasks.filter(t => t.status === 'done' && !t.archived).length;
        const productivityEl = document.getElementById('productivityText');
        if (productivityEl) {
            if (totalTasks === 0) {
                productivityEl.textContent = 'No tasks yet';
            } else {
                const pct = Math.round((doneTasks / totalTasks) * 100);
                productivityEl.textContent = `${doneTasks}/${totalTasks} tasks completed (${pct}%)`;
            }
        }
    }

    function taskHTML(task, showWorkspace = false) {
        const pc = priorityColors[task.priority] || priorityColors.none;
        const isDone = task.status === 'done';
        const wsName = showWorkspace && task.workspace ? workspaces.find(w => w.id === task.workspace)?.name || '' : '';
        return `
        <div oncontextmenu="showTaskContext(event, ${task.id})" class="flex items-center gap-md p-md hover:bg-[#f8fafc] transition-all duration-200 cursor-pointer ${isDone ? 'opacity-60' : ''} border-b border-outline-variant last:border-b-0">
            <input class="w-5 h-5 cursor-pointer" type="checkbox" ${isDone ? 'checked' : ''} onchange="toggleTask(${task.id})"/>
            <div class="flex-1 min-w-0">
                <div class="flex items-center gap-base mb-xs">
                    <span class="${isDone ? 'line-through' : ''} truncate">${task.title}</span>
                    <span class="px-sm py-xs rounded-full text-[10px] shrink-0" style="background: ${pc.bg}; color: ${pc.text}">${isDone ? 'Done' : (priorityLabels[task.priority] || 'None')}</span>
                </div>
                <div class="text-xs text-secondary">${formatDateTime(task.dueDate)}${wsName ? ' · ' + wsName : ''}</div>
            </div>
        </div>`;
    }

    function renderSection(containerId, title, tasks, sectionKey) {
        const container = document.getElementById(containerId);
        if (!container) return;
        const isExpanded = expandedSections[sectionKey];
        const visibleTasks = isExpanded ? tasks : tasks.slice(0, MAX_VISIBLE);
        const hasMore = tasks.length > MAX_VISIBLE;

        if (tasks.length === 0) {
            container.innerHTML = `
                <div class="bg-surface-container-lowest rounded-xl border border-outline-variant overflow-hidden">
                    <div class="p-md border-b border-outline-variant bg-surface-bright">
                        <h3 class="font-title-sm text-title-sm text-on-surface">${title}</h3>
                    </div>
                    <div class="p-xl text-center text-on-surface-variant">
                        <span class="material-symbols-outlined text-outline-variant text-[40px] block mb-sm" data-icon="check_circle">check_circle</span>
                        <p class="font-body-md text-body-md">No ${title.toLowerCase()} tasks</p>
                    </div>
                </div>`;
            return;
        }

        container.innerHTML = `
            <div class="bg-surface-container-lowest rounded-xl border border-outline-variant overflow-hidden">
                <div class="p-md border-b border-outline-variant bg-surface-bright flex justify-between items-center">
                    <h3 class="font-title-sm text-title-sm text-on-surface">${title} <span class="text-on-surface-variant font-body-sm">(${tasks.length})</span></h3>
                </div>
                ${visibleTasks.map(t => taskHTML(t, !currentWorkspace)).join('')}
                ${hasMore ? `
                <button onclick="toggleSection('${sectionKey}')" class="w-full p-md text-primary font-semibold hover:bg-surface-variant transition-colors cursor-pointer border-t border-outline-variant text-center">
                    ${isExpanded ? 'Show less' : `See all ${tasks.length} tasks`}
                </button>` : ''}
            </div>`;
    }

    window.toggleSection = function(key) {
        expandedSections[key] = !expandedSections[key];
        renderDashboard();
    };

    window.allWorkspaces = function() {
        currentWorkspace = null;
        currentView = 'dashboard';
        document.getElementById('pageTitle').textContent = "Today's Focus";
        const createBtn = document.getElementById('createTaskBtn');
        if (createBtn) createBtn.style.display = '';
        clearWorkspaceHighlight();
        const dashNav = document.getElementById('dashboardNav');
        if (dashNav) {
            dashNav.classList.add('text-primary', 'font-semibold', 'bg-secondary-container');
            dashNav.classList.remove('text-secondary');
        }
        renderDashboard();
    };

    function renderDashboard() {
        const statsEl = document.getElementById('statsContainer');
        if (statsEl) statsEl.style.display = currentWorkspace ? 'none' : '';
        if (!currentWorkspace) updateStats();
        const base = currentWorkspace ? tasks.filter(t => t.workspace === currentWorkspace) : tasks;
        const now = new Date();
        const todayStr = now.toDateString();

        const todayTasks = base.filter(t => t.status === 'todo' && !t.archived && t.dueDate && new Date(t.dueDate).toDateString() === todayStr);
        const upcomingTasks = base.filter(t => t.status === 'todo' && !t.archived && t.dueDate && new Date(t.dueDate) > now);
        const completedTasks = base.filter(t => t.status === 'done' && !t.archived);

        const activeTotal = todayTasks.length + upcomingTasks.length;
        const taskCountEl = document.getElementById('taskCount');
        if (taskCountEl) taskCountEl.textContent = activeTotal;

        renderSection('section-today', 'Today', todayTasks, 'today');
        renderSection('section-upcoming', 'Upcoming', upcomingTasks, 'upcoming');
        renderSection('section-completed', 'Completed', completedTasks, 'completed');
    }

    function renderArchive() {
        const container = document.getElementById('section-today');
        if (!container) return;
        const archived = tasks.filter(t => t.archived === true);
        container.innerHTML = `
            <div class="bg-surface-container-lowest rounded-xl border border-outline-variant overflow-hidden">
                <div class="p-md border-b border-outline-variant bg-surface-bright">
                    <h3 class="font-title-sm text-title-sm text-on-surface">Archive <span class="text-on-surface-variant font-body-sm">(${archived.length})</span></h3>
                </div>
                ${archived.length === 0 ? '<div class="p-xl text-center text-on-surface-variant"><p class="font-body-md text-body-md">No archived tasks</p></div>' : archived.map(t => taskHTML(t)).join('')}
            </div>`;
    }

    window.toggleTask = async function(id) {
        const task = tasks.find(t => t.id === id);
        if (task) {
            const nextStatus = task.status === 'done' ? 'todo' : 'done';
            try {
                const updatedTask = await TodoAPI.updateTask(id, { status: nextStatus });
                task.status = updatedTask.status;
                if (currentView === 'archive') renderArchive(); else renderDashboard();
                window.showToast("Task updated.", "success");
            } catch (err) { window.showToast("Could not update task state.", "error"); }
        }
    };

    window.openTaskModal = function(task = null) {
        const modal = document.getElementById('taskModal');
        document.getElementById('taskWorkspace').innerHTML = workspaces.map(w => `<option value="${w.id}">${w.name}</option>`).join('');
        if (task) {
            document.getElementById('modalTitle').textContent = 'Edit Task';
            document.getElementById('taskId').value = task.id;
            document.getElementById('taskTitle').value = task.title;
            document.getElementById('taskWorkspace').value = task.workspace;
            document.getElementById('taskPriority').value = task.priority;
            document.getElementById('taskDueDate').value = task.dueDate ? task.dueDate.slice(0, 16) : '';
        } else {
            document.getElementById('modalTitle').textContent = 'Create Task';
            document.getElementById('taskForm').reset(); document.getElementById('taskId').value = '';
            if (currentWorkspace) document.getElementById('taskWorkspace').value = currentWorkspace;
        }
        modal.classList.replace('hidden', 'flex');
    };

    window.closeTaskModal = function() { document.getElementById('taskModal').classList.replace('flex', 'hidden'); };

    window.openWorkspaceModal = function(workspace = null) {
        const modal = document.getElementById('workspaceModal');
        if (workspace) {
            document.getElementById('workspaceModalTitle').textContent = 'Edit Workspace';
            document.getElementById('workspaceId').value = workspace.id;
            document.getElementById('workspaceName').value = workspace.name;
        } else {
            document.getElementById('workspaceModalTitle').textContent = 'Add Workspace';
            document.getElementById('workspaceForm').reset(); document.getElementById('workspaceId').value = '';
        }
        modal.classList.replace('hidden', 'flex');
    };

    window.closeWorkspaceModal = function() { document.getElementById('workspaceModal').classList.replace('flex', 'hidden'); };

    document.getElementById('taskForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('taskId').value;
        const title = document.getElementById('taskTitle').value.trim();
        const workspace = document.getElementById('taskWorkspace').value;
        const priority = document.getElementById('taskPriority').value;
        const dueDate = document.getElementById('taskDueDate').value;
        if (!title) return;

        const payload = { title, workspace, priority, dueDate: dueDate ? new Date(dueDate).toISOString() : null };
        try {
            if (id) {
                const res = await TodoAPI.updateTask(id, payload);
                const i = tasks.findIndex(t => t.id === parseInt(id));
                if (i !== -1) tasks[i] = res;
                window.showToast("Task modified successfully", "success");
            } else {
                const res = await TodoAPI.createTask(payload); tasks.push(res);
                window.showToast("Task created successfully", "success");
            }
            renderDashboard(); renderWorkspaces(); closeTaskModal();
        } catch (err) { window.showToast("Transaction error processing task registry.", "error"); }
    });

    document.getElementById('workspaceForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('workspaceId').value;
        const name = document.getElementById('workspaceName').value.trim();
        if (!name) return;

        try {
            if (id) {
                const res = await TodoAPI.updateWorkspace(id, { name });
                const idx = workspaces.findIndex(w => w.id === id);
                if (idx !== -1) workspaces[idx] = res;
                window.showToast("Workspace modified", "success");
            } else {
                const payload = {
                    id: name.toLowerCase().replace(/\s+/g, '-'), name,
                    color: ['#2563eb', '#943700', '#22c55e'][workspaces.length % 3],
                    icon: ['work', 'person', 'school'][workspaces.length % 3]
                };
                const res = await TodoAPI.createWorkspace(payload); workspaces.push(res);
                window.showToast("Workspace created", "success");
            }
            renderWorkspaces(); closeWorkspaceModal();
        } catch (err) { window.showToast("Error processing workspace setup.", "error"); }
    });

    initApp();
});

// === Theme ===
function updateThemeToggleUI() {
    const isDark = document.documentElement.classList.contains('dark');
    const dot = document.getElementById('themeToggleDot');
    if (dot) dot.style.transform = isDark ? 'translateX(24px)' : 'translateX(0)';
    const dotMenu = document.getElementById('themeToggleDotMenu');
    if (dotMenu) dotMenu.style.transform = isDark ? 'translateX(20px)' : 'translateX(0)';
}

window.toggleTheme = function() {
    const html = document.documentElement;
    const isDark = html.classList.toggle('dark');
    localStorage.setItem('todo_theme', isDark ? 'dark' : 'light');
    updateThemeToggleUI();
    if (window.showToast) {
        window.showToast(isDark ? 'Dark mode enabled' : 'Light mode enabled', 'success');
    }
};

// === Profile Modal ===
window.showProfile = function() {
    document.getElementById('userMenu')?.classList.add('hidden');
    const user = JSON.parse(localStorage.getItem('todo_user_session') || '{}');
    document.getElementById('profileName').value = user.name || '';
    document.getElementById('profileEmail').value = user.email || '';
    document.getElementById('profilePassword').value = '';
    document.getElementById('profileModal').classList.replace('hidden', 'flex');
};

window.closeProfileModal = function() {
    document.getElementById('profileModal').classList.replace('flex', 'hidden');
};

document.addEventListener('DOMContentLoaded', () => {
    const profileForm = document.getElementById('profileForm');
    if (profileForm) {
        profileForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const user = JSON.parse(localStorage.getItem('todo_user_session') || '{}');
            const name = document.getElementById('profileName').value.trim();
            const email = document.getElementById('profileEmail').value.trim();
            const password = document.getElementById('profilePassword').value;

            const payload = { name, email };
            if (password) payload.password = password;

            try {
                const token = JSON.parse(localStorage.getItem('todo_user_session') || '{}').token;
                const res = await fetch(`http://localhost:3000/api/users/${user.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
                    body: JSON.stringify(payload)
                });
                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.error || 'Update failed');
                }
                const updated = await res.json();
                localStorage.setItem('todo_user_session', JSON.stringify(updated.user));
                const userNameEl = document.getElementById('userName');
                if (userNameEl) userNameEl.textContent = updated.user.name || updated.user.email;
                window.showToast('Profile updated', 'success');
                closeProfileModal();
            } catch (err) {
                if (err.message.includes('Failed to fetch')) {
                    const updatedUser = { ...user, name, email };
                    localStorage.setItem('todo_user_session', JSON.stringify(updatedUser));
                    const userNameEl = document.getElementById('userName');
                    if (userNameEl) userNameEl.textContent = name || email;
                    window.showToast('Profile updated (offline)', 'success');
                    closeProfileModal();
                } else {
                    window.showToast(err.message, 'error');
                }
            }
        });
    }
});

// === Settings Modal ===
window.openSettingsModal = function() {
    updateThemeToggleUI();
    document.getElementById('settingsModal').classList.replace('hidden', 'flex');
};

window.closeSettingsModal = function() {
    document.getElementById('settingsModal').classList.replace('flex', 'hidden');
};

// === Delete Account ===
window.deleteAccount = async function() {
    if (!confirm('Are you sure you want to permanently delete your account? All tasks and workspaces will be lost.')) return;
    if (!confirm('This cannot be undone. Continue?')) return;

    const user = JSON.parse(localStorage.getItem('todo_user_session') || '{}');
    try {
        if (typeof TodoAPI !== 'undefined' && user.id) {
            const token = JSON.parse(localStorage.getItem('todo_user_session') || '{}').token;
            await fetch(`http://localhost:3000/api/users/${user.id}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token } });
        }
    } catch (e) {
        // offline — proceed with local delete
    }

    localStorage.removeItem('todo_user_session');
    localStorage.removeItem('todo_theme');
    if (window.showToast) window.showToast('Account deleted', 'info');
    setTimeout(() => window.location.href = '../index.html', 500);
};