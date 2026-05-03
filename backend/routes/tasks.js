const express = require('express');
const db = require('../database');
const { authenticate } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);

async function hasAccess(projectId, userId, userRole) {
  if (userRole === 'admin') return true;
  const m = await db.getAsync('SELECT id FROM project_members WHERE project_id=? AND user_id=?', [projectId, userId]);
  return !!m;
}
async function isAdmin(projectId, userId, userRole) {
  if (userRole === 'admin') return true;
  const m = await db.getAsync('SELECT role FROM project_members WHERE project_id=? AND user_id=?', [projectId, userId]);
  return m && m.role === 'admin';
}

router.get('/dashboard', async (req, res) => {
  const uid = req.user.id;
  const isGlobalAdmin = req.user.role === 'admin';
  const today = new Date().toISOString().split('T')[0];
  const cond = isGlobalAdmin ? '1=1' : `t.project_id IN (SELECT project_id FROM project_members WHERE user_id=${uid})`;
  try {
    const [total, mine, overdue, done, inprog, todo, review, projCount] = await Promise.all([
      db.getAsync(`SELECT COUNT(*) as c FROM tasks t WHERE ${cond}`),
      db.getAsync(`SELECT COUNT(*) as c FROM tasks t WHERE t.assignee_id=?`, [uid]),
      db.getAsync(`SELECT COUNT(*) as c FROM tasks t WHERE ${cond} AND t.due_date<? AND t.status!='done'`, [today]),
      db.getAsync(`SELECT COUNT(*) as c FROM tasks t WHERE ${cond} AND t.status='done'`),
      db.getAsync(`SELECT COUNT(*) as c FROM tasks t WHERE ${cond} AND t.status='in_progress'`),
      db.getAsync(`SELECT COUNT(*) as c FROM tasks t WHERE ${cond} AND t.status='todo'`),
      db.getAsync(`SELECT COUNT(*) as c FROM tasks t WHERE ${cond} AND t.status='review'`),
      isGlobalAdmin ? db.getAsync('SELECT COUNT(*) as c FROM projects') : db.getAsync('SELECT COUNT(*) as c FROM project_members WHERE user_id=?', [uid]),
    ]);
    const recentTasks = await db.allAsync(`SELECT t.*,u.name as assignee_name,p.name as project_name FROM tasks t LEFT JOIN users u ON t.assignee_id=u.id JOIN projects p ON t.project_id=p.id WHERE ${cond} ORDER BY t.updated_at DESC LIMIT 5`);
    const overdueTasks = await db.allAsync(`SELECT t.*,u.name as assignee_name,p.name as project_name FROM tasks t LEFT JOIN users u ON t.assignee_id=u.id JOIN projects p ON t.project_id=p.id WHERE ${cond} AND t.due_date<? AND t.status!='done' ORDER BY t.due_date ASC LIMIT 5`, [today]);
    res.json({
      stats: { totalTasks: total.c, myTasks: mine.c, overdueTasks: overdue.c, doneTasks: done.c, inProgressTasks: inprog.c, todoTasks: todo.c, reviewTasks: review.c, totalProjects: projCount.c },
      recentTasks, overdueTasks
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/', async (req, res) => {
  const { project_id, status, priority, assignee_id } = req.query;
  const uid = req.user.id;
  const isGlobalAdmin = req.user.role === 'admin';
  let sql = `SELECT t.*,u.name as assignee_name,c.name as creator_name,p.name as project_name FROM tasks t LEFT JOIN users u ON t.assignee_id=u.id JOIN users c ON t.creator_id=c.id JOIN projects p ON t.project_id=p.id`;
  const params = [];
  if (!isGlobalAdmin) { sql += ' JOIN project_members pm ON pm.project_id=t.project_id AND pm.user_id=?'; params.push(uid); }
  sql += ' WHERE 1=1';
  if (project_id) { sql += ' AND t.project_id=?'; params.push(project_id); }
  if (status) { sql += ' AND t.status=?'; params.push(status); }
  if (priority) { sql += ' AND t.priority=?'; params.push(priority); }
  if (assignee_id) { sql += ' AND t.assignee_id=?'; params.push(assignee_id); }
  sql += ' ORDER BY t.created_at DESC';
  try { res.json(await db.allAsync(sql, params)); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const t = await db.getAsync('SELECT t.*,u.name as assignee_name,c.name as creator_name,p.name as project_name FROM tasks t LEFT JOIN users u ON t.assignee_id=u.id JOIN users c ON t.creator_id=c.id JOIN projects p ON t.project_id=p.id WHERE t.id=?', [req.params.id]);
    if (!t) return res.status(404).json({ error: 'Not found' });
    if (!await hasAccess(t.project_id, req.user.id, req.user.role)) return res.status(403).json({ error: 'Access denied' });
    const comments = await db.allAsync('SELECT cm.*,u.name as user_name FROM comments cm JOIN users u ON cm.user_id=u.id WHERE cm.task_id=? ORDER BY cm.created_at ASC', [t.id]);
    res.json({ ...t, comments });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', async (req, res) => {
  const { title, description, status, priority, project_id, assignee_id, due_date } = req.body;
  if (!title) return res.status(400).json({ error: 'Title required' });
  if (!project_id) return res.status(400).json({ error: 'project_id required' });
  try {
    const p = await db.getAsync('SELECT * FROM projects WHERE id=?', [project_id]);
    if (!p) return res.status(404).json({ error: 'Project not found' });
    if (!await hasAccess(project_id, req.user.id, req.user.role)) return res.status(403).json({ error: 'Access denied' });
    const r = await db.runAsync('INSERT INTO tasks(title,description,status,priority,project_id,assignee_id,creator_id,due_date) VALUES(?,?,?,?,?,?,?,?)',
      [title, description || null, status || 'todo', priority || 'medium', project_id, assignee_id || null, req.user.id, due_date || null]);
    const task = await db.getAsync('SELECT t.*,u.name as assignee_name,c.name as creator_name,p.name as project_name FROM tasks t LEFT JOIN users u ON t.assignee_id=u.id JOIN users c ON t.creator_id=c.id JOIN projects p ON t.project_id=p.id WHERE t.id=?', [r.lastID]);
    res.status(201).json(task);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const t = await db.getAsync('SELECT * FROM tasks WHERE id=?', [id]);
    if (!t) return res.status(404).json({ error: 'Not found' });
    if (!await hasAccess(t.project_id, req.user.id, req.user.role)) return res.status(403).json({ error: 'Access denied' });
    const canFull = await isAdmin(t.project_id, req.user.id, req.user.role) || t.creator_id === req.user.id;
    const { title, description, status, priority, assignee_id, due_date } = req.body;
    await db.runAsync('UPDATE tasks SET title=?,description=?,status=?,priority=?,assignee_id=?,due_date=?,updated_at=CURRENT_TIMESTAMP WHERE id=?', [
      canFull ? (title || t.title) : t.title,
      canFull ? (description ?? t.description) : t.description,
      status || t.status,
      canFull ? (priority || t.priority) : t.priority,
      canFull ? (assignee_id !== undefined ? assignee_id : t.assignee_id) : t.assignee_id,
      canFull ? (due_date ?? t.due_date) : t.due_date,
      id
    ]);
    res.json(await db.getAsync('SELECT t.*,u.name as assignee_name,c.name as creator_name,p.name as project_name FROM tasks t LEFT JOIN users u ON t.assignee_id=u.id JOIN users c ON t.creator_id=c.id JOIN projects p ON t.project_id=p.id WHERE t.id=?', [id]));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const t = await db.getAsync('SELECT * FROM tasks WHERE id=?', [id]);
    if (!t) return res.status(404).json({ error: 'Not found' });
    if (t.creator_id !== req.user.id && !await isAdmin(t.project_id, req.user.id, req.user.role)) return res.status(403).json({ error: 'Forbidden' });
    await db.runAsync('DELETE FROM tasks WHERE id=?', [id]);
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:id/comments', async (req, res) => {
  const id = parseInt(req.params.id);
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: 'Content required' });
  try {
    const t = await db.getAsync('SELECT * FROM tasks WHERE id=?', [id]);
    if (!t) return res.status(404).json({ error: 'Not found' });
    if (!await hasAccess(t.project_id, req.user.id, req.user.role)) return res.status(403).json({ error: 'Access denied' });
    const r = await db.runAsync('INSERT INTO comments(task_id,user_id,content) VALUES(?,?,?)', [id, req.user.id, content]);
    res.status(201).json(await db.getAsync('SELECT cm.*,u.name as user_name FROM comments cm JOIN users u ON cm.user_id=u.id WHERE cm.id=?', [r.lastID]));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
