const express = require('express');
const router = express.Router();
const {
  getCandidates,
  getCandidate,
  createCandidate,
  updateCandidate,
  deleteCandidate,
  downloadResume,
  convertToEmployee
} = require('../controllers/candidateController');
const protect = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const upload = require('../middleware/upload');

router.get('/', protect, authorize('hr'), getCandidates);
router.get('/:id', protect, authorize('hr'), getCandidate);
router.post('/', protect, authorize('hr'), upload.single('resume'), createCandidate);
router.put('/:id', protect, authorize('hr'), upload.single('resume'), updateCandidate);
router.delete('/:id', protect, authorize('hr'), deleteCandidate);
router.get('/:id/resume', protect, authorize('hr'), downloadResume);
router.post('/:id/convert', protect, authorize('hr'), convertToEmployee);

module.exports = router;
