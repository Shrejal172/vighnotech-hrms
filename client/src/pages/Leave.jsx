import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  getLeaves,
  getMyLeaves,
  createLeave,
  updateLeaveStatus,
  deleteLeave,
  downloadLeaveDocument
} from '../services/leaveService';
import { getEmployees } from '../services/employeeService';
import { formatDate, extractErrorMessage } from '../utils/dateUtils';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import StatusBadge from '../components/StatusBadge';
import ApprovedLeaveCalendar from '../components/ApprovedLeaveCalendar';

const INITIAL_FORM = {
  employee: '',
  type: 'sick',
  startDate: '',
  endDate: '',
  reason: '',
  document: null
};

const MAX_PDF_BYTES = 5 * 1024 * 1024;

const Leave = () => {
  const { user } = useAuth();
  const toast = useToast();
  const isAdminOrHR = user?.role === 'admin' || user?.role === 'hr';
  const fileInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState('requests'); // 'requests' | 'calendar'
  const [leaves, setLeaves] = useState([]);
  const [hasEmployeeRecord, setHasEmployeeRecord] = useState(true);
  const [loading, setLoading] = useState(true);

  // Admin/HR metadata & filters
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Create Leave Modal
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Approve / Reject Modal
  const [decisionTarget, setDecisionTarget] = useState(null); // { leave, status }
  const [remarks, setRemarks] = useState('');
  const [deciding, setDeciding] = useState(false);

  // Delete Confirm Modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchLeavesData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (typeFilter) params.type = typeFilter;
      if (statusFilter) params.status = statusFilter;

      if (isAdminOrHR) {
        if (search.trim()) params.search = search.trim();
        if (departmentFilter) params.department = departmentFilter;
        if (roleFilter) params.role = roleFilter;
        const response = await getLeaves(params);
        setLeaves(response.leaves || []);
      } else {
        const response = await getMyLeaves(params);
        setLeaves(response.leaves || []);
        setHasEmployeeRecord(response.hasEmployeeRecord !== false);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to fetch leave requests');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminOrHR, search, departmentFilter, roleFilter, typeFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(fetchLeavesData, 200);
    return () => clearTimeout(timer);
  }, [fetchLeavesData]);

  useEffect(() => {
    if (!isAdminOrHR) return;
    getEmployees()
      .then((res) => {
        setEmployees(res.employees || []);
        setDepartments(res.departments || []);
      })
      .catch(() => {});
  }, [isAdminOrHR]);

  const resetForm = () => {
    setFormData(INITIAL_FORM);
    setFormError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openApplyModal = () => {
    resetForm();
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    resetForm();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setFormData((prev) => ({ ...prev, document: null }));
      return;
    }
    if (file.type !== 'application/pdf' || !file.name.toLowerCase().endsWith('.pdf')) {
      setFormError('Only PDF files (.pdf) are allowed for supporting documents.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setFormError('Document file size must be 5MB or less.');
      e.target.value = '';
      return;
    }
    setFormError('');
    setFormData((prev) => ({ ...prev, document: file }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (isAdminOrHR && !formData.employee) {
      setFormError('Please select an employee.');
      return;
    }
    if (!formData.startDate || !formData.endDate || !formData.reason.trim()) {
      setFormError('Start date, end date, and reason are required.');
      return;
    }
    if (new Date(formData.startDate) > new Date(formData.endDate)) {
      setFormError('End date must be on or after start date.');
      return;
    }

    setSubmitting(true);
    try {
      await createLeave({
        ...formData,
        reason: formData.reason.trim()
      });
      toast.success('Leave request submitted successfully');
      closeModal();
      fetchLeavesData();
    } catch (error) {
      setFormError(error.response?.data?.message || 'Failed to submit leave request');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecisionConfirm = async () => {
    if (!decisionTarget) return;
    setDeciding(true);
    try {
      await updateLeaveStatus(decisionTarget.leave._id, {
        status: decisionTarget.status,
        remarks: remarks.trim()
      });
      toast.success(`Leave request ${decisionTarget.status}`);
      setDecisionTarget(null);
      setRemarks('');
      fetchLeavesData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update leave status');
    } finally {
      setDeciding(false);
    }
  };

  const handleDownloadDoc = async (leave) => {
    try {
      await downloadLeaveDocument(
        leave._id,
        leave.document?.originalName || 'leave-document.pdf'
      );
      toast.success('Document download started');
    } catch (error) {
      const msg = await extractErrorMessage(error, 'Failed to download document');
      toast.error(msg);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteLeave(deleteTarget._id);
      toast.success('Leave request deleted');
      setDeleteTarget(null);
      fetchLeavesData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete leave request');
    } finally {
      setDeleting(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setDepartmentFilter('');
    setRoleFilter('');
    setTypeFilter('');
    setStatusFilter('');
  };

  const hasFilters = Boolean(search || departmentFilter || roleFilter || typeFilter || statusFilter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#1e3a5f]">
            {isAdminOrHR ? 'Leave Management' : 'My Leaves'}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {isAdminOrHR
              ? 'Manage employee leave requests and view the approved leave calendar'
              : 'Apply for leave and track your request statuses'}
          </p>
        </div>
        {(isAdminOrHR || hasEmployeeRecord) && (
          <button
            type="button"
            onClick={openApplyModal}
            className="self-start sm:self-auto bg-[#1e3a5f] text-white px-4 py-2.5 rounded-xl hover:bg-[#152a45] transition-colors font-semibold text-sm shadow-sm flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            {isAdminOrHR ? 'Create Leave Request' : 'Apply for Leave'}
          </button>
        )}
      </div>

      {/* Tabs for Admin/HR */}
      {isAdminOrHR && (
        <div className="flex gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('requests')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'requests'
                ? 'border-[#1e3a5f] text-[#1e3a5f]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Leave Requests
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'calendar'
                ? 'border-[#1e3a5f] text-[#1e3a5f]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Approved Leave Calendar
          </button>
        </div>
      )}

      {/* Calendar View (Admin/HR) */}
      {isAdminOrHR && activeTab === 'calendar' ? (
        <ApprovedLeaveCalendar departments={departments} />
      ) : (
        <>
          {!isAdminOrHR && !hasEmployeeRecord && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-sm text-amber-800">
              No employee profile is linked to your account yet. Please contact HR/Admin before applying for leave.
            </div>
          )}

          {/* Filters */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
            <div className={`grid grid-cols-1 sm:grid-cols-2 ${isAdminOrHR ? 'lg:grid-cols-5' : 'lg:grid-cols-2'} gap-3`}>
              {isAdminOrHR && (
                <>
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search employee name or ID..."
                    className="px-4 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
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
                </>
              )}
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              >
                <option value="">All Leave Types</option>
                <option value="sick">Sick Leave</option>
                <option value="casual">Casual Leave</option>
                <option value="annual">Annual Leave</option>
                <option value="unpaid">Unpaid Leave</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              >
                <option value="">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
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

          {/* Leave Requests Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            {loading ? (
              <div className="flex items-center justify-center h-48">
                <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-[#1e3a5f]"></div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className={`w-full ${isAdminOrHR ? 'min-w-[920px]' : 'min-w-[700px]'}`}>
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      {isAdminOrHR && (
                        <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Employee</th>
                      )}
                      <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Type</th>
                      <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Dates</th>
                      <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Reason</th>
                      <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Document</th>
                      <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Status</th>
                      <th className="px-5 py-3 text-right text-xs font-semibold text-slate-600 uppercase tracking-wide">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {leaves.map((leave) => {
                      const hasDoc = Boolean(leave.document?.filename || leave.document?.filepath);
                      return (
                        <tr key={leave._id} className="hover:bg-slate-50/80 transition-colors">
                          {isAdminOrHR && (
                            <td className="px-5 py-3.5 text-sm">
                              <div className="font-semibold text-slate-900">
                                {leave.employee?.fullName || 'Unknown Employee'}
                              </div>
                              <div className="text-xs text-slate-500">
                                {leave.employee?.employeeId || '-'}
                                {leave.employee?.department ? ` • ${leave.employee.department}` : ''}
                              </div>
                            </td>
                          )}
                          <td className="px-5 py-3.5 text-sm text-slate-800 capitalize whitespace-nowrap">
                            {leave.type} Leave
                          </td>
                          <td className="px-5 py-3.5 text-sm text-slate-600 whitespace-nowrap">
                            <div>{formatDate(leave.startDate)}</div>
                            <div className="text-xs text-slate-400">to {formatDate(leave.endDate)}</div>
                          </td>
                          <td className="px-5 py-3.5 text-sm text-slate-600 max-w-xs">
                            <p className="line-clamp-2">{leave.reason}</p>
                            {leave.remarks && (
                              <p className="text-xs text-slate-400 mt-0.5 italic">Note: {leave.remarks}</p>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-sm whitespace-nowrap">
                            {hasDoc ? (
                              <button
                                type="button"
                                onClick={() => handleDownloadDoc(leave)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#3b82f6] hover:text-[#1e3a5f]"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                </svg>
                                Download PDF
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">None</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge status={leave.status} />
                            {leave.approvedBy?.fullName && (
                              <div className="text-[11px] text-slate-400 mt-1">
                                by {leave.approvedBy.fullName}
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-sm text-right whitespace-nowrap space-x-3">
                            {isAdminOrHR && leave.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRemarks('');
                                    setDecisionTarget({ leave, status: 'approved' });
                                  }}
                                  className="text-emerald-600 hover:text-emerald-700 font-semibold"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRemarks('');
                                    setDecisionTarget({ leave, status: 'rejected' });
                                  }}
                                  className="text-red-600 hover:text-red-700 font-semibold"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {(isAdminOrHR || leave.status === 'pending') && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(leave)}
                                className="text-slate-500 hover:text-red-600 font-medium"
                              >
                                {isAdminOrHR ? 'Delete' : 'Cancel'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {leaves.length === 0 && (
                  <div className="text-center py-12 text-slate-500 text-sm">
                    No leave requests found.
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Apply / Create Leave Modal */}
      <Modal
        isOpen={showModal}
        onClose={closeModal}
        title={isAdminOrHR ? 'Create Leave Request' : 'Apply for Leave'}
        subtitle={
          isAdminOrHR
            ? 'Submit a leave request on behalf of an employee.'
            : 'Provide dates, reason, and an optional supporting PDF.'
        }
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {formError}
            </div>
          )}

          {isAdminOrHR && (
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
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Leave Type *</label>
            <select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
            >
              <option value="sick">Sick Leave</option>
              <option value="casual">Casual Leave</option>
              <option value="annual">Annual Leave</option>
              <option value="unpaid">Unpaid Leave</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Start Date *</label>
              <input
                type="date"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">End Date *</label>
              <input
                type="date"
                value={formData.endDate}
                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Reason *</label>
            <textarea
              value={formData.reason}
              onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
              rows="3"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              placeholder="Explain the reason for this leave"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Supporting Document (Optional PDF, max 5MB)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#1e3a5f] file:text-white hover:file:bg-[#152a45]"
            />
            {formData.document && (
              <p className="text-xs text-emerald-600 mt-1">Selected: {formData.document.name}</p>
            )}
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
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Approve / Reject Confirmation Modal */}
      <Modal
        isOpen={Boolean(decisionTarget)}
        onClose={() => setDecisionTarget(null)}
        title={decisionTarget?.status === 'approved' ? 'Approve Leave Request' : 'Reject Leave Request'}
        size="sm"
      >
        {decisionTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {decisionTarget.status === 'approved' ? 'Approve' : 'Reject'}{' '}
              <span className="font-semibold text-slate-900">
                {decisionTarget.leave.employee?.fullName || 'this employee'}
              </span>'s {decisionTarget.leave.type} leave from{' '}
              <span className="font-medium">{formatDate(decisionTarget.leave.startDate)}</span> to{' '}
              <span className="font-medium">{formatDate(decisionTarget.leave.endDate)}</span>?
            </p>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Remarks (optional)</label>
              <textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                rows="2"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                placeholder="Add optional review comment"
              />
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={deciding}
                onClick={() => setDecisionTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deciding}
                onClick={handleDecisionConfirm}
                className={`px-4 py-2 rounded-xl text-white text-sm font-semibold disabled:opacity-50 ${
                  decisionTarget.status === 'approved'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {deciding
                  ? 'Updating...'
                  : decisionTarget.status === 'approved'
                    ? 'Confirm Approve'
                    : 'Confirm Reject'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete / Cancel Leave Confirmation */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title={isAdminOrHR ? 'Delete Leave Request' : 'Cancel Leave Request'}
        message={`Are you sure you want to ${isAdminOrHR ? 'delete' : 'cancel'} this ${deleteTarget?.type} leave request (${formatDate(deleteTarget?.startDate)} – ${formatDate(deleteTarget?.endDate)})?`}
        confirmText={isAdminOrHR ? 'Delete Request' : 'Cancel Leave'}
      />
    </div>
  );
};

export default Leave;
