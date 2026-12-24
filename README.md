# Vighnotech HRMS - MERN Stack Application

## Phase 1: Project Setup Complete

### Project Structure

```
vighnotech-hrms/
├── client/                 # React + Vite Frontend
│   ├── public/
│   ├── src/
│   │   ├── App.jsx        # Main React component
│   │   ├── index.css      # Tailwind CSS imports
│   │   └── main.jsx       # React entry point
│   ├── .env.example       # Frontend environment variables
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js  # PostCSS configuration
│   ├── tailwind.config.js # Tailwind CSS configuration
│   └── vite.config.js
│
├── server/                 # Node.js + Express Backend
│   ├── src/
│   │   ├── config/
│   │   │   └── database.js    # MongoDB connection
│   │   ├── controllers/      # Placeholder for controllers
│   │   ├── middleware/
│   │   │   ├── cors.js        # CORS configuration
│   │   │   └── errorHandler.js # Error handling middleware
│   │   ├── models/            # Placeholder for Mongoose models
│   │   ├── routes/
│   │   │   └── index.js      # API routes placeholder
│   │   └── utils/             # Placeholder for utilities
│   ├── .env              # Backend environment variables
│   ├── .env.example      # Environment variables template
│   ├── .gitignore
│   ├── package.json
│   └── server.js         # Server entry point
│
└── .gitignore
```

### Technologies Used

**Frontend:**
- React 18
- Vite (Build tool)
- Tailwind CSS (Styling)

**Backend:**
- Node.js
- Express.js
- MongoDB (with Mongoose)
- CORS
- Helmet (Security headers)
- Morgan (HTTP request logger)
- dotenv (Environment variables)

### Setup Instructions

#### Prerequisites
- Node.js installed
- MongoDB installed and running (optional for Phase 1)

#### Backend Setup
```bash
cd server
npm install
cp .env.example .env  # Or use the provided .env
npm run dev
```
Server runs on http://localhost:5000

#### Frontend Setup
```bash
cd client
npm install
npm run dev
```
Frontend runs on http://localhost:5173

### Environment Variables

**Server (.env):**
```
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/vighnotech-hrms
CLIENT_URL=http://localhost:5173
```

**Client (.env):**
```
VITE_API_URL=http://localhost:5000/api
```

### Testing Phase 1

1. Start the backend server: `cd server && npm run dev`
2. Start the frontend: `cd client && npm run dev`
3. Visit http://localhost:5173 to see the frontend
4. Test API: `curl http://localhost:5000/api` (should return success message)

### What's Ready for Phase 2

✅ Project structure initialized
✅ Frontend (React + Vite + Tailwind CSS) configured
✅ Backend (Node.js + Express.js) configured
✅ MongoDB connection setup (with graceful fallback)
✅ Environment variables configured
✅ Middleware setup (CORS, error handling, security)
✅ Scalable folder structure for future modules

### Next Steps (Phase 2: Authentication Module)

- Implement JWT-based authentication
- Create User model with Mongoose
- Build auth routes (register, login, logout)
- Add authentication middleware
- Create login/register frontend pages
- Set up protected routes
