# Vighnotech HRMS

A web-based Human Resource Management System built using the MERN stack to simplify employee management, recruitment, attendance tracking, and leave management.

## Key Features

- Authentication: Secure login, registration, and role-based access.
- Candidate Management: Add, update, search candidates, manage resumes, and convert selected candidates into employees.
- Employee Management: Manage employee records, profiles, and roles.
- Attendance Management: Employee check-in/check-out, attendance tracking, and HR updates.
- Leave Management: Apply for leaves, upload supporting documents, and manage approval requests.
- Dashboard: View HR and employee-related information through role-specific dashboards.
- Responsive UI:Accessible across desktop, tablet, and mobile devices.

## Technology Stack

- Frontend: React, Vite, Tailwind CSS
- Backend: Node.js, Express.js
- Database: MongoDB, Mongoose
- Authentication: JWT, bcrypt
- File Uploads: Multer
- Tools: Git, GitHub, VS Code

## Application Roles

- HR: Manages candidates, employees, attendance, and leave requests.
- Employee: Accesses personal details, attendance, and leave features.

## Installation & Setup

1. Clone the repository
```bash
git clone https://github.com/Shrejal172/vighnotech-hrms.git
cd vighnotech-hrms
```

2. Install dependencies

Open separate terminals:

```bash
cd server
npm install
```

```bash
cd client
npm install
```

3. Configure environment variables

Create a `.env` file inside the `server` folder and add the required MongoDB connection string, JWT secret, and other configuration values. Refer to `.env.example` if available.

Create `client/.env` with:

```env
VITE_API_URL=http://localhost:5000/api
```

4. Run the application

Backend:
```bash
cd server
npm run dev
```

Frontend (in a separate terminal):
```bash
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

## Project Structure

```text
vighnotech-hrms/
├── client/       # React frontend
├── server/       # Express backend
├── .gitignore
└── README.md
```
