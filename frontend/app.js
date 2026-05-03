// ── State ──────────────────────────────────────────
let currentUser = null;
let currentView = 'dashboard';
let currentProjectId = null;
let editingProjectId = null;
let editingTaskId = null;
let currentTaskId = null;
let allProjects = [];
let allTasksCache = [];

// ── Toast ───────────────────────────────────────────
function toast(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = 'toast toast-' + type;
  el.textContent = msg;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ── Auth UI ─────────────────────────────────────────
function showLogin() {
  document.getElementById('login-form').classList.remove('hidden');
  document.getElementById('signup-form').classList.add('hidden');
}
function showSignup() {
  document.getElementById('signup-form').classList.remove('hidden');
  document.getElementById('login-form').classList.add('hidden');
}
function togglePassword(id, btn) {
  const el = document.getElementById(id);
  el.type = el.type === 'password' ? 'text' : 'password';
  btn.textContent = el.type === 'password' ? '👁' : '🙈';
}

async function handleLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('login-btn');
  const err = document.getElementById('login-error');
  btn.textContent = 'Signing in…'; btn.disabled = true;
  err.classList.add('hidden');
  try {
    const { user, token } = await api.login(
      document.getElementById('login-email').value,
      document.getElementById('login-password').value
    );
    localStorage.setItem('token', token);
    currentUser = user;
    initApp();
  } catch (ex) {
    err.textContent = ex.message; err.classList.remove('hidden');
  } finally { btn.textContent = 'Sign In'; btn.disabled = false; }
}

async function handleSignup(e) {
  e.preventDefault();
  const btn = document.getElementById('signup-btn');
  const err = document.getElementById('signup-error');
  btn.textContent = 'Creating…'; btn.disabled = true;
  err.classList.add('hidden');
  try {
    const { user, token } = await api.signup(
      document.getElementById('signup-name').value,
      document.getElementById('signup-email').value,
      document.getElementById('signup-password').value,
      document.getElementById('signup-role').value
    );
    localStorage.setItem('token', token);
    currentUser = user;
    initApp();
  } catch (ex) {
    err.textContent = ex.message; err.classList.remove('hidden');
  } finally { btn.textContent = 'Create Account'; btn.disabled = false; }
}

function logout() {
  localStorage.removeItem('token');
  currentUser = null;
  document.getElementById('app-page').classList.add('hidden');
  document.getElementById('auth-page').classList.remove('hidden');
  document.getElementById('auth-page').classList.add('active');
  showLogin();
}

// ── App Init ────────────────────────────────────────
function initApp() {
  document.getElementById('auth-page').classList.remove('active');
  document.getElementById('auth-page').classList.add('hidden');
  document.getElementById('app-page').classList.remove('hidden');

  const initials = currentUser.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  document.getElementById('topbar-avatar').textContent = initials;
  document.getElementById('sidebar-avatar').textContent = initials;
  document.getElementById('sidebar-user-name').textContent = currentUser.name;
  document.getElementById('sidebar-user-role').textContent = currentUser.role;
  document.getElementById('dropdown-name').textContent = currentUser.name;
  document.getElementById('dropdown-role').textContent = currentUser.role;

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  document.getElementById('dash-greeting').textContent = greet + ', ' + currentUser.name.split(' ')[0] + '! 👋';

  if (currentUser.role === 'admin') {
    document.querySelectorAll('.admin-only').forEach(el => el.classList.remove('hidden'));
  }

  navigate('dashboard');
}

// ── Navigation ──────────────────────────────────────
function navigate(view) {
  currentView = view;
  document.querySelectorAll('.view').forEach(v => { v.classList.remove('active'); v.classList.add('hidden'); });
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const viewEl = document.getElementById('view-' + view);
  if (viewEl) { viewEl.classList.remove('hidden'); viewEl.classList.add('active'); }

  const navEl = document.getElementById('nav-' + view);
  if (navEl) navEl.classList.add('active');

  const titles = { dashboard: 'Dashboard', projects: 'Projects', tasks: 'My Tasks', team: 'Team', 'project-detail': 'Project Detail' };
  document.getElementById('topbar-title').textContent = titles[view] || view;

  const primaryBtns = { dashboard: '+ New Project', projects: '+ New Project', tasks: '+ New Task', team: '' };
  document.getElementById('topbar-primary-btn').textContent = primaryBtns[view] || '+ New Project';
  document.getElementById('topbar-primary-btn').style.display = primaryBtns[view] === '' ? 'none' : '';

  if (view === 'dashboard') loadDashboard();
  else if (view === 'projects') loadProjects();
  else if (view === 'tasks') loadMyTasks();
  else if (view === 'team') loadTeam();

  document.getElementById('sidebar').classList.remove('open');
}

function handlePrimaryAction() {
  if (currentView === 'tasks') openTaskModal();
  else openProjectModal();
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}
function toggleUserMenu() {
  document.getElementById('user-dropdown').classList.toggle('hidden');
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('.user-menu')) {
    document.getElementById('user-dropdown')?.classList.add('hidden');
  }
});

// ── Dashboard ───────────────────────────────────────
async function loadDashboard() {
  try {
    const data = await api.getDashboard();
    const s = data.stats;
    document.getElementById('stat-total').textContent = s.totalTasks;
    document.getElementById('stat-mine').textContent = s.myTasks;
    document.getElementById('stat-done').textContent = s.doneTasks;
    document.getElementById('stat-overdue').textContent = s.overdueTasks;
    document.getElementById('stat-inprogress').textContent = s.inProgressTasks;
    document.getElementById('stat-projects').textContent = s.totalProjects;

    const recentEl = document.getElementById('recent-tasks-list');
    recentEl.innerHTML = data.recentTasks.length
      ? data.recentTasks.map(t => `
        <div class="task-mini" onclick="openTaskDetail(${t.id})">
          <div style="flex:1">
            <div class="task-mini-title">${t.title}</div>
            <div class="task-mini-meta">${t.project_name} · ${t.assignee_name || 'Unassigned'}</div>
          </div>
          <span class="badge badge-${t.status}">${statusLabel(t.status)}</span>
        </div>`).join('')
      : '<p style="color:var(--text-muted);font-size:13px">No recent tasks.</p>';

    const overdueEl = document.getElementById('overdue-tasks-list');
    overdueEl.innerHTML = data.overdueTasks.length
      ? data.overdueTasks.map(t => `
        <div class="task-mini" onclick="openTaskDetail(${t.id})">
          <div style="flex:1">
            <div class="task-mini-title">${t.title}</div>
            <div class="task-mini-meta">${t.project_name} · Due ${t.due_date}</div>
          </div>
          <span class="badge badge-urgent">Overdue</span>
        </div>`).join('')
      : '<p style="color:var(--text-muted);font-size:13px">No overdue tasks! 🎉</p>';

    const total = s.totalTasks || 1;
    document.getElementById('progress-bars').innerHTML = [
      { label: 'To Do', count: s.todoTasks, color: '#94a3b8' },
      { label: 'In Progress', count: s.inProgressTasks, color: '#f59e0b' },
      { label: 'Review', count: s.reviewTasks, color: '#06b6d4' },
      { label: 'Done', count: s.doneTasks, color: '#10b981' },
    ].map(b => `
      <div class="progress-row">
        <span class="progress-label">${b.label}</span>
        <div class="progress-bar-wrap">
          <div class="progress-bar-fill" style="width:${Math.round(b.count/total*100)}%;background:${b.color}"></div>
        </div>
        <span class="progress-count">${b.count}</span>
      </div>`).join('');
  } catch (ex) { toast(ex.message, 'error'); }
}

// -- Helpers ------------------------------------------
function statusLabel(s){return{todo:'To Do',in_progress:'In Progress',review:'Review',done:'Done'}[s]||s}
function priorityLabel(p){return{low:'Low',medium:'Medium',high:'High',urgent:'Urgent'}[p]||p}
function formatDate(d){if(!d)return'No date';const dt=new Date(d);return dt.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}
function isOverdue(d){return d&&new Date(d)<new Date()&&new Date(d).toDateString()!==new Date().toDateString()}
function closeModal(id){document.getElementById(id).classList.add('hidden')}
function closeModalOnOverlay(e,id){if(e.target===e.currentTarget)closeModal(id)}

// -- Projects -----------------------------------------
async function loadProjects(){
  try{
    allProjects=await api.getProjects();
    renderProjects(allProjects);
  }catch(ex){toast(ex.message,'error')}
}

function renderProjects(projects){
  const el=document.getElementById('projects-grid');
  if(!projects.length){el.innerHTML='<div style="grid-column:1/-1;text-align:center;padding:60px;color:var(--text-muted)"><p style="font-size:48px">??</p><p>No projects yet. Create your first project!</p></div>';return}
  el.innerHTML=projects.map(p=>{
    const pct=p.task_count?Math.round(p.completed_tasks/p.task_count*100):0;
    return`<div class="project-card" onclick="openProjectDetail(${p.id})">
      <div class="pc-header">
        <span class="pc-name">${p.name}</span>
        <span class="badge badge-${p.status}">${p.status.replace('_',' ')}</span>
      </div>
      <p class="pc-desc">${p.description||'No description'}</p>
      <div class="pc-stats">
        <span class="pc-stat"><span>${p.task_count}</span> tasks</span>
        <span class="pc-stat"><span>${p.member_count}</span> members</span>
        <span class="pc-stat"><span>${pct}%</span> done</span>
      </div>
      <div class="pc-progress">
        <div class="pc-progress-label"><span>Progress</span><span>${p.completed_tasks}/${p.task_count}</span></div>
        <div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:${pct}%;background:linear-gradient(90deg,#6366f1,#8b5cf6)"></div></div>
      </div>
      <p class="pc-due">?? ${p.owner_name}${p.due_date?' � Due '+formatDate(p.due_date):''}</p>
    </div>`}).join('')
}

function filterProjects(){
  const q=document.getElementById('project-search').value.toLowerCase();
  renderProjects(allProjects.filter(p=>p.name.toLowerCase().includes(q)||(p.description||'').toLowerCase().includes(q)))
}

async function openProjectDetail(id){
  currentProjectId=id;
  navigate('project-detail');
  try{
    const p=await api.getProject(id);
    document.getElementById('topbar-title').textContent=p.name;
    const pct=p.tasks.length?Math.round(p.tasks.filter(t=>t.status==='done').length/p.tasks.length*100):0;
    document.getElementById('project-detail-header').innerHTML=`
      <div style="display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:12px">
        <div>
          <h2 style="font-size:20px;font-weight:700;margin-bottom:6px">${p.name}</h2>
          <p style="color:var(--text-muted);font-size:14px">${p.description||''}</p>
        </div>
        <div style="display:flex;gap:10px;align-items:center">
          <span class="badge badge-${p.status}">${p.status.replace('_',' ')}</span>
          ${p.due_date?`<span style="font-size:13px;color:var(--text-muted)">Due ${formatDate(p.due_date)}</span>`:''}
        </div>
      </div>
      <div style="margin-top:14px">
        <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-bottom:4px"><span>Progress</span><span>${pct}%</span></div>
        <div class="progress-bar-wrap" style="height:10px"><div class="progress-bar-fill" style="width:${pct}%;background:linear-gradient(90deg,#6366f1,#8b5cf6)"></div></div>
      </div>`;

    // Kanban
    const cols=['todo','in_progress','review','done'];
    const colNames={'todo':'To Do','in_progress':'In Progress','review':'Review','done':'Done'};
    const colColors={'todo':'#94a3b8','in_progress':'#f59e0b','review':'#06b6d4','done':'#10b981'};
    document.getElementById('kanban-board').innerHTML=cols.map(col=>{
      const cards=p.tasks.filter(t=>t.status===col);
      return`<div class="kanban-col">
        <div class="kanban-col-header">
          <span class="kanban-col-title" style="color:${colColors[col]}">${colNames[col]}</span>
          <span class="kanban-count">${cards.length}</span>
        </div>
        <div class="kanban-cards">
          ${cards.map(t=>`<div class="kanban-card" onclick="openTaskDetail(${t.id})">
            <div class="kc-title">${t.title}</div>
            <span class="badge badge-${t.priority}">${priorityLabel(t.priority)}</span>
            <div class="kc-meta">
              <span class="kc-assignee">?? ${t.assignee_name||'Unassigned'}</span>
              ${t.due_date?`<span class="kc-due ${isOverdue(t.due_date)?'overdue':''}">${formatDate(t.due_date)}</span>`:''}
            </div>
          </div>`).join('')}
        </div>
      </div>`}).join('');

    // Members
    document.getElementById('project-members-list').innerHTML=p.members.map(m=>`
      <div class="member-item">
        <div class="member-avatar">${m.name.substring(0,2).toUpperCase()}</div>
        <div style="flex:1">
          <div class="member-name">${m.name}</div>
          <div class="member-role">${m.email}</div>
        </div>
        <span class="badge badge-${m.project_role}">${m.project_role}</span>
      </div>`).join('');
  }catch(ex){toast(ex.message,'error')}
}

// Project Modal
function openProjectModal(id){
  editingProjectId=id||null;
  document.getElementById('project-modal-title').textContent=id?'Edit Project':'New Project';
  document.getElementById('pm-submit').textContent=id?'Update':'Create Project';
  if(!id){document.getElementById('pm-name').value='';document.getElementById('pm-desc').value='';document.getElementById('pm-status').value='active';document.getElementById('pm-due').value='';}
  document.getElementById('project-modal').classList.remove('hidden');
  setTimeout(()=>document.getElementById('pm-name').focus(),100);
}

async function handleProjectSubmit(e){
  e.preventDefault();
  const data={name:document.getElementById('pm-name').value,description:document.getElementById('pm-desc').value,status:document.getElementById('pm-status').value,due_date:document.getElementById('pm-due').value||null};
  try{
    if(editingProjectId){await api.updateProject(editingProjectId,data);toast('Project updated!','success');}
    else{await api.createProject(data);toast('Project created!','success');}
    closeModal('project-modal');
    loadProjects();
  }catch(ex){toast(ex.message,'error')}
}

// Add Member Modal
async function openAddMemberModal(){
  try{
    const users=await api.getUsers();
    const project=await api.getProject(currentProjectId);
    const memberIds=project.members.map(m=>m.id);
    const available=users.filter(u=>!memberIds.includes(u.id));
    document.getElementById('amm-user').innerHTML='<option value="">Choose user...</option>'+available.map(u=>`<option value="${u.id}">${u.name} (${u.email})</option>`).join('');
    document.getElementById('add-member-modal').classList.remove('hidden');
  }catch(ex){toast(ex.message,'error')}
}

async function handleAddMember(e){
  e.preventDefault();
  const userId=document.getElementById('amm-user').value;
  const role=document.getElementById('amm-role').value;
  try{
    await api.addMember(currentProjectId,userId,role);
    toast('Member added!','success');
    closeModal('add-member-modal');
    openProjectDetail(currentProjectId);
  }catch(ex){toast(ex.message,'error')}
}

// -- Tasks ---------------------------------------------
async function loadMyTasks(){
  try{
    const params={assignee_id:currentUser.id};
    const status=document.getElementById('filter-status').value;
    const priority=document.getElementById('filter-priority').value;
    if(status)params.status=status;
    if(priority)params.priority=priority;
    allTasksCache=await api.getTasks(params);
    renderTasksList(allTasksCache);
  }catch(ex){toast(ex.message,'error')}
}

function renderTasksList(tasks){
  const el=document.getElementById('tasks-list');
  if(!tasks.length){el.innerHTML='<div style="text-align:center;padding:60px;color:var(--text-muted)"><p style="font-size:48px">?</p><p>No tasks found.</p></div>';return}
  el.innerHTML=tasks.map(t=>`
    <div class="task-row" onclick="openTaskDetail(${t.id})">
      <div style="flex:1">
        <div class="tr-title">${t.title}</div>
        <div class="tr-project" style="margin-top:3px">${t.project_name}</div>
      </div>
      <span class="badge badge-${t.priority}">${priorityLabel(t.priority)}</span>
      <span class="badge badge-${t.status}">${statusLabel(t.status)}</span>
      <span class="tr-due ${isOverdue(t.due_date)&&t.status!=='done'?'overdue':''}">${t.due_date?formatDate(t.due_date):'No due date'}</span>
    </div>`).join('')
}

function filterTasksList(){
  const q=document.getElementById('task-search').value.toLowerCase();
  renderTasksList(allTasksCache.filter(t=>t.title.toLowerCase().includes(q)||(t.project_name||'').toLowerCase().includes(q)))
}

// Task Modal
async function openTaskModal(projectId){
  editingTaskId=null;
  document.getElementById('task-modal-title').textContent='New Task';
  document.getElementById('tm-submit').textContent='Create Task';
  document.getElementById('tm-title').value='';
  document.getElementById('tm-desc').value='';
  document.getElementById('tm-status').value='todo';
  document.getElementById('tm-priority').value='medium';
  document.getElementById('tm-due').value='';
  try{
    const projects=await api.getProjects();
    allProjects=projects;
    document.getElementById('tm-project').innerHTML='<option value="">Select project...</option>'+projects.map(p=>`<option value="${p.id}"${projectId==p.id?' selected':''}>${p.name}</option>`).join('');
    if(projectId)loadProjectMembers();
    document.getElementById('task-modal').classList.remove('hidden');
    setTimeout(()=>document.getElementById('tm-title').focus(),100);
  }catch(ex){toast(ex.message,'error')}
}

async function loadProjectMembers(){
  const pid=document.getElementById('tm-project').value;
  const sel=document.getElementById('tm-assignee');
  sel.innerHTML='<option value="">Unassigned</option>';
  if(!pid)return;
  try{
    const p=await api.getProject(pid);
    sel.innerHTML='<option value="">Unassigned</option>'+p.members.map(m=>`<option value="${m.id}">${m.name}</option>`).join('');
  }catch(ex){}
}

async function handleTaskSubmit(e){
  e.preventDefault();
  const data={
    title:document.getElementById('tm-title').value,
    description:document.getElementById('tm-desc').value,
    status:document.getElementById('tm-status').value,
    priority:document.getElementById('tm-priority').value,
    project_id:document.getElementById('tm-project').value,
    assignee_id:document.getElementById('tm-assignee').value||null,
    due_date:document.getElementById('tm-due').value||null
  };
  try{
    if(editingTaskId){await api.updateTask(editingTaskId,data);toast('Task updated!','success');}
    else{await api.createTask(data);toast('Task created!','success');}
    closeModal('task-modal');
    if(currentView==='tasks')loadMyTasks();
    else if(currentView==='project-detail')openProjectDetail(currentProjectId);
    else loadDashboard();
  }catch(ex){toast(ex.message,'error')}
}

// Task Detail
async function openTaskDetail(id){
  currentTaskId=id;
  try{
    const t=await api.getTask(id);
    document.getElementById('tdm-title').textContent=t.title;
    document.getElementById('tdm-desc').textContent=t.description||'No description';
    document.getElementById('tdm-status').className='badge badge-'+t.status;
    document.getElementById('tdm-status').textContent=statusLabel(t.status);
    document.getElementById('tdm-priority').className='badge badge-'+t.priority;
    document.getElementById('tdm-priority').textContent=priorityLabel(t.priority);
    document.getElementById('tdm-project').textContent=t.project_name;
    document.getElementById('tdm-assignee').textContent=t.assignee_name||'Unassigned';
    document.getElementById('tdm-due').textContent=t.due_date?formatDate(t.due_date):'No due date';
    document.getElementById('tdm-creator').textContent=t.creator_name;
    document.getElementById('tdm-status-buttons').innerHTML=['todo','in_progress','review','done'].map(s=>`
      <button class="status-btn${t.status===s?' active':''}" onclick="quickUpdateStatus(${t.id},'${s}',this)">${statusLabel(s)}</button>`).join('');
    const comments=t.comments||[];
    document.getElementById('tdm-comments').innerHTML=comments.length
      ?comments.map(c=>`<div class="comment-item"><span class="comment-author">${c.user_name}<span class="comment-time">${new Date(c.created_at).toLocaleDateString()}</span></span><p class="comment-text">${c.content}</p></div>`).join('')
      :'<p style="color:var(--text-muted);font-size:13px">No comments yet.</p>';
    document.getElementById('comment-input').value='';
    document.getElementById('task-detail-modal').classList.remove('hidden');
  }catch(ex){toast(ex.message,'error')}
}

async function quickUpdateStatus(id,status,btn){
  try{
    await api.updateTask(id,{status});
    document.querySelectorAll('.status-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tdm-status').className='badge badge-'+status;
    document.getElementById('tdm-status').textContent=statusLabel(status);
    toast('Status updated!','success');
    if(currentView==='project-detail')openProjectDetail(currentProjectId);
    else if(currentView==='tasks')loadMyTasks();
    else loadDashboard();
  }catch(ex){toast(ex.message,'error')}
}

async function addComment(){
  const content=document.getElementById('comment-input').value.trim();
  if(!content)return;
  try{
    await api.addComment(currentTaskId,content);
    openTaskDetail(currentTaskId);
  }catch(ex){toast(ex.message,'error')}
}

function editCurrentTask(){
  closeModal('task-detail-modal');
  openTaskModal();
}

// -- Team ---------------------------------------------
async function loadTeam(){
  try{
    const users=await api.getUsers();
    document.getElementById('team-grid').innerHTML=users.map(u=>`
      <div class="team-card">
        <div class="tc-avatar">${u.name.substring(0,2).toUpperCase()}</div>
        <div class="tc-name">${u.name}</div>
        <div class="tc-email">${u.email}</div>
        <div class="tc-role-wrap"><span class="badge badge-${u.role}">${u.role}</span></div>
      </div>`).join('')
  }catch(ex){toast(ex.message,'error')}
}

// -- Boot ----------------------------------------------
(async()=>{
  const token=localStorage.getItem('token');
  if(token){
    try{
      currentUser=await api.me();
      initApp();
    }catch(ex){
      localStorage.removeItem('token');
      document.getElementById('auth-page').classList.add('active');
    }
  }else{
    document.getElementById('auth-page').classList.add('active');
  }
})();
