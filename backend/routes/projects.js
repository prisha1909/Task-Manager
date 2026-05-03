const express = require('express');
const db = require('../database');
const { authenticate } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);

async function isProjectAdmin(projectId, userId, userRole) {
  if (userRole === 'admin') return true;
  const m = await db.getAsync('SELECT role FROM project_members WHERE project_id=? AND user_id=?', [projectId, userId]);
  return m && m.role === 'admin';
}

router.get('/', async (req, res) => {
  try {
    let projects;
    const base = `SELECT p.*,u.name as owner_name,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id) as task_count,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id AND t.status='done') as completed_tasks,
      (SELECT COUNT(*) FROM project_members pm2 WHERE pm2.project_id=p.id) as member_count
      FROM projects p JOIN users u ON p.owner_id=u.id`;
    if (req.user.role === 'admin') {
      projects = await db.allAsync(base + ' ORDER BY p.created_at DESC');
    } else {
      projects = await db.allAsync(base + ' JOIN project_members pm ON pm.project_id=p.id AND pm.user_id=? ORDER BY p.created_at DESC', [req.user.id]);
    }
    res.json(projects);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const project = await db.getAsync('SELECT p.*,u.name as owner_name FROM projects p JOIN users u ON p.owner_id=u.id WHERE p.id=?', [req.params.id]);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    if (req.user.role !== 'admin') {
      const m = await db.getAsync('SELECT id FROM project_members WHERE project_id=? AND user_id=?', [project.id, req.user.id]);
      if (!m) return res.status(403).json({ error: 'Access denied' });
    }
    const members = await db.allAsync('SELECT u.id,u.name,u.email,u.role as system_role,pm.role as project_role,pm.joined_at FROM project_members pm JOIN users u ON pm.user_id=u.id WHERE pm.project_id=?', [project.id]);
    const tasks = await db.allAsync('SELECT t.*,u.name as assignee_name,c.name as creator_name FROM tasks t LEFT JOIN users u ON t.assignee_id=u.id JOIN users c ON t.creator_id=c.id WHERE t.project_id=? ORDER BY t.created_at DESC', [project.id]);
    res.json({ ...project, members, tasks });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', async (req, res) => {
  const { name, description, due_date } = req.body;
  if (!name) return res.status(400).json({ error: 'Name required' });
  try {
    const r = await db.runAsync('INSERT INTO projects(name,description,due_date,owner_id) VALUES(?,?,?,?)', [name, description || null, due_date || null, req.user.id]);
    await db.runAsync('INSERT INTO project_members(project_id,user_id,role) VALUES(?,?,?)', [r.lastID, req.user.id, 'admin']);
    res.status(201).json(await db.getAsync('SELECT p.*,u.name as owner_name FROM projects p JOIN users u ON p.owner_id=u.id WHERE p.id=?', [r.lastID]));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const p = await db.getAsync('SELECT * FROM projects WHERE id=?', [id]);
    if (!p) return res.status(404).json({ error: 'Not found' });
    if (!await isProjectAdmin(id, req.user.id, req.user.role)) return res.status(403).json({ error: 'Admin only' });
    const { name, description, status, due_date } = req.body;
    await db.runAsync('UPDATE projects SET name=?,description=?,status=?,due_date=? WHERE id=?', [name || p.name, description ?? p.description, status || p.status, due_date ?? p.due_date, id]);
    res.json(await db.getAsync('SELECT p.*,u.name as owner_name FROM projects p JOIN users u ON p.owner_id=u.id WHERE p.id=?', [id]));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const p = await db.getAsync('SELECT * FROM projects WHERE id=?', [id]);
    if (!p) return res.status(404).json({ error: 'Not found' });
    if (p.owner_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'Owner or admin only' });
    await db.runAsync('DELETE FROM projects WHERE id=?', [id]);
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:id/members', async (req, res) => {
  const pid = parseInt(req.params.id);
  try {
    const p = await db.getAsync('SELECT * FROM projects WHERE id=?', [pid]);
    if (!p) return res.status(404).json({ error: 'Not found' });
    if (!await isProjectAdmin(pid, req.user.id, req.user.role)) return res.status(403).json({ error: 'Admin only' });
    const { user_id, role } = req.body;
    if (!user_id) return res.status(400).json({ error: 'user_id required' });
    await db.runAsync('INSERT INTO project_members(project_id,user_id,role) VALUES(?,?,?)', [pid, user_id, role || 'member']);
    res.status(201).json({ message: 'Member added' });
  } catch (err) {
    if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Already a member' });
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id/members/:userId', async (req, res) => {
  const pid = parseInt(req.params.id);
  const uid = parseInt(req.params.userId);
  try {
    const p = await db.getAsync('SELECT * FROM projects WHERE id=?', [pid]);
    if (!p) return res.status(404).json({ error: 'Not found' });
    if (!await isProjectAdmin(pid, req.user.id, req.user.role)) return res.status(403).json({ error: 'Admin only' });
    if (uid === p.owner_id) return res.status(400).json({ error: 'Cannot remove owner' });
    await db.runAsync('DELETE FROM project_members WHERE project_id=? AND user_id=?', [pid, uid]);
    res.json({ message: 'Removed' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
