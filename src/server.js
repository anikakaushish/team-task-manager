require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { migrate } = require('./db');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const projectRoutes = require('./routes/projects');
const taskRoutes = require('./routes/tasks');
const dashboardRoutes = require('./routes/dashboard');
const { AppError } = require('./utils/errors');

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is required.');
}

const app = express();
const publicDir = path.join(__dirname, '..', 'public');

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.static(publicDir));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use('/api', (req, _res, next) => {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.use((error, _req, res, _next) => {
  if (error.name === 'ZodError') {
    const message = error.issues.map((issue) => issue.message).join(', ');
    return res.status(400).json({ error: message });
  }

  const status = error.status || 500;
  const message = status === 500 ? 'Something went wrong' : error.message;
  if (status === 500) {
    console.error(error);
  }
  res.status(status).json({ error: message });
});

const port = process.env.PORT || 3000;

migrate()
  .then(() => {
    app.listen(port, () => {
      console.log(`Team Task Manager running on port ${port}`);
    });
  })
  .catch((error) => {
    console.error('Failed to start application:', error);
    process.exit(1);
  });
