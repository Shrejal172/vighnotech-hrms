const Leave = require('../models/Leave');
const Employee = require('../models/Employee');
const fs = require('fs');
const {
  parseDateStart,
  parseDateEnd,
  getMonthBounds
} = require('../utils/timeUtils');
const {
  resolveSafeUploadPath,
  isUploadAvailable,
  removeUploadedFile,
  sanitizeDownloadFilename
} = require('../utils/fileUtils');

function serializeLeave(leave) {
  const obj = typeof leave.toObject === 'function' ? leave.toObject() : { ...leave };
  obj.documentAvailable = isUploadAvailable(obj.document);
  return obj;
}

// @desc    Get all leave requests with search & filters
// @route   GET /api/leaves
// @access  Private (HR)
const getLeaves = async (req, res, next) => {
  try {
    const { status, type, employee, department, role, search } = req.query;
    const query = {};

    if (status) query.status = status;
    if (type) query.type = type;

    if (department || role || (search && search.trim())) {
      const empFilter = {};
      if (department) empFilter.department = department;
      if (role) empFilter.role = role;
      if (search && search.trim()) {
        const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'i');
        empFilter.$or = [
          { fullName: regex },
          { email: regex },
          { employeeId: regex }
        ];
      }
      const matchedEmployees = await Employee.find(empFilter).select('_id').lean();
      const matchedIds = matchedEmployees.map((e) => e._id);
      if (employee) {
        query.employee = matchedIds.some((id) => id.toString() === employee) ? employee : { $in: [] };
      } else {
        query.employee = { $in: matchedIds };
      }
    } else if (employee) {
      query.employee = employee;
    }

    const leaves = await Leave.find(query)
      .populate('employee', 'fullName employeeId email department position role status')
      .populate('approvedBy', 'fullName role')
      .populate('createdBy', 'fullName role')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, leaves: leaves.map(serializeLeave) });
  } catch (error) {
    next(error);
  }
};

// @desc    Get approved leaves for calendar (proper multi-day overlap query)
// @route   GET /api/leaves/calendar
// @access  Private (HR)
const getCalendarLeaves = async (req, res, next) => {
  try {
    const { month, year, department, type } = req.query;
    const query = { status: 'approved' };

    if (type) query.type = type;

    if (month && year) {
      const bounds = getMonthBounds(year, month);
      if (!bounds) {
        return res.status(400).json({ success: false, message: 'Invalid month or year' });
      }
      // Overlap query: includes leaves starting before month and ending in/after month
      query.startDate = { $lte: bounds.end };
      query.endDate = { $gte: bounds.start };
    }

    if (department) {
      const matchedEmployees = await Employee.find({ department }).select('_id').lean();
      query.employee = { $in: matchedEmployees.map((e) => e._id) };
    }

    const leaves = await Leave.find(query)
      .populate('employee', 'fullName employeeId department position role')
      .sort({ startDate: 1 });

    res.status(200).json({ success: true, leaves: leaves.map(serializeLeave) });
  } catch (error) {
    next(error);
  }
};

// @desc    Get employee's own leave requests
// @route   GET /api/leaves/my
// @access  Private
const getMyLeaves = async (req, res, next) => {
  try {
    const employee = await Employee.findOne({ user: req.user._id });
    if (!employee) {
      return res.status(200).json({
        success: true,
        leaves: [],
        hasEmployeeRecord: false,
        message: 'No employee profile is linked to this account yet'
      });
    }

    const { status, type } = req.query;
    const query = { employee: employee._id };
    if (status) query.status = status;
    if (type) query.type = type;

    const leaves = await Leave.find(query)
      .populate('approvedBy', 'fullName role')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      leaves: leaves.map(serializeLeave),
      hasEmployeeRecord: true
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create leave request (Employees for self; HR on behalf of any employee)
// @route   POST /api/leaves
// @access  Private
const createLeave = async (req, res, next) => {
  try {
    const { type, startDate, endDate, reason, employee: requestedEmployeeId } = req.body;
    const isHR = req.user.role === 'hr';

    let targetEmployee = null;

    if (requestedEmployeeId) {
      if (!isHR) {
        if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
        return res.status(403).json({
          success: false,
          message: 'Employees can only apply for their own leave'
        });
      }
      targetEmployee = await Employee.findById(requestedEmployeeId);
      if (!targetEmployee) {
        if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
        return res.status(404).json({
          success: false,
          message: 'Selected employee not found'
        });
      }
    } else {
      targetEmployee = await Employee.findOne({ user: req.user._id });
      if (!targetEmployee) {
        if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
        return res.status(400).json({
          success: false,
          message: isHR
            ? 'Please select an employee for this leave request'
            : 'Employee record not found. Please contact HR.'
        });
      }
    }

    if (!type || !startDate || !endDate || !reason || !String(reason).trim()) {
      if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
      return res.status(400).json({
        success: false,
        message: 'Leave type, start date, end date, and reason are required'
      });
    }

    if (!['sick', 'casual', 'annual', 'unpaid'].includes(type)) {
      if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
      return res.status(400).json({
        success: false,
        message: 'Invalid leave type'
      });
    }

    const start = parseDateStart(startDate);
    const end = parseDateEnd(endDate);

    if (!start || !end) {
      if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
      return res.status(400).json({
        success: false,
        message: 'Invalid start or end date'
      });
    }

    if (start > end) {
      if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
      return res.status(400).json({
        success: false,
        message: 'End date must be on or after start date'
      });
    }

    // Check overlapping pending/approved leave requests
    const overlapping = await Leave.findOne({
      employee: targetEmployee._id,
      status: { $in: ['pending', 'approved'] },
      startDate: { $lte: end },
      endDate: { $gte: start }
    });

    if (overlapping) {
      if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
      return res.status(400).json({
        success: false,
        message: 'An overlapping pending or approved leave request already exists for this date range'
      });
    }

    const leaveData = {
      employee: targetEmployee._id,
      type,
      startDate: start,
      endDate: parseDateStart(endDate),
      reason: String(reason).trim(),
      createdBy: req.user._id
    };

    if (req.file) {
      leaveData.document = {
        filename: req.file.filename,
        filepath: req.file.path,
        originalName: req.file.originalname
      };
    }

    const leave = await Leave.create(leaveData);

    const populated = await Leave.findById(leave._id)
      .populate('employee', 'fullName employeeId email department position role status')
      .populate('approvedBy', 'fullName role');

    res.status(201).json({
      success: true,
      message: 'Leave request submitted successfully',
      leave: serializeLeave(populated)
    });
  } catch (error) {
    if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
    next(error);
  }
};

// @desc    Approve/Reject leave
// @route   PUT /api/leaves/:id
// @access  Private (HR)
const updateLeaveStatus = async (req, res, next) => {
  try {
    const { status, remarks } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be "approved" or "rejected"' });
    }

    const leave = await Leave.findById(req.params.id);

    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found' });
    }

    if (leave.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Leave request has already been ${leave.status}`
      });
    }

    leave.status = status;
    leave.approvedBy = req.user._id;
    leave.approvedAt = new Date();
    if (remarks !== undefined) {
      leave.remarks = String(remarks).trim();
    }

    await leave.save();

    const populated = await Leave.findById(leave._id)
      .populate('employee', 'fullName employeeId email department position role status')
      .populate('approvedBy', 'fullName role');

    res.status(200).json({
      success: true,
      message: `Leave request ${status} successfully`,
      leave: serializeLeave(populated)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete leave request (HR any; Employee own pending only)
// @route   DELETE /api/leaves/:id
// @access  Private
const deleteLeave = async (req, res, next) => {
  try {
    const leave = await Leave.findById(req.params.id);
    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found' });
    }

    if (req.user.role === 'employee') {
      const employee = await Employee.findOne({ user: req.user._id });
      if (!employee || leave.employee.toString() !== employee._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to delete this leave request' });
      }
      if (leave.status !== 'pending') {
        return res.status(400).json({
          success: false,
          message: 'Only pending leave requests can be cancelled'
        });
      }
    }

    if (leave.document) {
      removeUploadedFile(leave.document);
    }

    await leave.deleteOne();
    res.status(200).json({ success: true, message: 'Leave request deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Download leave supporting document (protected)
// @route   GET /api/leaves/:id/document
// @access  Private (HR, Employee own)
const downloadDocument = async (req, res, next) => {
  try {
    const leave = await Leave.findById(req.params.id);

    if (!leave || !leave.document || (!leave.document.filename && !leave.document.filepath)) {
      return res.status(404).json({ success: false, message: 'No document attached to this leave request' });
    }

    if (req.user.role === 'employee') {
      const employee = await Employee.findOne({ user: req.user._id });
      if (!employee || leave.employee.toString() !== employee._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to download this document' });
      }
    }

    const safePath = resolveSafeUploadPath(leave.document);
    if (!safePath || !fs.existsSync(safePath)) {
      return res.status(404).json({ success: false, message: 'Supporting document could not be found on server' });
    }

    const downloadName = sanitizeDownloadFilename(leave.document.originalName, 'leave-document.pdf');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
    return res.download(safePath, downloadName);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getLeaves,
  getCalendarLeaves,
  getMyLeaves,
  createLeave,
  updateLeaveStatus,
  deleteLeave,
  downloadDocument
};
