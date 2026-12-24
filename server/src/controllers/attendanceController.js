const Attendance = require('../models/Attendance');
const Employee = require('../models/Employee');
const {
  formatTime12,
  calculateWorkHours,
  parseDateStart,
  parseDateEnd,
  combineDateAndTime,
  getMonthBounds,
  parseTimeToMinutes
} = require('../utils/timeUtils');

// @desc    Get all attendance records with filters
// @route   GET /api/attendance
// @access  Private (Admin, HR)
const getAttendance = async (req, res, next) => {
  try {
    const { date, employee, month, year, status, department, role, search } = req.query;
    const query = {};

    if (date) {
      const start = parseDateStart(date);
      const end = parseDateEnd(date);
      if (start && end) {
        query.date = { $gte: start, $lte: end };
      }
    } else if (month && year) {
      const bounds = getMonthBounds(year, month);
      if (bounds) {
        query.date = { $gte: bounds.start, $lte: bounds.end };
      }
    }

    if (status) {
      query.status = status;
    }

    // Filter by Employee attributes cleanly before querying Attendance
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

    const attendance = await Attendance.find(query)
      .populate('employee', 'fullName employeeId email department position role status')
      .sort({ date: -1, createdAt: -1 });

    res.status(200).json({ success: true, attendance });
  } catch (error) {
    next(error);
  }
};

// @desc    Get employee's own attendance
// @route   GET /api/attendance/my
// @access  Private (Employee / Admin / HR with employee record)
const getMyAttendance = async (req, res, next) => {
  try {
    const employee = await Employee.findOne({ user: req.user._id });
    if (!employee) {
      return res.status(200).json({
        success: true,
        attendance: [],
        todayAttendance: null,
        summary: { present: 0, late: 0, halfDay: 0, absent: 0, totalHours: 0 },
        hasEmployeeRecord: false,
        message: 'No employee profile is linked to this account yet'
      });
    }

    const { month, year } = req.query;
    const query = { employee: employee._id };

    if (month && year) {
      const bounds = getMonthBounds(year, month);
      if (bounds) {
        query.date = { $gte: bounds.start, $lte: bounds.end };
      }
    }

    const todayStart = parseDateStart(new Date());
    const todayEnd = parseDateEnd(new Date());

    const [attendance, todayAttendance] = await Promise.all([
      Attendance.find(query).sort({ date: -1 }),
      Attendance.findOne({
        employee: employee._id,
        date: { $gte: todayStart, $lte: todayEnd }
      })
    ]);

    const summary = attendance.reduce(
      (acc, rec) => {
        if (rec.status === 'present') acc.present += 1;
        else if (rec.status === 'late') acc.late += 1;
        else if (rec.status === 'half-day') acc.halfDay += 1;
        else if (rec.status === 'absent') acc.absent += 1;
        acc.totalHours += Number(rec.workHours) || 0;
        return acc;
      },
      { present: 0, late: 0, halfDay: 0, absent: 0, totalHours: 0 }
    );
    summary.totalHours = Math.round(summary.totalHours * 100) / 100;

    res.status(200).json({
      success: true,
      attendance,
      todayAttendance,
      summary,
      hasEmployeeRecord: true
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Check-in
// @route   POST /api/attendance/checkin
// @access  Private
const checkIn = async (req, res, next) => {
  try {
    const employee = await Employee.findOne({ user: req.user._id });
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: 'Employee record not found. Please contact HR/Admin.'
      });
    }

    const now = new Date();
    const todayStart = parseDateStart(now);
    const todayEnd = parseDateEnd(now);

    const existing = await Attendance.findOne({
      employee: employee._id,
      date: { $gte: todayStart, $lte: todayEnd }
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Already checked in for today'
      });
    }

    const checkInTime = formatTime12(now);

    // 9:00 AM is the standard start time; after 9:00 AM is marked late
    const standardStart = new Date(todayStart);
    standardStart.setHours(9, 15, 0, 0); // 15-minute grace period? Keep strict 9:00 AM per original logic
    const strictStart = new Date(todayStart);
    strictStart.setHours(9, 0, 59, 999);
    const status = now > strictStart ? 'late' : 'present';

    const attendance = await Attendance.create({
      employee: employee._id,
      date: todayStart,
      checkIn: checkInTime,
      checkInAt: now,
      status,
      workHours: 0
    });

    res.status(201).json({
      success: true,
      message: `Checked in successfully at ${checkInTime}`,
      attendance
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Check-out
// @route   PUT /api/attendance/checkout/:id
// @access  Private
const checkOut = async (req, res, next) => {
  try {
    const employee = await Employee.findOne({ user: req.user._id });
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: 'Employee record not found'
      });
    }

    const attendance = await Attendance.findById(req.params.id);
    if (!attendance) {
      return res.status(404).json({ success: false, message: 'Attendance record not found' });
    }

    if (attendance.employee.toString() !== employee._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to check out this attendance record'
      });
    }

    if (attendance.checkOut) {
      return res.status(400).json({ success: false, message: 'Already checked out for this record' });
    }

    if (!attendance.checkIn) {
      return res.status(400).json({ success: false, message: 'Cannot check out without a check-in time' });
    }

    const now = new Date();
    const checkOutTime = formatTime12(now);

    // Ensure accurate AM/PM-safe calculation (prefers timestamps if record is from today)
    const isSameDay = parseDateStart(attendance.date)?.getTime() === parseDateStart(now)?.getTime();
    if (!isSameDay && !attendance.checkInAt) {
      return res.status(400).json({
        success: false,
        message: 'Invalid check-out: cannot check out a previous day record automatically. Contact HR/Admin.'
      });
    }

    const { hours, error } = calculateWorkHours(
      attendance.checkIn,
      checkOutTime,
      attendance.checkInAt,
      now
    );

    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    attendance.checkOut = checkOutTime;
    attendance.checkOutAt = now;
    attendance.workHours = hours;

    await attendance.save();

    res.status(200).json({
      success: true,
      message: `Checked out successfully at ${checkOutTime} (${hours} hrs)`,
      attendance
    });
  } catch (error) {
    next(error);
  }
};

// @desc    HR/Admin manually create attendance record
// @route   POST /api/attendance/manual
// @access  Private (Admin, HR)
const createManualAttendance = async (req, res, next) => {
  try {
    const { employee, date, checkIn, checkOut, status, notes } = req.body;

    if (!employee || !date) {
      return res.status(400).json({
        success: false,
        message: 'Employee and date are required'
      });
    }

    const employeeDoc = await Employee.findById(employee);
    if (!employeeDoc) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    const attendanceDate = parseDateStart(date);
    if (!attendanceDate) {
      return res.status(400).json({ success: false, message: 'Invalid date format' });
    }
    const dayEnd = parseDateEnd(attendanceDate);

    const existing = await Attendance.findOne({
      employee,
      date: { $gte: attendanceDate, $lte: dayEnd }
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Attendance record already exists for this employee on the selected date'
      });
    }

    const validStatuses = ['present', 'absent', 'late', 'half-day'];
    const attendanceStatus = status && validStatuses.includes(status) ? status : 'present';

    let formattedIn = '';
    let formattedOut = '';
    let checkInAt = undefined;
    let checkOutAt = undefined;
    let workHours = 0;

    if (checkIn && String(checkIn).trim()) {
      if (parseTimeToMinutes(checkIn) === null) {
        return res.status(400).json({ success: false, message: 'Invalid check-in time format' });
      }
      formattedIn = formatTime12(checkIn);
      checkInAt = combineDateAndTime(attendanceDate, checkIn);
    }

    if (checkOut && String(checkOut).trim()) {
      if (parseTimeToMinutes(checkOut) === null) {
        return res.status(400).json({ success: false, message: 'Invalid check-out time format' });
      }
      formattedOut = formatTime12(checkOut);
      checkOutAt = combineDateAndTime(attendanceDate, checkOut);
    }

    if (formattedOut && !formattedIn) {
      return res.status(400).json({
        success: false,
        message: 'Check-in time is required when providing a check-out time'
      });
    }

    if (formattedIn && formattedOut) {
      const calc = calculateWorkHours(formattedIn, formattedOut);
      if (calc.error) {
        return res.status(400).json({ success: false, message: calc.error });
      }
      workHours = calc.hours;
    }

    const attendance = await Attendance.create({
      employee,
      date: attendanceDate,
      checkIn: formattedIn || undefined,
      checkOut: formattedOut || undefined,
      checkInAt,
      checkOutAt,
      status: attendanceStatus,
      workHours,
      notes: notes ? String(notes).trim() : ''
    });

    const populated = await Attendance.findById(attendance._id)
      .populate('employee', 'fullName employeeId email department position role status');

    res.status(201).json({
      success: true,
      message: 'Attendance record created successfully',
      attendance: populated
    });
  } catch (error) {
    next(error);
  }
};

// @desc    HR/Admin manually update attendance
// @route   PUT /api/attendance/:id
// @access  Private (Admin, HR)
const updateAttendance = async (req, res, next) => {
  try {
    const attendance = await Attendance.findById(req.params.id);

    if (!attendance) {
      return res.status(404).json({ success: false, message: 'Attendance record not found' });
    }

    const { checkIn, checkOut, status, notes } = req.body;

    if (status !== undefined) {
      const validStatuses = ['present', 'absent', 'late', 'half-day'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid attendance status' });
      }
      attendance.status = status;
    }

    if (notes !== undefined) {
      attendance.notes = String(notes).trim();
    }

    if (checkIn !== undefined) {
      if (!checkIn || !String(checkIn).trim()) {
        attendance.checkIn = undefined;
        attendance.checkInAt = undefined;
      } else {
        if (parseTimeToMinutes(checkIn) === null) {
          return res.status(400).json({ success: false, message: 'Invalid check-in time format' });
        }
        attendance.checkIn = formatTime12(checkIn);
        attendance.checkInAt = combineDateAndTime(attendance.date, checkIn);
      }
    }

    if (checkOut !== undefined) {
      if (!checkOut || !String(checkOut).trim()) {
        attendance.checkOut = undefined;
        attendance.checkOutAt = undefined;
      } else {
        if (parseTimeToMinutes(checkOut) === null) {
          return res.status(400).json({ success: false, message: 'Invalid check-out time format' });
        }
        attendance.checkOut = formatTime12(checkOut);
        attendance.checkOutAt = combineDateAndTime(attendance.date, checkOut);
      }
    }

    if (attendance.checkOut && !attendance.checkIn) {
      return res.status(400).json({
        success: false,
        message: 'Check-in time is required when providing a check-out time'
      });
    }

    if (attendance.checkIn && attendance.checkOut) {
      const calc = calculateWorkHours(attendance.checkIn, attendance.checkOut);
      if (calc.error) {
        return res.status(400).json({ success: false, message: calc.error });
      }
      attendance.workHours = calc.hours;
    } else {
      attendance.workHours = 0;
    }

    await attendance.save();

    const populated = await Attendance.findById(attendance._id)
      .populate('employee', 'fullName employeeId email department position role status');

    res.status(200).json({
      success: true,
      message: 'Attendance record updated successfully',
      attendance: populated
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete attendance record
// @route   DELETE /api/attendance/:id
// @access  Private (Admin, HR)
const deleteAttendance = async (req, res, next) => {
  try {
    const attendance = await Attendance.findById(req.params.id);
    if (!attendance) {
      return res.status(404).json({ success: false, message: 'Attendance record not found' });
    }
    await attendance.deleteOne();
    res.status(200).json({ success: true, message: 'Attendance record deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAttendance,
  getMyAttendance,
  checkIn,
  checkOut,
  createManualAttendance,
  updateAttendance,
  deleteAttendance
};
