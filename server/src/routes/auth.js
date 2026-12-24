const express = require('express');
const router = express.Router();
const {
  register,
  login,
  setupAccount,
  verifySetupToken,
  getMe
} = require('../controllers/authController');
const protect = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);
router.get('/setup-account/verify', verifySetupToken);
router.post('/setup-account', setupAccount);
router.get('/me', protect, getMe);

module.exports = router;
