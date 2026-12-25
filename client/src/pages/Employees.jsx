import React, { useState, useEffect, useCallback } from 'react';
import {
  getEmployees,
  getUnlinkedUsers,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  regenerateSetupLink
} from '../services/employeeService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, toDateInputValue } from '../utils/dateUtils';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import SetupLinkModal from '../components/SetupLinkModal';
import StatusBadge from '../components/StatusBadge';
import FilterBar, { FILTER_INPUT_CLASS, FILTER_SELECT_CLASS } from '../components/FilterBar';

const INITIAL_FORM = {
  fullName: '',
  email: '',
  phone: '',
  department: '',
  position: '',
  salary: '',
  role: 'employee',
  status: 'active',
  joinDate: toDateInputValue(new Date()),
  address: ''
};

const Employees = () => {
  const { user } = useAuth();
  const toast = useToast();

  const [employees, setEmployees] = useState([]);
  const [unlinkedUsers, setUnlinkedUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [onboardingUser, setOnboardingUser] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');

  const [viewingEmployee, setViewingEmployee] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [setupInfo, setSetupInfo] = useState(null);

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (departmentFilter) params.department = departmentFilter;
      if (roleFilter) params.role = roleFilter;
      if (statusFilter) params.status = statusFilter;

      const [empResponse, unlinkedResponse] = await Promise.all([
        getEmployees(params),
        getUnlinkedUsers().catch(() => ({ users: [] }))
      ]);
      setEmployees(empResponse.employees || []);
      setUnlinkedUsers(unlinkedResponse.users || []);
      if (empResponse.departments) {
        setDepartments(empResponse.departments);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to fetch employees');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, departmentFilter, roleFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(fetchEmployees, 250);
    return () => clearTimeout(timer);
  }, [fetchEmployees]);

  const resetForm = () => {
    setFormData({ ...INITIAL_FORM, joinDate: toDateInputValue(new Date()) });
    setEditingEmployee(null);
    setOnboardingUser(null);
    setFormError('');
  };

  const openOnboardModal = (unlinkedUser) => {
    resetForm();
    setOnboardingUser(unlinkedUser);
    setFormData({
      ...INITIAL_FORM,
      fullName: unlinkedUser.fullName || '',
      email: unlinkedUser.email || '',
      role: unlinkedUser.role === 'hr' ? 'hr' : 'employee',
      joinDate: toDateInputValue(new Date())
    });
    setShowFormModal(true);
  };

  const openAddModal = () => {
    resetForm();
    setShowFormModal(true);
  };

  const openEditModal = (employee) => {
    setEditingEmployee(employee);
    setFormError('');
    setFormData({
      fullName: employee.fullName || '',
      email: employee.email || '',
      phone: employee.phone || '',
      department: employee.department || '',
      position: employee.position || '',
      salary: employee.salary ?? '',
      role: employee.role || 'employee',
      status: employee.status || 'active',
      joinDate: employee.joinDate ? toDateInputValue(employee.joinDate) : toDateInputValue(new Date()),
      address: employee.address || ''
    });
    setShowFormModal(true);
  };

  const closeFormModal = () => {
    setShowFormModal(false);
    resetForm();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.fullName.trim() || !formData.email.trim() || !formData.department.trim() || !formData.position.trim()) {
      setFormError('Please fill in all required fields.');
      return;
    }
    if (formData.salary === '' || Number(formData.salary) < 0) {
      setFormError('Please enter a valid non-negative salary.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...formData,
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        department: formData.department.trim(),
        position: formData.position.trim(),
        salary: Number(formData.salary)
      };

      if (editingEmployee) {
        await updateEmployee(editingEmployee._id, payload);
        toast.success('Employee updated successfully');
        closeFormModal();
      } else {
        const res = await createEmployee(payload);
        toast.success(res.message || 'Employee created successfully');
        closeFormModal();
        if (res.setupUrl) {
          setSetupInfo({
            setupUrl: res.setupUrl,
            setupTokenExpires: res.setupTokenExpires,
            employeeName: res.employee?.fullName,
            email: res.employee?.email
          });
        }
      }
      fetchEmployees();
    } catch (error) {
      setFormError(error.response?.data?.message || 'Operation failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteEmployee(deleteTarget._id);
      toast.success('Employee deleted successfully');
      setDeleteTarget(null);
      fetchEmployees();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete employee');
    } finally {
      setDeleting(false);
    }
  };

  const handleRegenerateSetupLink = async (employee) => {
    try {
      const res = await regenerateSetupLink(employee._id);
      setSetupInfo({
        setupUrl: res.setupUrl,
        setupTokenExpires: res.setupTokenExpires,
        employeeName: employee.fullName,
        email: employee.email
      });
      toast.success('New setup link generated');
      fetchEmployees();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to generate setup link');
    }
  };

  const clearFilters = () => {
    setSearch('');
    setDepartmentFilter('');
    setRoleFilter('');
    setStatusFilter('');
  };

  const hasFilters = Boolean(search || departmentFilter || roleFilter || statusFilter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#1e3a5f]">Employee Management</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Add, edit, assign roles, and manage employee records
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="self-start sm:self-auto bg-[#1e3a5f] text-white px-4 py-2.5 rounded-xl hover:bg-[#152a45] transition-colors font-semibold text-sm shadow-sm flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Employee
        </button>
      </div>

      {/* Pending Onboarding (Self-registered users without Employee profile) */}
      {unlinkedUsers.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-amber-900">
                Pending Onboarding ({unlinkedUsers.length})
              </h3>
              <p className="text-xs text-amber-800 mt-0.5">
                These registered accounts do not yet have a linked employee profile. Review and link them to enable attendance and leave tracking.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {unlinkedUsers.map((u) => (
              <div
                key={u._id}
                className="bg-white rounded-xl border border-amber-200 p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{u.fullName}</p>
                  <p className="text-xs text-slate-500 truncate">{u.email}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Registered {formatDate(u.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openOnboardModal(u)}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-[#1e3a5f] text-white text-xs font-semibold hover:bg-[#152a45] transition-colors"
                >
                  Link &amp; Onboard
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <FilterBar
        gridClassName="grid-cols-2 md:grid-cols-3 lg:grid-cols-5"
        hasFilters={hasFilters}
        onClear={clearFilters}
      >
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, or ID..."
          className={`${FILTER_INPUT_CLASS} col-span-2 md:col-span-3 lg:col-span-2`}
        />
        <select
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          className={FILTER_SELECT_CLASS}
        >
          <option value="">All Departments</option>
          {departments.map((dept) => (
            <option key={dept} value={dept}>{dept}</option>
          ))}
        </select>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className={FILTER_SELECT_CLASS}
        >
          <option value="">All Roles</option>
          <option value="employee">Employee</option>
          <option value="hr">HR</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${FILTER_SELECT_CLASS} col-span-2 md:col-span-1`}
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="on-leave">On Leave</option>
        </select>
      </FilterBar>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-[#1e3a5f]"></div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Employee ID</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Name</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Email</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Department</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Designation</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Role</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Status</th>
                  <th className="px-5 py-3 text-right text-xs font-semibold text-slate-600 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {employees.map((emp) => {
                  const isSelf = emp.user?._id === user?.id || emp.user === user?.id;
                  const isTargetAnotherHR = emp.role === 'hr' && !isSelf;
                  const canDelete = emp.role !== 'hr' && !isSelf;
                  const setupPending = emp.user?.accountStatus === 'pending_setup';

                  return (
                    <tr key={emp._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3.5 text-sm font-semibold text-[#1e3a5f] whitespace-nowrap">
                        {emp.employeeId}
                      </td>
                      <td className="px-5 py-3.5 text-sm font-medium text-slate-900">
                        <div>{emp.fullName}</div>
                        {setupPending && (
                          <div className="mt-1">
                            <StatusBadge status="pending_setup" />
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-sm text-slate-600">{emp.email}</td>
                      <td className="px-5 py-3.5 text-sm text-slate-600">{emp.department}</td>
                      <td className="px-5 py-3.5 text-sm text-slate-600">{emp.position}</td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={emp.role} />
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={emp.status} />
                      </td>
                      <td className="px-5 py-3.5 text-sm text-right whitespace-nowrap space-x-3">
                        <button
                          type="button"
                          onClick={() => setViewingEmployee(emp)}
                          className="text-slate-600 hover:text-[#1e3a5f] font-medium"
                        >
                          View
                        </button>
                        {setupPending && !isTargetAnotherHR && (
                          <button
                            type="button"
                            onClick={() => handleRegenerateSetupLink(emp)}
                            className="text-amber-600 hover:text-amber-700 font-medium"
                          >
                            Setup Link
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(emp)}
                          className="text-[#3b82f6] hover:text-[#1e3a5f] font-medium"
                        >
                          Edit
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(emp)}
                            className="text-red-600 hover:text-red-700 font-medium"
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {employees.length === 0 && (
              <div className="text-center py-12 text-slate-500 text-sm">
                {hasFilters ? 'No employees match your current filters.' : 'No employees found. Click "Add Employee" to get started.'}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Employee Modal */}
      <Modal
        isOpen={showFormModal}
        onClose={closeFormModal}
        title={editingEmployee ? 'Edit Employee' : onboardingUser ? 'Link & Onboard Registered User' : 'Add Employee'}
        subtitle={
          editingEmployee
            ? `Updating ${editingEmployee.employeeId}`
            : onboardingUser
              ? `Linking existing account (${onboardingUser.email}). Their existing login password will be preserved.`
              : 'If no login account exists for this email, a secure one-time setup link will be generated.'
        }
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                placeholder="Jane Doe"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                value={formData.email}
                readOnly={Boolean(onboardingUser)}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className={`w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none ${onboardingUser ? 'bg-slate-100 text-slate-600' : ''}`}
                placeholder="jane@vighnotech.com"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                placeholder="+91 9876543210"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Department *</label>
              <input
                type="text"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                placeholder="Engineering"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Designation *</label>
              <input
                type="text"
                value={formData.position}
                onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                placeholder="Software Engineer"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Salary *</label>
              <input
                type="number"
                min="0"
                step="1"
                value={formData.salary}
                onChange={(e) => setFormData({ ...formData, salary: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                placeholder="50000"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
              <select
                value={formData.role}
                disabled={Boolean(editingEmployee && editingEmployee.role === 'hr' && (editingEmployee.user?._id || editingEmployee.user) !== user?.id)}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-[#3b82f6] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
              >
                <option value="employee">Employee</option>
                <option value="hr">HR</option>
              </select>
              {editingEmployee && editingEmployee.role === 'hr' && (editingEmployee.user?._id || editingEmployee.user) !== user?.id && (
                <p className="text-xs text-slate-500 mt-1">
                  You cannot change another HR account's role.
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="on-leave">On Leave</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Join Date</label>
              <input
                type="date"
                value={formData.joinDate}
                onChange={(e) => setFormData({ ...formData, joinDate: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Address</label>
            <textarea
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              rows="2"
              placeholder="Optional address"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeFormModal}
              className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-sm font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-[#1e3a5f] text-white hover:bg-[#152a45] text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {submitting ? 'Saving...' : editingEmployee ? 'Update Employee' : 'Create Employee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Employee Details Modal */}
      <Modal
        isOpen={Boolean(viewingEmployee)}
        onClose={() => setViewingEmployee(null)}
        title="Employee Details"
        subtitle={viewingEmployee?.employeeId}
        size="md"
      >
        {viewingEmployee && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-lg font-bold text-slate-900">{viewingEmployee.fullName}</h4>
                <p className="text-sm text-slate-500">{viewingEmployee.position} • {viewingEmployee.department}</p>
              </div>
              <div className="flex gap-2">
                <StatusBadge status={viewingEmployee.role} />
                <StatusBadge status={viewingEmployee.status} />
              </div>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-2 border-t border-slate-200">
              <div>
                <dt className="text-xs font-semibold text-slate-500 uppercase">Email</dt>
                <dd className="text-slate-800 mt-0.5 break-all">{viewingEmployee.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500 uppercase">Phone</dt>
                <dd className="text-slate-800 mt-0.5">{viewingEmployee.phone || '-'}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500 uppercase">Salary</dt>
                <dd className="text-slate-800 mt-0.5">₹{Number(viewingEmployee.salary || 0).toLocaleString()}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500 uppercase">Join Date</dt>
                <dd className="text-slate-800 mt-0.5">{formatDate(viewingEmployee.joinDate)}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500 uppercase">Account Status</dt>
                <dd className="mt-1">
                  <StatusBadge status={viewingEmployee.user?.accountStatus || 'active'} />
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold text-slate-500 uppercase">Address</dt>
                <dd className="text-slate-800 mt-0.5">{viewingEmployee.address || '-'}</dd>
              </div>
            </dl>
            <div className="flex justify-end gap-3 pt-2">
              {viewingEmployee.user?.accountStatus === 'pending_setup' && !(viewingEmployee.role === 'hr' && (viewingEmployee.user?._id || viewingEmployee.user) !== user?.id) && (
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingEmployee;
                    setViewingEmployee(null);
                    handleRegenerateSetupLink(target);
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700"
                >
                  Generate Setup Link
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewingEmployee(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold hover:bg-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Employee"
        message={`Are you sure you want to delete ${deleteTarget?.fullName} (${deleteTarget?.employeeId})? This will also remove their attendance history, leave records, and linked employee login account.`}
        confirmText="Delete Employee"
      />

      {/* Setup Link Modal */}
      <SetupLinkModal
        isOpen={Boolean(setupInfo)}
        onClose={() => setSetupInfo(null)}
        setupInfo={setupInfo}
      />
    </div>
  );
};

export default Employees;
