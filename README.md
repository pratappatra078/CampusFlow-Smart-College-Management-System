# CampusFlow — Student Management System (MERN Stack)

A complete **MERN Stack** (**MongoDB, Express.js, React, Node.js**) Student Management System with **Tailwind CSS**, role-based access control, full CRUD workflows, attendance tracking, GPA calculation, and Recharts analytics.

---

## Architecture

- **`backend/`** — **Node.js + Express.js + MongoDB (Mongoose)** REST API
  - JWT authentication (`jsonwebtoken` + HTTP-only cookies & Bearer token support) with `bcryptjs` password hashing
  - Role-Based Access Control (`ADMIN`, `TEACHER`, `STUDENT`)
  - Request validation with **Zod**
  - Mongoose models: `User`, `Student`, `Course`, `Enrollment`, `Attendance`, `AcademicRecord`
  - Seed script (`backend/src/seed.js`) with sample Admin, Teachers, Students, Courses, Attendance, and Grades
- **`frontend/`** — **React 19 + Vite + JavaScript + Tailwind CSS + shadcn/ui**
  - Responsive sidebar + mobile drawer + persistent light/dark theme toggle
  - **Recharts** analytics (Attendance Trend AreaChart, Course Performance BarChart, Grade Distribution PieChart, Department Breakdown)
  - Full client-side **Zod** form validation & toast feedback

---

## How to Run Locally

### Prerequisites
- **Node.js 18+**
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a **MongoDB Atlas** connection string

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Variables
`backend/.env` is preconfigured for local MongoDB:
```env
MONGO_URI="mongodb://127.0.0.1:27017/campusflow"
REDIS_URL="redis://127.0.0.1:6379"
PORT=5000
JWT_SECRET="campusflow-mern-local-dev-secret-key-32chars"
CLIENT_URL="http://localhost:5173"
```
*(Update `MONGO_URI` if you use MongoDB Atlas or a custom port.)*

### 3. Seed Sample Data
```bash
npm run seed
```

### 4. Start Both Backend & Frontend
```bash
npm run dev
```
- **React Frontend**: `http://localhost:5173`
- **Express Backend API**: `http://localhost:5000/api`

---

## Demo Accounts (created by `npm run seed`)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@campusflow.edu` | `Admin@123` |
| **Teacher** | `sarah.chen@campusflow.edu` | `Teacher@123` |
| **Student** | `alex.rivera@campusflow.edu` | `Student@123` |
