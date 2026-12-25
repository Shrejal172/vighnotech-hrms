const express = require('express');
const router = express.Router();
const {
  getLeaves,
  getCalendarLeaves,
  getMyLeaves,
  createLeave,
  updateLeaveStatus,
  deleteLeave,
  downloadDocument
} = require('../controllers/leaveController');
const protect = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const upload = require('../middleware/upload');

router.get('/', protect, authorize('hr'), getLeaves);
router.get('/calendar', protect, authorize('hr'), getCalendarLeaves);
router.get('/my', protect, getMyLeaves);
router.post('/', protect, upload.single('document'), createLeave);
router.put('/:id', protect, authorize('hr'), updateLeaveStatus);
router.delete('/:id', protect, deleteLeave);
router.get('/:id/document', protect, downloadDocument);

module.exports = router;
