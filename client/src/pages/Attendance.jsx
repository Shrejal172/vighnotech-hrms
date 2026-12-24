import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  getAttendance,
  getMyAttendance,
  checkIn,
  checkOut,
  createManualAttendance,
  updateAttendance,
  deleteAttendance
} from '../services/attendanceService';
import { getEmployees } from '../services/employeeService';
import { formatDate, toDateInputValue, timeToInputValue } from '../utils/dateUtils';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import StatusBadge from '../components/StatusBadge';

const INITIAL_MANUAL_FORM = {
  employee: '',
  date: toDateInputValue(new Date()),
  checkIn: '09:00',
  checkOut: '17:30',
  status: 'present',
  notes: ''
};

const Attendance = () => {
  const { user } = useAuth();
  const toast = useToast();
  const isAdminOrHR = user?.role === 'admin' || user?.role === 'hr';

  const [attendance, setAttendance] = useState([]);
  const [todayRecord, setTodayRecord] = useState(null);
  const [mySummary, setMySummary] = useState(null);
  const [hasEmployeeRecord, setHasEmployeeRecord] = useState(true);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Admin/HR metadata & filters
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  // Employee month/year filter
  const [monthFilter, setMonthFilter] = useState('');

  // Modals
  const [showModal, setShowModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [formData, setFormData] = useState(INITIAL_MANUAL_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAttendanceData = useCallback(async () => {
    setLoading(true);
    try {
      if (isAdminOrHR) {
        const params = {};
        if (search.trim()) params.search = search.trim();
        if (departmentFilter) params.department = departmentFilter;
        if (roleFilter) params.role = roleFilter;
        if (statusFilter) params.status = statusFilter;
        if (dateFilter) params.date = dateFilter;

        const res = await getAttendance(params);
        setAttendance(res.attendance || []);
      } else {
        const params = {};
        if (monthFilter) {
          const [y, m] = monthFilter.split('-');
          params.year = y;
          params.month = m;
        }
        const res = await getMyAttendance(params);
        setAttendance(res.attendance || []);
        setTodayRecord(res.todayAttendance || null);
        setMySummary(res.summary || null);
        setHasEmployeeRecord(res.hasEmployeeRecord !== false);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to fetch attendance records');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminOrHR, search, departmentFilter, roleFilter, statusFilter, dateFilter, monthFilter]);

  useEffect(() => {
    const timer = setTimeout(fetchAttendanceData, 200);
    return () => clearTimeout(timer);
  }, [fetchAttendanceData]);

  useEffect(() => {
    if (!isAdminOrHR) return;
    getEmployees()
      .then((res) => {
        setEmployees(res.employees || []);
        setDepartments(res.departments || []);
      })
      .catch(() => {});
  }, [isAdminOrHR]);

  const handleCheckIn = async () => {
    setActionLoading(true);
    try {
      const res = await checkIn();
      toast.success(res.message || 'Checked in successfully');
      fetchAttendanceData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Check-in failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOut = async (id) => {
    setActionLoading(true);
    try {
      const res = await checkOut(id);
      toast.success(res.message || 'Checked out successfully');
      fetchAttendanceData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Check-out failed');
    } finally {
      setActionLoading(false);
    }
  };

  const resetForm = () => {
    setEditingRecord(null);
    setFormData({ ...INITIAL_MANUAL_FORM, date: toDateInputValue(new Date()) });
    setFormError('');
  };

  const openManualModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (record) => {
    setEditingRecord(record);
    setFormError('');
    setFormData({
      employee: record.employee?._id || '',
      date: toDateInputValue(record.date),
      checkIn: timeToInputValue(record.checkIn),
      checkOut: timeToInputValue(record.checkOut),
      status: record.status || 'present',
      notes: record.notes || ''
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    resetForm();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!editingRecord && !formData.employee) {
      setFormError('Please select an employee.');
      return;
    }
    if (!formData.date) {
      setFormError('Please select a date.');
      return;
    }
    if (formData.checkOut && !formData.checkIn) {
      setFormError('Check-in time is required when providing a check-out time.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingRecord) {
        await updateAttendance(editingRecord._id, {
          checkIn: formData.checkIn,
          checkOut: formData.checkOut,
          status: formData.status,
          notes: formData.notes
        });
        toast.success('Attendance record updated');
      } else {
        await createManualAttendance(formData);
        toast.success('Attendance record added');
      }
      closeModal();
      fetchAttendanceData();
    } catch (error) {
      setFormError(error.response?.data?.message || 'Failed to save attendance record');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAttendance(deleteTarget._id);
      toast.success('Attendance record deleted');
      setDeleteTarget(null);
      fetchAttendanceData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete record');
    } finally {
      setDeleting(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setDepartmentFilter('');
    setRoleFilter('');
    setStatusFilter('');
    setDateFilter('');
  };

  const hasFilters = Boolean(search || departmentFilter || roleFilter || statusFilter || dateFilter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#1e3a5f]">
            {isAdminOrHR ? 'Attendance Management' : 'My Attendance'}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {isAdminOrHR
              ? 'View, mark, and update employee attendance records'
              : 'Check in, check out, and view your attendance history'}
          </p>
        </div>
        {isAdminOrHR && (
          <button
            type="button"
            onClick={openManualModal}
            className="self-start sm:self-auto bg-[#1e3a5f] text-white px-4 py-2.5 rounded-xl hover:bg-[#152a45] transition-colors font-semibold text-sm shadow-sm flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Mark Attendance
          </button>
        )}
      </div>

      {/* Employee Check-In / Check-Out Panel */}
      {!isAdminOrHR && (
        <>
          {!hasEmployeeRecord ? (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-sm text-amber-800">
              No employee profile is linked to your account yet. Please contact HR/Admin to enable check-in/check-out.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-[#1e3a5f]">Today's Attendance</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{formatDate(new Date())}</p>
                  {todayRecord ? (
                    <div className="mt-3 space-y-1.5 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-500">Status:</span>
                        <StatusBadge status={todayRecord.status} />
                      </div>
                      <p className="text-slate-600">
                        Check-In: <span className="font-semibold text-slate-900">{todayRecord.checkIn || '-'}</span>
                      </p>
                      <p className="text-slate-600">
                        Check-Out: <span className="font-semibold text-slate-900">{todayRecord.checkOut || '-'}</span>
                      </p>
                      {todayRecord.workHours > 0 && (
                        <p className="text-slate-600">
                          Work Hours: <span className="font-semibold text-slate-900">{todayRecord.workHours} hrs</span>
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-slate-600">You have not checked in yet today.</p>
                  )}
                </div>

                <div className="shrink-0">
                  {!todayRecord ? (
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={handleCheckIn}
                      className="w-full sm:w-auto bg-emerald-600 text-white px-6 py-3 rounded-xl hover:bg-emerald-700 font-semibold text-sm shadow-sm transition-colors disabled:opacity-50"
                    >
                      {actionLoading ? 'Checking In...' : 'Check In Now'}
                    </button>
                  ) : !todayRecord.checkOut && todayRecord.checkIn ? (
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleCheckOut(todayRecord._id)}
                      className="w-full sm:w-auto bg-[#1e3a5f] text-white px-6 py-3 rounded-xl hover:bg-[#152a45] font-semibold text-sm shadow-sm transition-colors disabled:opacity-50"
                    >
                      {actionLoading ? 'Checking Out...' : 'Check Out Now'}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-semibold">
                      Day Completed
                    </span>
                  )}
                </div>
              </div>

              {/* Employee Summary Card */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                <h3 className="text-base font-bold text-[#1e3a5f] mb-3">Summary</h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="p-3 rounded-xl bg-emerald-50">
                    <p className="text-xs text-emerald-700">Present</p>
                    <p className="text-xl font-bold text-emerald-800">{mySummary?.present ?? 0}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50">
                    <p className="text-xs text-amber-700">Late</p>
                    <p className="text-xl font-bold text-amber-800">{mySummary?.late ?? 0}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-50">
                    <p className="text-xs text-blue-700">Half-Day</p>
                    <p className="text-xl font-bold text-blue-800">{mySummary?.halfDay ?? 0}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-100">
                    <p className="text-xs text-slate-600">Total Hrs</p>
                    <p className="text-xl font-bold text-[#1e3a5f]">{mySummary?.totalHours ?? 0}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Employee Month Filter */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center gap-3">
            <label className="text-sm font-medium text-slate-700">Filter by Month:</label>
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
            />
            {monthFilter && (
              <button
                type="button"
                onClick={() => setMonthFilter('')}
                className="text-xs font-semibold text-[#3b82f6] hover:text-[#1e3a5f]"
              >
                Show All
              </button>
            )}
          </div>
        </>
      )}

      {/* Admin / HR Search & Filters */}
      {isAdminOrHR && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee name or ID..."
              className="sm:col-span-2 px-4 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
            />
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
            >
              <option value="">All Departments</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
            >
              <option value="">All Roles</option>
              <option value="employee">Employee</option>
              <option value="hr">HR</option>
              <option value="admin">Admin</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="present">Present</option>
              <option value="late">Late</option>
              <option value="half-day">Half-Day</option>
              <option value="absent">Absent</option>
            </select>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
            />
          </div>
          {hasFilters && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-semibold text-[#3b82f6] hover:text-[#1e3a5f]"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* Attendance Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-[#1e3a5f]"></div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className={`w-full ${isAdminOrHR ? 'min-w-[820px]' : 'min-w-[580px]'}`}>
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {isAdminOrHR && (
                    <>
                      <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Employee</th>
                      <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Employee ID</th>
                    </>
                  )}
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Date</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Check In</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Check Out</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Work Hours</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Status</th>
                  {isAdminOrHR && (
                    <th className="px-5 py-3 text-right text-xs font-semibold text-slate-600 uppercase tracking-wide">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {attendance.map((record) => (
                  <tr key={record._id} className="hover:bg-slate-50/80 transition-colors">
                    {isAdminOrHR && (
                      <>
                        <td className="px-5 py-3.5 text-sm">
                          <div className="font-semibold text-slate-900">
                            {record.employee?.fullName || 'Unknown Employee'}
                          </div>
                          <div className="text-xs text-slate-500">
                            {record.employee?.department || '-'}
                            {record.employee?.role ? ` • ${record.employee.role.toUpperCase()}` : ''}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-sm font-medium text-[#1e3a5f] whitespace-nowrap">
                          {record.employee?.employeeId || '-'}
                        </td>
                      </>
                    )}
                    <td className="px-5 py-3.5 text-sm text-slate-800 whitespace-nowrap">
                      {formatDate(record.date)}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-slate-600 whitespace-nowrap">
                      {record.checkIn || '-'}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-slate-600 whitespace-nowrap">
                      {record.checkOut || '-'}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-slate-700 font-medium whitespace-nowrap">
                      {record.workHours > 0 ? `${record.workHours} hrs` : '-'}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={record.status} />
                    </td>
                    {isAdminOrHR && (
                      <td className="px-5 py-3.5 text-sm text-right whitespace-nowrap space-x-3">
                        <button
                          type="button"
                          onClick={() => openEditModal(record)}
                          className="text-[#3b82f6] hover:text-[#1e3a5f] font-medium"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(record)}
                          className="text-red-600 hover:text-red-700 font-medium"
                        >
                          Delete
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {attendance.length === 0 && (
              <div className="text-center py-12 text-slate-500 text-sm">
                No attendance records found.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mark / Edit Attendance Modal (Admin/HR) */}
      <Modal
        isOpen={showModal}
        onClose={closeModal}
        title={editingRecord ? 'Edit Attendance Record' : 'Mark Manual Attendance'}
        subtitle={
          editingRecord
            ? `${editingRecord.employee?.fullName || ''} — ${formatDate(editingRecord.date)}`
            : 'Working hours are automatically calculated with AM/PM precision.'
        }
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {formError}
            </div>
          )}

          {!editingRecord && (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Employee *</label>
                <select
                  value={formData.employee}
                  onChange={(e) => setFormData({ ...formData, employee: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                  required
                >
                  <option value="">Select Employee</option>
                  {employees.map((emp) => (
                    <option key={emp._id} value={emp._id}>
                      {emp.employeeId} — {emp.fullName} ({emp.department})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Date *</label>
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                  required
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Status *</label>
            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
            >
              <option value="present">Present</option>
              <option value="late">Late</option>
              <option value="half-day">Half-Day</option>
              <option value="absent">Absent</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Check In</label>
              <input
                type="time"
                value={formData.checkIn}
                onChange={(e) => setFormData({ ...formData, checkIn: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Check Out</label>
              <input
                type="time"
                value={formData.checkOut}
                onChange={(e) => setFormData({ ...formData, checkOut: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows="2"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              placeholder="Optional remarks"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-[#1e3a5f] text-white hover:bg-[#152a45] text-sm font-semibold disabled:opacity-50"
            >
              {submitting ? 'Saving...' : editingRecord ? 'Update Record' : 'Save Attendance'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Attendance Record"
        message={`Are you sure you want to delete the attendance record for ${deleteTarget?.employee?.fullName || 'this employee'} on ${formatDate(deleteTarget?.date)}?`}
        confirmText="Delete Record"
      />
    </div>
  );
};

export default Attendance;
