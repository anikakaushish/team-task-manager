const state = {
  token: localStorage.getItem('ttm_token'),
  user: JSON.parse(localStorage.getItem('ttm_user') || 'null'),
  projects: [],
  tasks: [],
  users: [],
  currentProjectId: null,
  selectedTaskId: null,
  authMode: 'login'
};

const app = document.querySelector('#app');

function setSession({ token, user }) {
  state.token = token;
  state.user = user;
  localStorage.setItem('ttm_token', token);
  localStorage.setItem('ttm_user', JSON.stringify(user));
}

function clearSession() {
  state.token = null;
  state.user = null;
  localStorage.removeItem('ttm_token');
  localStorage.removeItem('ttm_user');
}

function toast(message) {
  const node = document.createElement('div');
  node.className = 'toast';
  node.textContent = message;
  document.body.appendChild(node);
  setTimeout(() => node.remove(), 3200);
}

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;

  const response = await fetch(`/api${path}`, { ...options, headers });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

function statusLabel(status) {
  return {
    todo: 'To do',
    in_progress: 'In progress',
    done: 'Done'
  }[status] || status;
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  }[char]));
}

function formValue(form, name) {
  const value = new FormData(form).get(name);
  return typeof value === 'string' ? value.trim() : value;
}

function renderAuth() {
  app.innerHTML = `
    <main class="auth-wrap">
      <section class="auth-panel">
        <div class="brand">
          <div class="brand-mark">TT</div>
          <div>
            <h1>Team Task Manager</h1>
            <p>Projects, ownership, status, and accountability in one place.</p>
          </div>
        </div>
        <div class="tabs">
          <button class="tab ${state.authMode === 'login' ? 'active' : ''}" data-auth-tab="login">Login</button>
          <button class="tab ${state.authMode === 'signup' ? 'active' : ''}" data-auth-tab="signup">Signup</button>
        </div>
        <form id="authForm">
          <div class="field ${state.authMode === 'login' ? 'hidden' : ''}">
            <label for="name">Name</label>
            <input id="name" name="name" autocomplete="name">
          </div>
          <div class="field">
            <label for="email">Email</label>
            <input id="email" name="email" type="email" autocomplete="email" required>
          </div>
          <div class="field">
            <label for="password">Password</label>
            <input id="password" name="password" type="password" autocomplete="${state.authMode === 'login' ? 'current-password' : 'new-password'}" required>
          </div>
          <div class="field ${state.authMode === 'login' ? 'hidden' : ''}">
            <label for="role">Account role</label>
            <select id="role" name="role">
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <button class="btn full" type="submit">${state.authMode === 'login' ? 'Login' : 'Create account'}</button>
        </form>
      </section>
    </main>
  `;
}

function renderApp() {
  const current = state.projects.find((project) => project.id === state.currentProjectId);
  const projectMembers = current?.members || [];
  const canAdmin = current?.project_role === 'admin';
  const stats = buildStats();

  app.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div class="brand">
          <div class="brand-mark">TT</div>
          <div>
            <h1>Team Task Manager</h1>
            <p>${state.projects.length} project${state.projects.length === 1 ? '' : 's'} active</p>
          </div>
        </div>
        <div class="userbar">
          <span>${escapeHtml(state.user.name)} · ${escapeHtml(state.user.email)}</span>
          <span class="role-pill">${escapeHtml(state.user.role)}</span>
          <button class="btn secondary" id="logoutBtn">Logout</button>
        </div>
      </header>
      <div class="layout">
        <aside>
          <section class="panel">
            <h2>Create project</h2>
            <form id="projectForm">
              <div class="field">
                <label for="projectName">Project name</label>
                <input id="projectName" name="name" required minlength="2">
              </div>
              <div class="field">
                <label for="projectDescription">Description</label>
                <textarea id="projectDescription" name="description"></textarea>
              </div>
              <button class="btn full" type="submit">Create project</button>
            </form>
          </section>
          <section class="panel">
            <h2>Projects</h2>
            <div class="project-list">
              ${state.projects.length ? state.projects.map((project) => `
                <button class="project-item ${project.id === state.currentProjectId ? 'active' : ''}" data-project-id="${project.id}">
                  <strong>${escapeHtml(project.name)}</strong>
                  <span class="muted">${project.completed_count || 0}/${project.task_count || 0} tasks done · ${project.project_role}</span>
                </button>
              `).join('') : '<div class="empty">Create your first project to start assigning work.</div>'}
            </div>
          </section>
          ${current ? `
            <section class="panel">
              <h2>Team</h2>
              ${canAdmin ? `
                <form id="memberForm">
                  <div class="field">
                    <label for="memberEmail">Member email</label>
                    <input id="memberEmail" name="email" type="email" required>
                  </div>
                  <div class="field">
                    <label for="memberRole">Project role</label>
                    <select id="memberRole" name="role">
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <button class="btn full" type="submit">Add member</button>
                </form>
              ` : ''}
              <div class="members">
                ${projectMembers.map((member) => `
                  <div class="member">
                    <span>
                      <strong>${escapeHtml(member.name)}</strong><br>
                      <small class="muted">${escapeHtml(member.email)}</small>
                    </span>
                    <span class="role-pill">${escapeHtml(member.project_role)}</span>
                  </div>
                `).join('')}
              </div>
            </section>
          ` : ''}
        </aside>
        <main class="main">
          <section class="stats">
            ${[
              ['Total', stats.total],
              ['In progress', stats.in_progress],
              ['Done', stats.done],
              ['Overdue', stats.overdue],
              ['Mine open', stats.assigned_open]
            ].map(([label, value]) => `<div class="stat"><span>${label}</span><strong>${value}</strong></div>`).join('')}
          </section>
          <section class="panel">
            <div class="toolbar">
              <div>
                <h2>${current ? escapeHtml(current.name) : 'Task board'}</h2>
                <p class="muted">${current ? escapeHtml(current.description || 'No description yet.') : 'Select or create a project.'}</p>
              </div>
            </div>
            ${current ? taskForm(current, projectMembers, canAdmin) : ''}
            ${current ? taskBoard(current) : '<div class="empty">A project board will appear here.</div>'}
          </section>
        </main>
      </div>
    </div>
  `;
}

function taskForm(project, members, canAdmin) {
  if (!canAdmin) {
    return '<p class="muted">Members can update the status of tasks assigned to them.</p>';
  }

  const editing = state.tasks.find((task) => task.id === state.selectedTaskId);
  return `
    <form id="taskForm" class="stack">
      <input type="hidden" name="taskId" value="${editing?.id || ''}">
      <div class="grid-2">
        <div class="field">
          <label for="taskTitle">Task title</label>
          <input id="taskTitle" name="title" required minlength="2" value="${escapeHtml(editing?.title || '')}">
        </div>
        <div class="field">
          <label for="assignee">Assignee</label>
          <select id="assignee" name="assignee_id">
            <option value="">Unassigned</option>
            ${members.map((member) => `<option value="${member.id}" ${editing?.assignee_id === member.id ? 'selected' : ''}>${escapeHtml(member.name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label for="dueDate">Due date</label>
          <input id="dueDate" name="due_date" type="date" value="${editing?.due_date ? editing.due_date.slice(0, 10) : ''}">
        </div>
        <div class="field">
          <label for="priority">Priority</label>
          <select id="priority" name="priority">
            ${['low', 'medium', 'high'].map((value) => `<option value="${value}" ${editing?.priority === value ? 'selected' : ''}>${value}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="field">
        <label for="description">Description</label>
        <textarea id="description" name="description">${escapeHtml(editing?.description || '')}</textarea>
      </div>
      <div class="card-actions">
        <button class="btn" type="submit">${editing ? 'Save task' : 'Create task'}</button>
        ${editing ? '<button class="btn secondary" type="button" id="cancelEdit">Cancel</button>' : ''}
      </div>
    </form>
    <hr>
  `;
}

function taskBoard(project) {
  const tasks = state.tasks.filter((task) => task.project_id === project.id);
  const columns = ['todo', 'in_progress', 'done'];
  return `
    <div class="task-board">
      ${columns.map((status) => {
        const items = tasks.filter((task) => task.status === status);
        return `
          <section class="column">
            <h3>${statusLabel(status)} <span>${items.length}</span></h3>
            ${items.length ? items.map(taskCard).join('') : '<div class="empty">No tasks</div>'}
          </section>
        `;
      }).join('')}
    </div>
  `;
}

function taskCard(task) {
  const project = state.projects.find((item) => item.id === task.project_id);
  const canAdmin = project?.project_role === 'admin';
  const canMove = canAdmin || task.assignee_id === state.user.id;
  return `
    <article class="task-card">
      <header>
        <h4>${escapeHtml(task.title)}</h4>
        <span class="priority ${task.priority}">${task.priority}</span>
      </header>
      ${task.description ? `<p>${escapeHtml(task.description)}</p>` : ''}
      <div class="meta">
        <span>${escapeHtml(task.assignee_name || 'Unassigned')}</span>
        <span>${task.due_date ? `Due ${new Date(task.due_date).toLocaleDateString()}` : 'No due date'}</span>
      </div>
      <div class="card-actions">
        <span class="status ${task.status}">${statusLabel(task.status)}</span>
        ${canMove ? `
          <button class="btn secondary" data-task-status="${task.id}" data-status="todo">To do</button>
          <button class="btn secondary" data-task-status="${task.id}" data-status="in_progress">Progress</button>
          <button class="btn secondary" data-task-status="${task.id}" data-status="done">Done</button>
        ` : ''}
        ${canAdmin ? `
          <button class="btn secondary" data-edit-task="${task.id}">Edit</button>
          <button class="btn danger" data-delete-task="${task.id}">Delete</button>
        ` : ''}
      </div>
    </article>
  `;
}

function buildStats() {
  const visible = state.tasks;
  return {
    total: visible.length,
    todo: visible.filter((task) => task.status === 'todo').length,
    in_progress: visible.filter((task) => task.status === 'in_progress').length,
    done: visible.filter((task) => task.status === 'done').length,
    overdue: visible.filter((task) => task.status !== 'done' && task.due_date && task.due_date.slice(0, 10) < new Date().toISOString().slice(0, 10)).length,
    assigned_open: visible.filter((task) => task.assignee_id === state.user.id && task.status !== 'done').length
  };
}

async function refresh() {
  const [projectsData, tasksData, usersData] = await Promise.all([
    api('/projects'),
    api('/tasks'),
    api('/users')
  ]);
  state.projects = projectsData.projects;
  state.tasks = tasksData.tasks;
  state.users = usersData.users;
  if (!state.currentProjectId && state.projects[0]) {
    state.currentProjectId = state.projects[0].id;
  }
  if (state.currentProjectId) {
    await loadProjectDetails(state.currentProjectId);
  }
  renderApp();
}

async function loadProjectDetails(projectId) {
  const data = await api(`/projects/${projectId}`);
  state.projects = state.projects.map((project) => (
    project.id === projectId ? { ...project, ...data.project, members: data.members } : project
  ));
}

async function init() {
  if (!state.token) {
    renderAuth();
    return;
  }

  try {
    const data = await api('/auth/me');
    state.user = data.user;
    localStorage.setItem('ttm_user', JSON.stringify(data.user));
    await refresh();
  } catch (error) {
    clearSession();
    toast(error.message);
    renderAuth();
  }
}

document.addEventListener('click', async (event) => {
  const authTab = event.target.closest('[data-auth-tab]');
  if (authTab) {
    state.authMode = authTab.dataset.authTab;
    renderAuth();
    return;
  }

  if (event.target.id === 'logoutBtn') {
    clearSession();
    renderAuth();
    return;
  }

  const projectButton = event.target.closest('[data-project-id]');
  if (projectButton) {
    state.currentProjectId = projectButton.dataset.projectId;
    state.selectedTaskId = null;
    await loadProjectDetails(state.currentProjectId);
    renderApp();
    return;
  }

  const editButton = event.target.closest('[data-edit-task]');
  if (editButton) {
    state.selectedTaskId = editButton.dataset.editTask;
    renderApp();
    document.querySelector('#taskTitle')?.focus();
    return;
  }

  if (event.target.id === 'cancelEdit') {
    state.selectedTaskId = null;
    renderApp();
    return;
  }

  const statusButton = event.target.closest('[data-task-status]');
  if (statusButton) {
    try {
      await api(`/tasks/${statusButton.dataset.taskStatus}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: statusButton.dataset.status })
      });
      await refresh();
    } catch (error) {
      toast(error.message);
    }
    return;
  }

  const deleteButton = event.target.closest('[data-delete-task]');
  if (deleteButton && confirm('Delete this task?')) {
    try {
      await api(`/tasks/${deleteButton.dataset.deleteTask}`, { method: 'DELETE' });
      await refresh();
    } catch (error) {
      toast(error.message);
    }
  }
});

document.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;

  try {
    if (form.id === 'authForm') {
      const payload = {
        email: formValue(form, 'email'),
        password: formValue(form, 'password')
      };
      if (state.authMode === 'signup') {
        payload.name = formValue(form, 'name');
        payload.role = formValue(form, 'role');
      }
      const data = await api(`/auth/${state.authMode}`, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      setSession(data);
      await refresh();
      return;
    }

    if (form.id === 'projectForm') {
      const data = await api('/projects', {
        method: 'POST',
        body: JSON.stringify({
          name: formValue(form, 'name'),
          description: formValue(form, 'description')
        })
      });
      state.currentProjectId = data.project.id;
      await refresh();
      return;
    }

    if (form.id === 'memberForm') {
      await api(`/projects/${state.currentProjectId}/members`, {
        method: 'POST',
        body: JSON.stringify({
          email: formValue(form, 'email'),
          role: formValue(form, 'role')
        })
      });
      form.reset();
      await refresh();
      return;
    }

    if (form.id === 'taskForm') {
      const taskId = formValue(form, 'taskId');
      const payload = {
        title: formValue(form, 'title'),
        description: formValue(form, 'description'),
        assignee_id: formValue(form, 'assignee_id') || null,
        due_date: formValue(form, 'due_date') || null,
        priority: formValue(form, 'priority')
      };
      if (!taskId) {
        payload.project_id = state.currentProjectId;
      }
      await api(taskId ? `/tasks/${taskId}` : '/tasks', {
        method: taskId ? 'PATCH' : 'POST',
        body: JSON.stringify(payload)
      });
      state.selectedTaskId = null;
      await refresh();
    }
  } catch (error) {
    toast(error.message);
  }
});

init();
