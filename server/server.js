require('dotenv').config();
const express = require('express');
const morgan = require('morgan');
const helmet = require('helmet');
const cors = require('./src/middleware/cors');
const errorHandler = require('./src/middleware/errorHandler');
const routes = require('./src/routes');
const { ensureUploadsDir } = require('./src/utils/fileUtils');
const connectDB = require('./src/config/database');

const app = express();

// Ensure uploads directory exists
ensureUploadsDir();

// Connect to MongoDB (non-blocking)
connectDB();

// Middleware
app.use(helmet());
app.use(cors);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// NOTE: Uploaded files are NOT served statically without authentication.
// Use protected API download endpoints:
//   GET /api/candidates/:id/resume
//   GET /api/leaves/:id/document

// Routes
app.use('/api', routes);

// 404 handler for unknown API routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
});

// Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
