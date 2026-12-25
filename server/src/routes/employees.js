const express = require('express');
const router = express.Router();
const {
  getEmployees,
  getUnlinkedUsers,
  getEmployee,
  createEmployee,
  updateEmployee,
  regenerateSetupLink,
  deleteEmployee
} = require('../controllers/employeeController');
const protect = require('../middleware/auth');
const authorize = require('../middleware/authorize');

router.get('/', protect, authorize('hr'), getEmployees);
router.get('/unlinked-users', protect, authorize('hr'), getUnlinkedUsers);
router.get('/:id', protect, getEmployee);
router.post('/', protect, authorize('hr'), createEmployee);
router.put('/:id', protect, authorize('hr'), updateEmployee);
router.post('/:id/setup-link', protect, authorize('hr'), regenerateSetupLink);
router.delete('/:id', protect, authorize('hr'), deleteEmployee);

module.exports = router;
