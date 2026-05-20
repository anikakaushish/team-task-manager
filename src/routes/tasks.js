const express = require('express');
const { z } = require('zod');
const db = require('../db');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { AppError, notFound } = require('../utils/errors');
const projectsRouter = require('./projects');

const router = express.Router();

const taskSchema = z.object({
  body: z.object({
    project_id: z.string().uuid('Choose a project'),
    title: z.string().trim().min(2, 'Task title must be at least 2 characters'),
    description: z.string().trim().max(1000).optional().default(''),
    assignee_id: z.string().uuid('Choose a valid assignee').nullable().optional(),
    due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD due date').nullable().optional(),
    priority: z.enum(['low', 'medium', 'high']).default('medium'),
    status: z.enum(['todo', 'in_progress', 'done']).default('todo')
  })
});

const updateTaskSchema = z.object({
  params: z.object({
    taskId: z.string().uuid('Invalid task id')
  }),
  body: z.object({
    title: z.string().trim().min(2).optional(),
    description: z.string().trim().max(1000).optional(),
    assignee_id: z.string().uuid().nullable().optional(),
    due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    priority: z.enum(['low', 'medium', 'high']).optional(),
    status: z.enum(['todo', 'in_progress', 'done']).optional()
  }).refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update')
});

router.use(requireAuth);

async function getTask(taskId) {
  const { rows } = await db.query(
    `SELECT t.*, p.name AS project_name
     FROM tasks t
     JOIN projects p ON p.id = t.project_id
     WHERE t.id = $1`,
    [taskId]
  );
  return rows[0];
}

async function ensureAssigneeInProject(projectId, assigneeId) {
  if (!assigneeId) return;
  const { rows } = await db.query(
    'SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2',
    [projectId, assigneeId]
  );
  if (!rows[0]) {
    throw new AppError(400, 'Assignee must be a project member');
  }
}

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT t.*, p.name AS project_name, u.name AS assignee_name, creator.name AS creator_name
       FROM tasks t
       JOIN project_members pm ON pm.project_id = t.project_id
       JOIN projects p ON p.id = t.project_id
       LEFT JOIN users u ON u.id = t.assignee_id
       LEFT JOIN users creator ON creator.id = t.created_by
       WHERE pm.user_id = $1
       ORDER BY
        CASE t.status WHEN 'todo' THEN 1 WHEN 'in_progress' THEN 2 ELSE 3 END,
        t.due_date NULLS LAST,
        t.created_at DESC`,
      [req.user.id]
    );
    res.json({ tasks: rows });
  } catch (error) {
    next(error);
  }
});

router.post('/', validate(taskSchema), async (req, res, next) => {
  try {
    const input = req.validated.body;
    await projectsRouter.requireProject(input.project_id, req.user.id, true);
    await ensureAssigneeInProject(input.project_id, input.assignee_id);

    const { rows } = await db.query(
      `INSERT INTO tasks (project_id, title, description, assignee_id, due_date, priority, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        input.project_id,
        input.title,
        input.description,
        input.assignee_id || null,
        input.due_date || null,
        input.priority,
        input.status,
        req.user.id
      ]
    );
    res.status(201).json({ task: rows[0] });
  } catch (error) {
    next(error);
  }
});

router.patch('/:taskId', validate(updateTaskSchema), async (req, res, next) => {
  try {
    const task = await getTask(req.validated.params.taskId);
    if (!task) {
      throw notFound('Task not found');
    }

    const project = await projectsRouter.requireProject(task.project_id, req.user.id);
    const update = req.validated.body;
    const selfStatusOnly =
      Object.keys(update).length === 1 &&
      update.status &&
      task.assignee_id === req.user.id;

    if (project.project_role !== 'admin' && !selfStatusOnly) {
      throw new AppError(403, 'Members can only update the status of their assigned tasks');
    }

    await ensureAssigneeInProject(task.project_id, update.assignee_id);

    const nextTask = {
      title: update.title ?? task.title,
      description: update.description ?? task.description,
      assignee_id: Object.prototype.hasOwnProperty.call(update, 'assignee_id') ? update.assignee_id : task.assignee_id,
      due_date: Object.prototype.hasOwnProperty.call(update, 'due_date') ? update.due_date : task.due_date,
      priority: update.priority ?? task.priority,
      status: update.status ?? task.status
    };

    const { rows } = await db.query(
      `UPDATE tasks
       SET title = $1, description = $2, assignee_id = $3, due_date = $4, priority = $5, status = $6, updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        nextTask.title,
        nextTask.description,
        nextTask.assignee_id,
        nextTask.due_date,
        nextTask.priority,
        nextTask.status,
        task.id
      ]
    );
    res.json({ task: rows[0] });
  } catch (error) {
    next(error);
  }
});

router.delete('/:taskId', async (req, res, next) => {
  try {
    const { taskId } = z.object({ taskId: z.string().uuid() }).parse(req.params);
    const task = await getTask(taskId);
    if (!task) {
      throw notFound('Task not found');
    }

    await projectsRouter.requireProject(task.project_id, req.user.id, true);
    await db.query('DELETE FROM tasks WHERE id = $1', [taskId]);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

module.exports = router;
