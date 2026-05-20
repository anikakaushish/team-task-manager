const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const db = require('../db');
const validate = require('../middleware/validate');
const { requireAuth, signToken } = require('../middleware/auth');
const { AppError } = require('../utils/errors');

const router = express.Router();

const signupSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters'),
    email: z.string().trim().email('Enter a valid email').transform((value) => value.toLowerCase()),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    role: z.enum(['admin', 'member']).default('member')
  })
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Enter a valid email').transform((value) => value.toLowerCase()),
    password: z.string().min(1, 'Password is required')
  })
});

router.post('/signup', validate(signupSchema), async (req, res, next) => {
  try {
    const { name, email, password, role } = req.validated.body;
    const passwordHash = await bcrypt.hash(password, 12);
    const { rows } = await db.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at`,
      [name, email, passwordHash, role]
    );

    const user = rows[0];
    res.status(201).json({ user, token: signToken(user) });
  } catch (error) {
    if (error.code === '23505') {
      return next(new AppError(409, 'Email is already registered'));
    }
    next(error);
  }
});

router.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.validated.body;
    const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      throw new AppError(401, 'Invalid email or password');
    }

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        created_at: user.created_at
      },
      token: signToken(user)
    });
  } catch (error) {
    next(error);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (!rows[0]) {
      throw new AppError(404, 'User not found');
    }

    res.json({ user: rows[0] });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
