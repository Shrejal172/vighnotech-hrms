const Employee = require('../models/Employee');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const Candidate = require('../models/Candidate');
const { generateUniqueEmployeeId } = require('../utils/idUtils');
const { findOrProvisionUser, reissueSetupLink } = require('../utils/accountProvisioning');
const { removeUploadedFile } = require('../utils/fileUtils');

// @desc    Get all employees with search and filters
// @route   GET /api/employees
// @access  Private (Admin, HR)
const getEmployees = async (req, res, next) => {
  try {
    const { department, role, status, search } = req.query;
    const query = {};

    if (department) query.department = department;
    if (role) query.role = role;
    if (status) query.status = status;

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      query.$or = [
        { fullName: regex },
        { email: regex },
        { employeeId: regex },
        { phone: regex },
        { position: regex }
      ];
    }

    const [employees, departments] = await Promise.all([
      Employee.find(query)
        .populate('user', 'email role fullName accountStatus')
        .sort({ createdAt: -1 }),
      Employee.distinct('department')
    ]);

    res.status(200).json({
      success: true,
      employees,
      departments: departments.filter(Boolean).sort()
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single employee
// @route   GET /api/employees/:id
// @access  Private (Admin, HR, Employee own)
const getEmployee = async (req, res, next) => {
  try {
    const employee = await Employee.findById(req.params.id)
      .populate('user', 'email role fullName accountStatus');

    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    // Properly compare populated OR unpopulated user reference
    const ownerUserId = employee.user?._id
      ? employee.user._id.toString()
      : employee.user?.toString();

    if (req.user.role === 'employee' && ownerUserId !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this employee record' });
    }

    res.status(200).json({ success: true, employee });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new employee (works without prior user registration — safely provisions account)
// @route   POST /api/employees
// @access  Private (Admin, HR)
const createEmployee = async (req, res, next) => {
  let provisionedUserId = null;

  try {
    const {
      fullName,
      email,
      phone,
      department,
      position,
      salary,
      address,
      role,
      status,
      joinDate
    } = req.body;

    if (!fullName || !email || !department || !position || salary === undefined || salary === '') {
      return res.status(400).json({
        success: false,
        message: 'Full name, email, department, designation, and salary are required'
      });
    }

    const numericSalary = Number(salary);
    if (Number.isNaN(numericSalary) || numericSalary < 0) {
      return res.status(400).json({
        success: false,
        message: 'Salary must be a valid non-negative number'
      });
    }

    const assignedRole = role && ['employee', 'hr', 'admin'].includes(role) ? role : 'employee';
    if (assignedRole === 'admin' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only Admins can assign the Admin role'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const existingEmployeeByEmail = await Employee.findOne({ email: normalizedEmail });
    if (existingEmployeeByEmail) {
      return res.status(409).json({
        success: false,
        message: 'An employee record already exists for this email'
      });
    }

    // Find existing user OR provision a new pending-setup account with a one-time setup token
    const { user, isNewlyCreated, setupUrl, setupTokenExpires } = await findOrProvisionUser({
      fullName,
      email: normalizedEmail,
      role: assignedRole
    });

    if (isNewlyCreated) {
      provisionedUserId = user._id;
    } else {
      // Prevent creating duplicate employee record linked to the same user
      const existingByUser = await Employee.findOne({ user: user._id });
      if (existingByUser) {
        return res.status(409).json({
          success: false,
          message: 'An employee record is already linked to this user account'
        });
      }

      // Sync role safely (do not allow HR to downgrade/modify an existing Admin)
      if (user.role === 'admin' && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Only Admins can link or modify an Admin account'
        });
      }
      if (role && user.role !== assignedRole) {
        user.role = assignedRole;
        await user.save({ validateBeforeSave: false });
      }
    }

    const employeeId = await generateUniqueEmployeeId();

    const employee = await Employee.create({
      user: user._id,
      employeeId,
      fullName: String(fullName).trim(),
      email: normalizedEmail,
      phone: phone ? String(phone).trim() : '',
      department: String(department).trim(),
      position: String(position).trim(),
      salary: numericSalary,
      address: address ? String(address).trim() : '',
      role: user.role,
      status: status && ['active', 'inactive', 'on-leave'].includes(status) ? status : 'active',
      joinDate: joinDate ? new Date(joinDate) : new Date()
    });

    const populatedEmployee = await Employee.findById(employee._id)
      .populate('user', 'email role fullName accountStatus');

    res.status(201).json({
      success: true,
      message: isNewlyCreated
        ? 'Employee created and secure account setup link generated'
        : 'Employee created and linked to existing user account',
      employee: populatedEmployee,
      accountProvisioned: isNewlyCreated,
      setupUrl,
      setupTokenExpires
    });
  } catch (error) {
    // Roll back newly provisioned user if employee creation failed
    if (provisionedUserId) {
      await User.findByIdAndDelete(provisionedUserId).catch(() => {});
    }
    next(error);
  }
};

// @desc    Update employee
// @route   PUT /api/employees/:id
// @access  Private (Admin, HR)
const updateEmployee = async (req, res, next) => {
  try {
    const employee = await Employee.findById(req.params.id);

    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    // Prevent HR from modifying Admin employee records
    if (employee.role === 'admin' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only Admins can modify an Admin record'
      });
    }

    const {
      fullName,
      email,
      phone,
      department,
      position,
      salary,
      address,
      status,
      role,
      joinDate
    } = req.body;

    if (role !== undefined) {
      if (!['employee', 'hr', 'admin'].includes(role)) {
        return res.status(400).json({ success: false, message: 'Invalid role' });
      }
      if (role === 'admin' && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Only Admins can assign the Admin role'
        });
      }
    }

    if (salary !== undefined) {
      const numericSalary = Number(salary);
      if (Number.isNaN(numericSalary) || numericSalary < 0) {
        return res.status(400).json({
          success: false,
          message: 'Salary must be a valid non-negative number'
        });
      }
      employee.salary = numericSalary;
    }

    const userUpdates = {};

    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase();
      if (normalizedEmail !== employee.email) {
        const dupEmployee = await Employee.findOne({ email: normalizedEmail, _id: { $ne: employee._id } });
        if (dupEmployee) {
          return res.status(409).json({ success: false, message: 'Email is already used by another employee' });
        }
        const dupUser = await User.findOne({ email: normalizedEmail, _id: { $ne: employee.user } });
        if (dupUser) {
          return res.status(409).json({ success: false, message: 'Email is already used by another user account' });
        }
        employee.email = normalizedEmail;
        userUpdates.email = normalizedEmail;
      }
    }

    if (fullName !== undefined) {
      const trimmed = String(fullName).trim();
      if (!trimmed) {
        return res.status(400).json({ success: false, message: 'Full name cannot be empty' });
      }
      employee.fullName = trimmed;
      userUpdates.fullName = trimmed;
    }

    if (phone !== undefined) employee.phone = String(phone).trim();
    if (department !== undefined) employee.department = String(department).trim();
    if (position !== undefined) employee.position = String(position).trim();
    if (address !== undefined) employee.address = String(address).trim();
    if (status !== undefined && ['active', 'inactive', 'on-leave'].includes(status)) {
      employee.status = status;
    }
    if (joinDate !== undefined && joinDate) {
      employee.joinDate = new Date(joinDate);
    }
    if (role !== undefined) {
      employee.role = role;
      userUpdates.role = role;
    }

    await employee.save();

    // Sync updates to linked User document
    if (employee.user && Object.keys(userUpdates).length > 0) {
      await User.findByIdAndUpdate(employee.user, userUpdates);
    }

    const populatedEmployee = await Employee.findById(employee._id)
      .populate('user', 'email role fullName accountStatus');

    res.status(200).json({
      success: true,
      message: 'Employee updated successfully',
      employee: populatedEmployee
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Regenerate secure account setup link for an employee
// @route   POST /api/employees/:id/setup-link
// @access  Private (Admin, HR)
const regenerateSetupLink = async (req, res, next) => {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    const user = await User.findById(employee.user);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Linked user account not found' });
    }

    if (user.role === 'admin' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only Admins can generate a setup link for an Admin account'
      });
    }

    const { setupUrl, setupTokenExpires } = await reissueSetupLink(user);

    res.status(200).json({
      success: true,
      message: 'New account setup link generated',
      setupUrl,
      setupTokenExpires
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete employee (Admin & HR; HR cannot delete Admin; cannot delete self)
// @route   DELETE /api/employees/:id
// @access  Private (Admin, HR)
const deleteEmployee = async (req, res, next) => {
  try {
    const employee = await Employee.findById(req.params.id);

    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    if (employee.user && employee.user.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own employee record'
      });
    }

    if (employee.role === 'admin' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only Admins can delete an Admin record'
      });
    }

    // Clean up leave PDF files before deleting leave records
    const employeeLeaves = await Leave.find({ employee: employee._id }).select('document');
    employeeLeaves.forEach((leave) => {
      if (leave.document) removeUploadedFile(leave.document);
    });

    await Promise.all([
      Attendance.deleteMany({ employee: employee._id }),
      Leave.deleteMany({ employee: employee._id }),
      Candidate.updateMany(
        { convertedEmployee: employee._id },
        { $set: { convertedEmployee: null } }
      )
    ]);

    const linkedUserId = employee.user;
    await employee.deleteOne();

    // Remove linked non-admin user account to prevent orphaned login access
    if (linkedUserId) {
      const linkedUser = await User.findById(linkedUserId);
      if (linkedUser && linkedUser.role !== 'admin') {
        await linkedUser.deleteOne();
      }
    }

    res.status(200).json({
      success: true,
      message: 'Employee deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getEmployees,
  getEmployee,
  createEmployee,
  updateEmployee,
  regenerateSetupLink,
  deleteEmployee
};
