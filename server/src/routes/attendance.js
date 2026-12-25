const express = require('express');
const router = express.Router();
const {
  getAttendance,
  getMyAttendance,
  checkIn,
  checkOut,
  createManualAttendance,
  updateAttendance,
  deleteAttendance
} = require('../controllers/attendanceController');
const protect = require('../middleware/auth');
const authorize = require('../middleware/authorize');

router.get('/', protect, authorize('hr'), getAttendance);
router.get('/my', protect, getMyAttendance);
router.post('/checkin', protect, checkIn);
router.put('/checkout/:id', protect, checkOut);
router.post('/manual', protect, authorize('hr'), createManualAttendance);
router.put('/:id', protect, authorize('hr'), updateAttendance);
router.delete('/:id', protect, authorize('hr'), deleteAttendance);

module.exports = router;
