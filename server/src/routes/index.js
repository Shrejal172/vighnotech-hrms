const express = require('express');
const router = express.Router();

// Auth routes
router.use('/auth', require('./auth'));

// Dashboard routes
router.use('/dashboard', require('./dashboard'));

// Employee routes
router.use('/employees', require('./employees'));

// Candidate routes
router.use('/candidates', require('./candidates'));

// Attendance routes
router.use('/attendance', require('./attendance'));

// Leave routes
router.use('/leaves', require('./leaves'));

router.get('/', (req, res) => {
  res.json({ message: 'Vighnotech HRMS API - Complete' });
});

module.exports = router;
