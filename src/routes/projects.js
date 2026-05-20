const express = require('express');
const { z } = require('zod');
const db = require('../db');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { AppError, forbidden, notFound } = require('../utils/errors');

const router = express.Router();

const projectIdSchema = z.object({
  params: z.object({
    projectId: z.string().uuid('Invalid project id')
  })
});

const createProjectSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Project name must be at least 2 characters'),
    description: z.string().trim().max(1000).optional().default('')
  })
});

const addMemberSchema = z.object({
  params: z.object({
    projectId: z.string().uuid('Invalid project id')
  }),
  body: z.object({
    email: z.string().trim().email('Enter a valid member email').transform((value) => value.toLowerCase()),
    role: z.enum(['admin', 'member']).default('member')
  })
});

async function getProjectAccess(projectId, userId) {
  const { rows } = await db.query(
    `SELECT p.*, pm.role AS project_role
     FROM projects p
     JOIN project_members pm ON pm.project_id = p.id
     WHERE p.id = $1 AND pm.user_id = $2`,
    [projectId, userId]
  );
  return rows[0];
}

async function requireProject(projectId, userId, adminOnly = false) {
  const project = await getProjectAccess(projectId, userId);
  if (!project) {
    throw notFound('Project not found');
  }
  if (adminOnly && project.project_role !== 'admin') {
    throw forbidden('Project admin access required');
  }
  return project;
}

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT p.id, p.name, p.description, p.owner_id, p.created_at, pm.role AS project_role,
        COUNT(t.id)::int AS task_count,
        COUNT(t.id) FILTER (WHERE t.status = 'done')::int AS completed_count
       FROM projects p
       JOIN project_members pm ON pm.project_id = p.id
       LEFT JOIN tasks t ON t.project_id = p.id
       WHERE pm.user_id = $1
       GROUP BY p.id, pm.role
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    res.json({ projects: rows });
  } catch (error) {
    next(error);
  }
});

router.post('/', validate(createProjectSchema), async (req, res, next) => {
  try {
    const { name, description } = req.validated.body;
    const project = await db.transaction(async (client) => {
      const created = await client.query(
        `INSERT INTO projects (name, description, owner_id)
         VALUES ($1, $2, $3)
         RETURNING id, name, description, owner_id, created_at`,
        [name, description, req.user.id]
      );
      await client.query(
        `INSERT INTO project_members (project_id, user_id, role)
         VALUES ($1, $2, 'admin')`,
        [created.rows[0].id, req.user.id]
      );
      return created.rows[0];
    });
    res.status(201).json({ project: { ...project, project_role: 'admin' } });
  } catch (error) {
    next(error);
  }
});

router.get('/:projectId', validate(projectIdSchema), async (req, res, next) => {
  try {
    const project = await requireProject(req.validated.params.projectId, req.user.id);
    const members = await db.query(
      `SELECT u.id, u.name, u.email, u.role AS global_role, pm.role AS project_role
       FROM project_members pm
       JOIN users u ON u.id = pm.user_id
       WHERE pm.project_id = $1
       ORDER BY u.name ASC`,
      [project.id]
    );
    res.json({ project, members: members.rows });
  } catch (error) {
    next(error);
  }
});

router.post('/:projectId/members', validate(addMemberSchema), async (req, res, next) => {
  try {
    const { projectId } = req.validated.params;
    const { email, role } = req.validated.body;
    await requireProject(projectId, req.user.id, true);

    const user = await db.query('SELECT id, name, email, role FROM users WHERE email = $1', [email]);
    if (!user.rows[0]) {
      throw new AppError(404, 'No registered user found with that email');
    }

    const { rows } = await db.query(
      `INSERT INTO project_members (project_id, user_id, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (project_id, user_id) DO UPDATE SET role = EXCLUDED.role
       RETURNING project_id, user_id, role`,
      [projectId, user.rows[0].id, role]
    );

    res.status(201).json({ member: { ...user.rows[0], project_role: rows[0].role } });
  } catch (error) {
    next(error);
  }
});

router.delete('/:projectId/members/:userId', async (req, res, next) => {
  try {
    const params = z.object({
      projectId: z.string().uuid(),
      userId: z.string().uuid()
    }).parse(req.params);
    const { projectId, userId } = params;
    await requireProject(projectId, req.user.id, true);

    if (userId === req.user.id) {
      throw new AppError(400, 'Project admins cannot remove themselves');
    }

    await db.query('DELETE FROM project_members WHERE project_id = $1 AND user_id = $2', [projectId, userId]);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

router.requireProject = requireProject;
module.exports = router;
