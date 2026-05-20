const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (_req, res, next) => {
  try {
    const { rows } = await db.query(
      'SELECT id, name, email, role FROM users ORDER BY name ASC'
    );
    res.json({ users: rows });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
