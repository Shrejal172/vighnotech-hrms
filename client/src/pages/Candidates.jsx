import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  getCandidates,
  createCandidate,
  updateCandidate,
  deleteCandidate,
  downloadResume,
  convertToEmployee
} from '../services/candidateService';
import { useToast } from '../context/ToastContext';
import { formatDate, toDateInputValue, extractErrorMessage } from '../utils/dateUtils';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import SetupLinkModal from '../components/SetupLinkModal';
import StatusBadge from '../components/StatusBadge';
import FilterBar, { FILTER_INPUT_CLASS, FILTER_SELECT_CLASS } from '../components/FilterBar';

const INITIAL_FORM = {
  fullName: '',
  email: '',
  phone: '',
  appliedPosition: '',
  experience: '',
  status: 'Applied',
  notes: '',
  resume: null
};

const INITIAL_CONVERT_FORM = {
  department: 'General',
  position: '',
  salary: '',
  role: 'employee',
  joinDate: toDateInputValue(new Date()),
  phone: '',
  address: ''
};

const MAX_PDF_BYTES = 5 * 1024 * 1024;

const Candidates = () => {
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [candidates, setCandidates] = useState([]);
  const [positions, setPositions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Add / Edit modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingCandidate, setEditingCandidate] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');

  // View / Delete / Convert / Setup modals
  const [viewingCandidate, setViewingCandidate] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [convertTarget, setConvertTarget] = useState(null);
  const [convertForm, setConvertForm] = useState(INITIAL_CONVERT_FORM);
  const [convertError, setConvertError] = useState('');
  const [converting, setConverting] = useState(false);

  const [setupInfo, setSetupInfo] = useState(null);

  const fetchCandidates = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (positionFilter) params.position = positionFilter;
      if (statusFilter) params.status = statusFilter;

      const response = await getCandidates(params);
      setCandidates(response.candidates || []);
      if (response.positions) {
        setPositions(response.positions);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to fetch candidates');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, positionFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(fetchCandidates, 250);
    return () => clearTimeout(timer);
  }, [fetchCandidates]);

  const resetForm = () => {
    setFormData(INITIAL_FORM);
    setEditingCandidate(null);
    setFormError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openAddModal = () => {
    resetForm();
    setShowFormModal(true);
  };

  const openEditModal = (candidate) => {
    setEditingCandidate(candidate);
    setFormError('');
    setFormData({
      fullName: candidate.fullName || '',
      email: candidate.email || '',
      phone: candidate.phone || '',
      appliedPosition: candidate.appliedPosition || '',
      experience: candidate.experience || '',
      status: candidate.status || 'Applied',
      notes: candidate.notes || '',
      resume: null
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
    setShowFormModal(true);
  };

  const closeFormModal = () => {
    setShowFormModal(false);
    resetForm();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setFormData((prev) => ({ ...prev, resume: null }));
      return;
    }
    if (file.type !== 'application/pdf' || !file.name.toLowerCase().endsWith('.pdf')) {
      setFormError('Only PDF files (.pdf) are allowed for resumes.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setFormError('Resume file size must be 5MB or less.');
      e.target.value = '';
      return;
    }
    setFormError('');
    setFormData((prev) => ({ ...prev, resume: file }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.fullName.trim() || !formData.email.trim() || !formData.appliedPosition.trim()) {
      setFormError('Full name, email, and applied position are required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...formData,
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        appliedPosition: formData.appliedPosition.trim()
      };

      if (editingCandidate) {
        await updateCandidate(editingCandidate._id, payload);
        toast.success('Candidate updated successfully');
      } else {
        await createCandidate(payload);
        toast.success('Candidate added successfully');
      }
      closeFormModal();
      fetchCandidates();
    } catch (error) {
      setFormError(error.response?.data?.message || 'Operation failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadResume = async (candidate) => {
    try {
      await downloadResume(
        candidate._id,
        candidate.resume?.originalName || `${candidate.fullName}_resume.pdf`
      );
      toast.success('Resume download started');
    } catch (error) {
      const msg = await extractErrorMessage(error, 'Failed to download resume');
      toast.error(msg);
    }
  };

  const openConvertModal = (candidate) => {
    setConvertTarget(candidate);
    setConvertError('');
    setConvertForm({
      department: 'General',
      position: candidate.appliedPosition || '',
      salary: '',
      role: 'employee',
      joinDate: toDateInputValue(new Date()),
      phone: candidate.phone || '',
      address: ''
    });
  };

  const closeConvertModal = () => {
    setConvertTarget(null);
    setConvertError('');
    setConvertForm({ ...INITIAL_CONVERT_FORM, joinDate: toDateInputValue(new Date()) });
  };

  const handleConvertSubmit = async (e) => {
    e.preventDefault();
    if (!convertTarget) return;
    setConvertError('');

    if (!convertForm.department.trim() || !convertForm.position.trim()) {
      setConvertError('Department and designation are required.');
      return;
    }
    if (convertForm.salary === '' || Number(convertForm.salary) < 0) {
      setConvertError('Please enter a valid non-negative salary.');
      return;
    }

    setConverting(true);
    try {
      const res = await convertToEmployee(convertTarget._id, {
        ...convertForm,
        department: convertForm.department.trim(),
        position: convertForm.position.trim(),
        salary: Number(convertForm.salary)
      });
      toast.success(`${convertTarget.fullName} converted to Employee (${res.employee?.employeeId})`);
      closeConvertModal();
      fetchCandidates();
      if (res.setupUrl) {
        setSetupInfo({
          setupUrl: res.setupUrl,
          setupTokenExpires: res.setupTokenExpires,
          employeeName: res.employee?.fullName,
          email: res.employee?.email
        });
      }
    } catch (error) {
      setConvertError(error.response?.data?.message || 'Failed to convert candidate');
    } finally {
      setConverting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCandidate(deleteTarget._id);
      toast.success('Candidate deleted successfully');
      setDeleteTarget(null);
      fetchCandidates();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete candidate');
    } finally {
      setDeleting(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setPositionFilter('');
    setStatusFilter('');
  };

  const hasFilters = Boolean(search || positionFilter || statusFilter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#1e3a5f]">Candidate Management</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Track applicants, manage PDF resumes, and convert selected candidates to employees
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
          Add Candidate
        </button>
      </div>

      {/* Search & Filters */}
      <FilterBar
        gridClassName="grid-cols-2 md:grid-cols-4"
        hasFilters={hasFilters}
        onClear={clearFilters}
      >
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, or phone..."
          className={`${FILTER_INPUT_CLASS} col-span-2`}
        />
        <select
          value={positionFilter}
          onChange={(e) => setPositionFilter(e.target.value)}
          className={FILTER_SELECT_CLASS}
        >
          <option value="">All Positions</option>
          {positions.map((pos) => (
            <option key={pos} value={pos}>{pos}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={FILTER_SELECT_CLASS}
        >
          <option value="">All Statuses</option>
          <option value="Applied">Applied</option>
          <option value="Shortlisted">Shortlisted</option>
          <option value="Interview">Interview</option>
          <option value="Selected">Selected</option>
          <option value="Rejected">Rejected</option>
          <option value="Converted">Converted</option>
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
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Candidate</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Contact</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Position</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Experience</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Resume</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">Status</th>
                  <th className="px-5 py-3 text-right text-xs font-semibold text-slate-600 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {candidates.map((candidate) => {
                  const hasResume = Boolean(candidate.resume?.filename || candidate.resume?.filepath);
                  const resumeAvailable = candidate.resumeAvailable !== false && hasResume;
                  const canConvert = candidate.status === 'Selected' && !candidate.convertedEmployee;

                  return (
                    <tr key={candidate._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3.5 text-sm">
                        <div className="font-semibold text-slate-900">{candidate.fullName}</div>
                        <div className="text-xs text-slate-500">Applied {formatDate(candidate.applicationDate)}</div>
                      </td>
                      <td className="px-5 py-3.5 text-sm text-slate-600">
                        <div>{candidate.email}</div>
                        <div className="text-xs text-slate-500">{candidate.phone || '-'}</div>
                      </td>
                      <td className="px-5 py-3.5 text-sm text-slate-700">{candidate.appliedPosition}</td>
                      <td className="px-5 py-3.5 text-sm text-slate-600">{candidate.experience || '-'}</td>
                      <td className="px-5 py-3.5 text-sm">
                        {resumeAvailable ? (
                          <button
                            type="button"
                            onClick={() => handleDownloadResume(candidate)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3b82f6] hover:text-[#1e3a5f]"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                            Download PDF
                          </button>
                        ) : hasResume ? (
                          <span
                            className="inline-flex items-center gap-1 text-xs font-medium text-amber-700"
                            title="File metadata exists, but PDF is missing on server. Edit candidate to re-upload."
                          >
                            File missing (re-upload)
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Not uploaded</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={candidate.status} />
                        {candidate.convertedEmployee?.employeeId && (
                          <div className="text-[11px] text-indigo-600 font-medium mt-1">
                            {candidate.convertedEmployee.employeeId}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-sm text-right whitespace-nowrap space-x-3">
                        <button
                          type="button"
                          onClick={() => setViewingCandidate(candidate)}
                          className="text-slate-600 hover:text-[#1e3a5f] font-medium"
                        >
                          View
                        </button>
                        {canConvert && (
                          <button
                            type="button"
                            onClick={() => openConvertModal(candidate)}
                            className="text-emerald-600 hover:text-emerald-700 font-semibold"
                          >
                            Convert
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(candidate)}
                          className="text-[#3b82f6] hover:text-[#1e3a5f] font-medium"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(candidate)}
                          className="text-red-600 hover:text-red-700 font-medium"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {candidates.length === 0 && (
              <div className="text-center py-12 text-slate-500 text-sm">
                {hasFilters ? 'No candidates match your current filters.' : 'No candidates found. Click "Add Candidate" to get started.'}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Candidate Modal */}
      <Modal
        isOpen={showFormModal}
        onClose={closeFormModal}
        title={editingCandidate ? 'Edit Candidate' : 'Add Candidate'}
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
                placeholder="Alex Kumar"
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
                placeholder="alex@example.com"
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
              <label className="block text-sm font-medium text-slate-700 mb-1">Applied Position *</label>
              <input
                type="text"
                value={formData.appliedPosition}
                onChange={(e) => setFormData({ ...formData, appliedPosition: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                placeholder="Frontend Developer"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Experience</label>
              <input
                type="text"
                value={formData.experience}
                onChange={(e) => setFormData({ ...formData, experience: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                placeholder="2 years"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
              <select
                value={formData.status}
                disabled={editingCandidate?.status === 'Converted'}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-[#3b82f6] focus:outline-none disabled:bg-slate-100"
              >
                <option value="Applied">Applied</option>
                <option value="Shortlisted">Shortlisted</option>
                <option value="Interview">Interview</option>
                <option value="Selected">Selected</option>
                <option value="Rejected">Rejected</option>
                {editingCandidate?.status === 'Converted' && (
                  <option value="Converted">Converted</option>
                )}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Resume (PDF only, max 5MB)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#1e3a5f] file:text-white hover:file:bg-[#152a45]"
            />
            {editingCandidate?.resume?.originalName && !formData.resume && (
              <p className="text-xs text-slate-500 mt-1">
                Current file: <span className="font-medium text-slate-700">{editingCandidate.resume.originalName}</span> (upload a new PDF to replace)
              </p>
            )}
            {formData.resume && (
              <p className="text-xs text-emerald-600 mt-1">Selected: {formData.resume.name}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              rows="2"
              placeholder="Interview feedback or additional notes"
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
              {submitting ? 'Saving...' : editingCandidate ? 'Update Candidate' : 'Add Candidate'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Candidate Modal */}
      <Modal
        isOpen={Boolean(viewingCandidate)}
        onClose={() => setViewingCandidate(null)}
        title="Candidate Details"
        size="md"
      >
        {viewingCandidate && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-lg font-bold text-slate-900">{viewingCandidate.fullName}</h4>
                <p className="text-sm text-slate-500">{viewingCandidate.appliedPosition}</p>
              </div>
              <StatusBadge status={viewingCandidate.status} />
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-2 border-t border-slate-200">
              <div>
                <dt className="text-xs font-semibold text-slate-500 uppercase">Email</dt>
                <dd className="text-slate-800 mt-0.5 break-all">{viewingCandidate.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500 uppercase">Phone</dt>
                <dd className="text-slate-800 mt-0.5">{viewingCandidate.phone || '-'}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500 uppercase">Experience</dt>
                <dd className="text-slate-800 mt-0.5">{viewingCandidate.experience || '-'}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500 uppercase">Application Date</dt>
                <dd className="text-slate-800 mt-0.5">{formatDate(viewingCandidate.applicationDate)}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold text-slate-500 uppercase">Resume</dt>
                <dd className="mt-1">
                  {viewingCandidate.resumeAvailable ? (
                    <button
                      type="button"
                      onClick={() => handleDownloadResume(viewingCandidate)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3b82f6] hover:text-[#1e3a5f]"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      {viewingCandidate.resume.originalName || 'Download Resume PDF'}
                    </button>
                  ) : (viewingCandidate.resume?.filename || viewingCandidate.resume?.filepath) ? (
                    <span className="text-sm text-amber-700 font-medium">
                      Resume file ({viewingCandidate.resume.originalName || 'PDF'}) is missing on the server. Edit candidate to re-upload.
                    </span>
                  ) : (
                    <span className="text-slate-400">No resume uploaded</span>
                  )}
                </dd>
              </div>
              {viewingCandidate.convertedEmployee && (
                <div className="sm:col-span-2 p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                  <p className="text-xs font-semibold text-indigo-700 uppercase">Converted Employee</p>
                  <p className="text-sm font-semibold text-indigo-900 mt-0.5">
                    {viewingCandidate.convertedEmployee.employeeId} — {viewingCandidate.convertedEmployee.fullName}
                  </p>
                  <p className="text-xs text-indigo-700">
                    {viewingCandidate.convertedEmployee.department} • {viewingCandidate.convertedEmployee.position}
                  </p>
                </div>
              )}
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold text-slate-500 uppercase">Notes</dt>
                <dd className="text-slate-800 mt-0.5 whitespace-pre-wrap">{viewingCandidate.notes || '-'}</dd>
              </div>
            </dl>

            <div className="flex justify-end gap-3 pt-2">
              {viewingCandidate.status === 'Selected' && !viewingCandidate.convertedEmployee && (
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingCandidate;
                    setViewingCandidate(null);
                    openConvertModal(target);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
                >
                  Convert to Employee
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewingCandidate(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold hover:bg-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Convert to Employee Modal */}
      <Modal
        isOpen={Boolean(convertTarget)}
        onClose={closeConvertModal}
        title="Convert Candidate to Employee"
        subtitle={convertTarget ? `${convertTarget.fullName} (${convertTarget.email})` : ''}
        size="md"
      >
        <form onSubmit={handleConvertSubmit} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900">
            This will create an active employee record and mark the candidate as <strong>Converted</strong>. If the candidate has never registered, a secure one-time setup link will be generated automatically.
          </div>

          {convertError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {convertError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Department *</label>
              <input
                type="text"
                value={convertForm.department}
                onChange={(e) => setConvertForm({ ...convertForm, department: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Designation *</label>
              <input
                type="text"
                value={convertForm.position}
                onChange={(e) => setConvertForm({ ...convertForm, position: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Salary *</label>
              <input
                type="number"
                min="0"
                step="1"
                value={convertForm.salary}
                onChange={(e) => setConvertForm({ ...convertForm, salary: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
                placeholder="45000"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
              <select
                value={convertForm.role}
                onChange={(e) => setConvertForm({ ...convertForm, role: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              >
                <option value="employee">Employee</option>
                <option value="hr">HR</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Join Date</label>
              <input
                type="date"
                value={convertForm.joinDate}
                onChange={(e) => setConvertForm({ ...convertForm, joinDate: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={convertForm.phone}
                onChange={(e) => setConvertForm({ ...convertForm, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Address</label>
            <textarea
              value={convertForm.address}
              onChange={(e) => setConvertForm({ ...convertForm, address: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
              rows="2"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeConvertModal}
              className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={converting}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-sm font-semibold disabled:opacity-50"
            >
              {converting ? 'Converting...' : 'Convert to Employee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Candidate"
        message={`Are you sure you want to delete candidate ${deleteTarget?.fullName}? Their uploaded resume PDF will also be removed.`}
        confirmText="Delete Candidate"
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

export default Candidates;
