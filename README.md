# Team Task Manager

Full-stack assignment project for creating projects, managing teams, assigning tasks, and tracking progress with Admin/Member access.

## Features

- Signup and login with JWT authentication
- Admin and Member roles
- Project creation and project-level team management
- Task creation, assignment, due dates, priority, and status tracking
- Member access limited to projects they belong to
- Members can update the status of tasks assigned to them
- Dashboard stats for total, in progress, done, overdue, and assigned open tasks
- REST API with PostgreSQL relationships and validation
- Railway-ready single-service deployment

## Tech Stack

- Node.js
- Express
- PostgreSQL
- JSON Web Tokens
- Zod validations
- Static HTML/CSS/JavaScript frontend

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a PostgreSQL database and copy the environment file:

   ```bash
   cp .env.example .env
   ```

3. Update `.env`:

   ```env
   DATABASE_URL=postgresql://postgres:password@localhost:5432/team_task_manager
   JWT_SECRET=use-a-long-random-secret
   PORT=3000
   ```

4. Start the app:

   ```bash
   npm run dev
   ```

5. Open:

   ```text
   http://localhost:3000
   ```

The app runs database migrations automatically on startup.

## Railway Deployment

1. Push this repository to GitHub.
2. Create a new Railway project from the GitHub repository.
3. Add a Railway PostgreSQL database.
4. In the web service variables, set:

   ```env
   DATABASE_URL=${{Postgres.DATABASE_URL}}
   JWT_SECRET=your-long-random-secret
   NODE_ENV=production
   ```

5. Deploy. Railway will run `npm start`.

## API Overview

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/auth/signup` | Create an account |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Current user |
| GET | `/api/projects` | Projects for current user |
| POST | `/api/projects` | Create project |
| GET | `/api/projects/:projectId` | Project details and members |
| POST | `/api/projects/:projectId/members` | Add/update project member |
| GET | `/api/tasks` | Visible project tasks |
| POST | `/api/tasks` | Create task, project admin only |
| PATCH | `/api/tasks/:taskId` | Update task |
| DELETE | `/api/tasks/:taskId` | Delete task, project admin only |
| GET | `/api/dashboard` | Dashboard metrics |

## Submission Checklist

- Live URL: add your Railway URL here
- GitHub repo: add your repository URL here
- README: included
- Demo video: record a 2-5 minute walkthrough showing signup, project creation, team add, task assignment, member status update, and dashboard
