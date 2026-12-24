const Employee = require('../models/Employee');
const Candidate = require('../models/Candidate');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const { parseDateStart, parseDateEnd } = require('../utils/timeUtils');

// @desc    Get dashboard statistics (dynamic from MongoDB)
// @route   GET /api/dashboard/stats
// @access  Private
const getDashboardStats = async (req, res, next) => {
  try {
    const userRole = req.user.role;
    const todayStart = parseDateStart(new Date());
    const todayEnd = parseDateEnd(new Date());

    if (userRole === 'admin' || userRole === 'hr') {
      const [
        totalEmployees,
        activeEmployees,
        totalCandidates,
        selectedCandidates,
        pendingLeaves,
        todayRecords,
        recentLeaves,
        recentCandidates,
        recentEmployees
      ] = await Promise.all([
        Employee.countDocuments(),
        Employee.countDocuments({ status: 'active' }),
        Candidate.countDocuments(),
        Candidate.countDocuments({ status: 'Selected' }),
        Leave.countDocuments({ status: 'pending' }),
        Attendance.find({ date: { $gte: todayStart, $lte: todayEnd } }).select('status').lean(),
        Leave.find()
          .sort({ createdAt: -1 })
          .limit(5)
          .populate('employee', 'fullName employeeId')
          .select('type status startDate endDate createdAt employee')
          .lean(),
        Candidate.find()
          .sort({ createdAt: -1 })
          .limit(3)
          .select('fullName appliedPosition status createdAt')
          .lean(),
        Employee.find()
          .sort({ createdAt: -1 })
          .limit(3)
          .select('fullName employeeId department position createdAt')
          .lean()
      ]);

      const lateToday = todayRecords.filter((r) => r.status === 'late').length;
      const halfDayToday = todayRecords.filter((r) => r.status === 'half-day').length;
      const absentToday = todayRecords.filter((r) => r.status === 'absent').length;
      const presentToday = todayRecords.filter((r) =>
        ['present', 'late', 'half-day'].includes(r.status)
      ).length;

      const recentActivities = [
        ...recentLeaves.map((leave) => ({
          id: leave._id,
          category: 'leave',
          title: `${leave.employee?.fullName || 'Employee'} requested ${leave.type} leave`,
          subtitle: `${leave.employee?.employeeId || ''}${leave.employee?.employeeId ? ' • ' : ''}${new Date(leave.startDate).toLocaleDateString()} - ${new Date(leave.endDate).toLocaleDateString()}`,
          status: leave.status,
          timestamp: leave.createdAt
        })),
        ...recentCandidates.map((cand) => ({
          id: cand._id,
          category: 'candidate',
          title: `Candidate ${cand.fullName} — ${cand.appliedPosition}`,
          subtitle: 'Candidate Pipeline',
          status: cand.status,
          timestamp: cand.createdAt
        })),
        ...recentEmployees.map((emp) => ({
          id: emp._id,
          category: 'employee',
          title: `${emp.fullName} joined ${emp.department}`,
          subtitle: `${emp.employeeId} • ${emp.position}`,
          status: 'active',
          timestamp: emp.createdAt
        }))
      ]
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 8);

      return res.status(200).json({
        success: true,
        stats: {
          totalEmployees,
          activeEmployees,
          totalCandidates,
          selectedCandidates,
          pendingLeaves,
          attendanceOverview: {
            present: presentToday,
            late: lateToday,
            halfDay: halfDayToday,
            absent: absentToday,
            total: activeEmployees
          }
        },
        recentActivities
      });
    }

    // Employee Dashboard — strictly personal records
    const employee = await Employee.findOne({ user: req.user._id });
    if (!employee) {
      return res.status(200).json({
        success: true,
        stats: {
          hasEmployeeRecord: false,
          myStatus: 'pending',
          myPendingLeaves: 0,
          myApprovedLeaves: 0,
          myAttendanceThisMonth: 0,
          myHoursThisMonth: 0,
          myTodayAttendance: null
        },
        recentActivities: []
      });
    }

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

    const [
      myPendingLeaves,
      myApprovedLeaves,
      monthAttendance,
      myTodayAttendance,
      myRecentLeaves,
      myRecentAttendance
    ] = await Promise.all([
      Leave.countDocuments({ employee: employee._id, status: 'pending' }),
      Leave.countDocuments({ employee: employee._id, status: 'approved' }),
      Attendance.find({
        employee: employee._id,
        date: { $gte: startOfMonth, $lte: todayEnd }
      }).select('status workHours').lean(),
      Attendance.findOne({
        employee: employee._id,
        date: { $gte: todayStart, $lte: todayEnd }
      }).lean(),
      Leave.find({ employee: employee._id })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('type status startDate endDate createdAt')
        .lean(),
      Attendance.find({ employee: employee._id })
        .sort({ date: -1 })
        .limit(5)
        .select('date checkIn checkOut status workHours createdAt')
        .lean()
    ]);

    const myAttendanceThisMonth = monthAttendance.filter((r) =>
      ['present', 'late', 'half-day'].includes(r.status)
    ).length;

    const myHoursThisMonth = Math.round(
      monthAttendance.reduce((sum, r) => sum + (Number(r.workHours) || 0), 0) * 100
    ) / 100;

    const recentActivities = [
      ...myRecentLeaves.map((leave) => ({
        id: leave._id,
        category: 'leave',
        title: `${leave.type.charAt(0).toUpperCase() + leave.type.slice(1)} Leave Request`,
        subtitle: `${new Date(leave.startDate).toLocaleDateString()} - ${new Date(leave.endDate).toLocaleDateString()}`,
        status: leave.status,
        timestamp: leave.createdAt
      })),
      ...myRecentAttendance.map((att) => ({
        id: att._id,
        category: 'attendance',
        title: `Attendance — ${new Date(att.date).toLocaleDateString()}`,
        subtitle: att.checkIn
          ? `In: ${att.checkIn}${att.checkOut ? ` • Out: ${att.checkOut}` : ''}${att.workHours ? ` • ${att.workHours}h` : ''}`
          : 'No check-in recorded',
        status: att.status,
        timestamp: att.createdAt || att.date
      }))
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 8);

    return res.status(200).json({
      success: true,
      stats: {
        hasEmployeeRecord: true,
        myPendingLeaves,
        myApprovedLeaves,
        myAttendanceThisMonth,
        myHoursThisMonth,
        myStatus: employee.status,
        employeeId: employee.employeeId,
        department: employee.department,
        position: employee.position,
        myTodayAttendance
      },
      recentActivities
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardStats
};
