import React, { useState, useEffect, useCallback } from 'react';
import {
  getEmployees,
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
  const isAdmin = user?.role === 'admin';

  const [employees, setEmployees] = useState([]);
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

      const response = await getEmployees(params);
      setEmployees(response.employees || []);
      if (response.departments) {
        setDepartments(response.departments);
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
    setFormError('');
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

      {/* Search & Filters */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, or ID..."
            className="sm:col-span-2 lg:col-span-2 px-4 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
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
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="on-leave">On Leave</option>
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
                  const canModify = isAdmin || emp.role !== 'admin';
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
                        {canModify && setupPending && (
                          <button
                            type="button"
                            onClick={() => handleRegenerateSetupLink(emp)}
                            className="text-amber-600 hover:text-amber-700 font-medium"
                          >
                            Setup Link
                          </button>
                        )}
                        {canModify && (
                          <button
                            type="button"
                            onClick={() => openEditModal(emp)}
                            className="text-[#3b82f6] hover:text-[#1e3a5f] font-medium"
                          >
                            Edit
                          </button>
                        )}
                        {canModify && !isSelf && (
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
        title={editingEmployee ? 'Edit Employee' : 'Add Employee'}
        subtitle={
          editingEmployee
            ? `Updating ${editingEmployee.employeeId}`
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
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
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
                step="0.01"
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
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              >
                <option value="employee">Employee</option>
                <option value="hr">HR</option>
                {isAdmin && <option value="admin">Admin</option>}
              </select>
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
              {viewingEmployee.user?.accountStatus === 'pending_setup' && (isAdmin || viewingEmployee.role !== 'admin') && (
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
        message={`Are you sure you want to delete ${deleteTarget?.fullName} (${deleteTarget?.employeeId})? This will also remove their attendance history, leave records, and linked non-admin login account.`}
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
