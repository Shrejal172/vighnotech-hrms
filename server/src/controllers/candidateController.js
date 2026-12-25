const Candidate = require('../models/Candidate');
const Employee = require('../models/Employee');
const User = require('../models/User');
const fs = require('fs');
const { generateUniqueEmployeeId } = require('../utils/idUtils');
const { findOrProvisionUser } = require('../utils/accountProvisioning');
const {
  resolveSafeUploadPath,
  isUploadAvailable,
  removeUploadedFile,
  sanitizeDownloadFilename
} = require('../utils/fileUtils');

function serializeCandidate(cand) {
  const obj = typeof cand.toObject === 'function' ? cand.toObject() : { ...cand };
  obj.resumeAvailable = isUploadAvailable(obj.resume);
  return obj;
}

// @desc    Get all candidates with search and filters
// @route   GET /api/candidates
// @access  Private (HR)
const getCandidates = async (req, res, next) => {
  try {
    const { position, status, search } = req.query;
    const query = {};

    if (position) query.appliedPosition = position;
    if (status) query.status = status;

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      query.$or = [
        { fullName: regex },
        { email: regex },
        { phone: regex },
        { appliedPosition: regex }
      ];
    }

    const [candidates, positions] = await Promise.all([
      Candidate.find(query)
        .populate('convertedEmployee', 'employeeId fullName department position status')
        .sort({ createdAt: -1 }),
      Candidate.distinct('appliedPosition')
    ]);

    res.status(200).json({
      success: true,
      candidates: candidates.map(serializeCandidate),
      positions: positions.filter(Boolean).sort()
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single candidate
// @route   GET /api/candidates/:id
// @access  Private (HR)
const getCandidate = async (req, res, next) => {
  try {
    const candidate = await Candidate.findById(req.params.id)
      .populate('convertedEmployee', 'employeeId fullName department position status');

    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate not found' });
    }

    res.status(200).json({ success: true, candidate: serializeCandidate(candidate) });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new candidate
// @route   POST /api/candidates
// @access  Private (HR)
const createCandidate = async (req, res, next) => {
  try {
    const { fullName, email, phone, appliedPosition, experience, status, notes } = req.body;

    if (!fullName || !email || !appliedPosition) {
      if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
      return res.status(400).json({
        success: false,
        message: 'Full name, email, and applied position are required'
      });
    }

    const validStatuses = ['Applied', 'Shortlisted', 'Interview', 'Selected', 'Rejected'];
    const candidateStatus = status && validStatuses.includes(status) ? status : 'Applied';

    const candidateData = {
      fullName: String(fullName).trim(),
      email: String(email).trim().toLowerCase(),
      phone: phone ? String(phone).trim() : '',
      appliedPosition: String(appliedPosition).trim(),
      experience: experience ? String(experience).trim() : '',
      status: candidateStatus,
      notes: notes ? String(notes).trim() : ''
    };

    if (req.file) {
      candidateData.resume = {
        filename: req.file.filename,
        filepath: req.file.path,
        originalName: req.file.originalname
      };
    }

    const candidate = await Candidate.create(candidateData);
    res.status(201).json({
      success: true,
      message: 'Candidate added successfully',
      candidate: serializeCandidate(candidate)
    });
  } catch (error) {
    if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
    next(error);
  }
};

// @desc    Update candidate
// @route   PUT /api/candidates/:id
// @access  Private (HR)
const updateCandidate = async (req, res, next) => {
  try {
    const candidate = await Candidate.findById(req.params.id);

    if (!candidate) {
      if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
      return res.status(404).json({ success: false, message: 'Candidate not found' });
    }

    const { fullName, email, phone, appliedPosition, experience, status, notes } = req.body;

    if (fullName !== undefined) candidate.fullName = String(fullName).trim();
    if (email !== undefined) candidate.email = String(email).trim().toLowerCase();
    if (phone !== undefined) candidate.phone = String(phone).trim();
    if (appliedPosition !== undefined) candidate.appliedPosition = String(appliedPosition).trim();
    if (experience !== undefined) candidate.experience = String(experience).trim();
    if (notes !== undefined) candidate.notes = String(notes).trim();

    if (status !== undefined) {
      if (candidate.status === 'Converted' && status !== 'Converted') {
        if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
        return res.status(400).json({
          success: false,
          message: 'Cannot change status of an already converted candidate'
        });
      }
      if (status === 'Converted' && candidate.status !== 'Converted') {
        if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
        return res.status(400).json({
          success: false,
          message: 'Use the Convert to Employee action to convert a candidate'
        });
      }
      candidate.status = status;
    }

    if (req.file) {
      const oldResume = candidate.resume;
      candidate.resume = {
        filename: req.file.filename,
        filepath: req.file.path,
        originalName: req.file.originalname
      };
      if (oldResume) removeUploadedFile(oldResume);
    }

    await candidate.save();

    const updated = await Candidate.findById(candidate._id)
      .populate('convertedEmployee', 'employeeId fullName department position status');

    res.status(200).json({
      success: true,
      message: 'Candidate updated successfully',
      candidate: serializeCandidate(updated)
    });
  } catch (error) {
    if (req.file) removeUploadedFile({ filename: req.file.filename, filepath: req.file.path });
    next(error);
  }
};

// @desc    Delete candidate
// @route   DELETE /api/candidates/:id
// @access  Private (HR)
const deleteCandidate = async (req, res, next) => {
  try {
    const candidate = await Candidate.findById(req.params.id);

    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate not found' });
    }

    if (candidate.resume) {
      removeUploadedFile(candidate.resume);
    }

    await candidate.deleteOne();
    res.status(200).json({ success: true, message: 'Candidate deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Download candidate resume (protected)
// @route   GET /api/candidates/:id/resume
// @access  Private (HR)
const downloadResume = async (req, res, next) => {
  try {
    const candidate = await Candidate.findById(req.params.id);

    if (!candidate || !candidate.resume || (!candidate.resume.filename && !candidate.resume.filepath)) {
      return res.status(404).json({ success: false, message: 'No resume uploaded for this candidate' });
    }

    const safePath = resolveSafeUploadPath(candidate.resume);
    if (!safePath || !fs.existsSync(safePath)) {
      return res.status(404).json({ success: false, message: 'Resume file could not be found on server' });
    }

    const downloadName = sanitizeDownloadFilename(
      candidate.resume.originalName,
      `${candidate.fullName.replace(/\s+/g, '_')}_resume.pdf`
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
    return res.download(safePath, downloadName);
  } catch (error) {
    next(error);
  }
};

// @desc    Convert selected candidate to employee (works even if candidate never registered)
// @route   POST /api/candidates/:id/convert
// @access  Private (HR)
const convertToEmployee = async (req, res, next) => {
  let provisionedUserId = null;

  try {
    const candidate = await Candidate.findById(req.params.id);

    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate not found' });
    }

    // Prevent duplicate conversion
    if (candidate.status === 'Converted' || candidate.convertedEmployee) {
      return res.status(400).json({
        success: false,
        message: 'Candidate has already been converted to an employee'
      });
    }

    if (candidate.status !== 'Selected') {
      return res.status(400).json({
        success: false,
        message: 'Only candidates with status "Selected" can be converted to employees'
      });
    }

    const { department, position, salary, role, joinDate, phone, address } = req.body || {};
    if (role !== undefined && !['employee', 'hr'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role. Allowed roles are: employee, hr'
      });
    }
    const assignedRole = role || 'employee';

    const numericSalary = salary !== undefined && salary !== '' ? Number(salary) : 0;
    if (Number.isNaN(numericSalary) || numericSalary < 0) {
      return res.status(400).json({
        success: false,
        message: 'Salary must be a valid non-negative number'
      });
    }

    // Check if an employee already exists with this email
    const existingEmployeeByEmail = await Employee.findOne({ email: candidate.email });
    if (existingEmployeeByEmail) {
      return res.status(409).json({
        success: false,
        message: `An employee with email ${candidate.email} already exists (${existingEmployeeByEmail.employeeId})`
      });
    }

    // Provision a new user account if candidate never registered
    const { user, isNewlyCreated, setupUrl, setupTokenExpires } = await findOrProvisionUser({
      fullName: candidate.fullName,
      email: candidate.email,
      role: assignedRole
    });

    if (isNewlyCreated) {
      provisionedUserId = user._id;
    } else {
      const existingByUser = await Employee.findOne({ user: user._id });
      if (existingByUser) {
        return res.status(409).json({
          success: false,
          message: `An employee record already exists for this user account (${existingByUser.employeeId})`
        });
      }
      if (user.role === 'hr' && user._id.toString() !== req.user._id.toString() && role && role !== user.role) {
        return res.status(403).json({
          success: false,
          message: "You cannot change another HR account's role"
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
      fullName: candidate.fullName,
      email: candidate.email,
      phone: phone !== undefined ? String(phone).trim() : (candidate.phone || ''),
      department: department && String(department).trim() ? String(department).trim() : 'General',
      position: position && String(position).trim() ? String(position).trim() : candidate.appliedPosition,
      salary: numericSalary,
      address: address ? String(address).trim() : '',
      role: user.role,
      status: 'active',
      joinDate: joinDate ? new Date(joinDate) : new Date()
    });

    candidate.status = 'Converted';
    candidate.convertedEmployee = employee._id;
    candidate.convertedAt = new Date();
    await candidate.save();

    const [populatedEmployee, populatedCandidate] = await Promise.all([
      Employee.findById(employee._id).populate('user', 'email role fullName accountStatus'),
      Candidate.findById(candidate._id).populate('convertedEmployee', 'employeeId fullName department position status')
    ]);

    res.status(201).json({
      success: true,
      message: isNewlyCreated
        ? 'Candidate converted to employee and account setup link generated'
        : 'Candidate converted to employee successfully',
      employee: populatedEmployee,
      candidate: populatedCandidate,
      accountProvisioned: isNewlyCreated,
      setupUrl,
      setupTokenExpires
    });
  } catch (error) {
    if (provisionedUserId) {
      await User.findByIdAndDelete(provisionedUserId).catch(() => {});
    }
    next(error);
  }
};

module.exports = {
  getCandidates,
  getCandidate,
  createCandidate,
  updateCandidate,
  deleteCandidate,
  downloadResume,
  convertToEmployee
};
