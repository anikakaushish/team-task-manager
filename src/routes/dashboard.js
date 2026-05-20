const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const stats = await db.query(
      `SELECT
        COUNT(t.id)::int AS total,
        COUNT(t.id) FILTER (WHERE t.status = 'todo')::int AS todo,
        COUNT(t.id) FILTER (WHERE t.status = 'in_progress')::int AS in_progress,
        COUNT(t.id) FILTER (WHERE t.status = 'done')::int AS done,
        COUNT(t.id) FILTER (WHERE t.due_date < CURRENT_DATE AND t.status <> 'done')::int AS overdue,
        COUNT(t.id) FILTER (WHERE t.assignee_id = $1 AND t.status <> 'done')::int AS assigned_open
       FROM tasks t
       JOIN project_members pm ON pm.project_id = t.project_id
       WHERE pm.user_id = $1`,
      [req.user.id]
    );

    const upcoming = await db.query(
      `SELECT t.id, t.title, t.status, t.priority, t.due_date, p.name AS project_name, u.name AS assignee_name
       FROM tasks t
       JOIN project_members pm ON pm.project_id = t.project_id
       JOIN projects p ON p.id = t.project_id
       LEFT JOIN users u ON u.id = t.assignee_id
       WHERE pm.user_id = $1 AND t.status <> 'done'
       ORDER BY t.due_date NULLS LAST, t.created_at DESC
       LIMIT 8`,
      [req.user.id]
    );

    res.json({ stats: stats.rows[0], upcoming: upcoming.rows });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
