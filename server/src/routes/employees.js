const express = require('express');
const router = express.Router();
const {
  getEmployees,
  getEmployee,
  createEmployee,
  updateEmployee,
  regenerateSetupLink,
  deleteEmployee
} = require('../controllers/employeeController');
const protect = require('../middleware/auth');
const authorize = require('../middleware/authorize');

router.get('/', protect, authorize('admin', 'hr'), getEmployees);
router.get('/:id', protect, getEmployee);
router.post('/', protect, authorize('admin', 'hr'), createEmployee);
router.put('/:id', protect, authorize('admin', 'hr'), updateEmployee);
router.post('/:id/setup-link', protect, authorize('admin', 'hr'), regenerateSetupLink);
router.delete('/:id', protect, authorize('admin', 'hr'), deleteEmployee);

module.exports = router;
