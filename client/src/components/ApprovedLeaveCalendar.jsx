import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { getCalendarLeaves } from '../services/leaveService';
import { useToast } from '../context/ToastContext';
import { formatDate, toDateInputValue } from '../utils/dateUtils';
import StatusBadge from './StatusBadge';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const TYPE_PILL_STYLES = {
  sick: 'bg-red-100 text-red-700 border-red-200',
  casual: 'bg-blue-100 text-blue-700 border-blue-200',
  annual: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  unpaid: 'bg-amber-100 text-amber-800 border-amber-200'
};

function toLocalDateKey(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getLocalDayStart(dateInput) {
  const d = dateInput instanceof Date ? new Date(dateInput.getTime()) : new Date(dateInput);
  d.setHours(0, 0, 0, 0);
  return d;
}

const ApprovedLeaveCalendar = ({ departments = [] }) => {
  const toast = useToast();
  const today = useMemo(() => getLocalDayStart(new Date()), []);
  const todayKey = useMemo(() => toLocalDateKey(today), [today]);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth() + 1); // 1-12
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const params = { month: viewMonth, year: viewYear };
      if (departmentFilter) params.department = departmentFilter;
      if (typeFilter) params.type = typeFilter;
      const res = await getCalendarLeaves(params);
      setLeaves(res.leaves || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load leave calendar');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMonth, viewYear, departmentFilter, typeFilter]);

  useEffect(() => {
    fetchCalendar();
  }, [fetchCalendar]);

  // Expand multi-day leaves across EVERY date they cover inside the displayed month
  const leavesByDate = useMemo(() => {
    const map = {};
    const monthStart = new Date(viewYear, viewMonth - 1, 1, 0, 0, 0, 0);
    const monthEnd = new Date(viewYear, viewMonth, 0, 0, 0, 0, 0);

    leaves.forEach((leave) => {
      const start = getLocalDayStart(leave.startDate);
      const end = getLocalDayStart(leave.endDate);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return;

      const cursor = start < monthStart ? new Date(monthStart.getTime()) : new Date(start.getTime());
      const limit = end > monthEnd ? monthEnd : end;

      while (cursor <= limit) {
        const key = toLocalDateKey(cursor);
        if (!map[key]) map[key] = [];
        map[key].push(leave);
        cursor.setDate(cursor.getDate() + 1);
      }
    });

    return map;
  }, [leaves, viewMonth, viewYear]);

  // Build calendar cells (leading empty slots + days of month)
  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth - 1, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ empty: true, key: `empty-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateObj = new Date(viewYear, viewMonth - 1, day, 0, 0, 0, 0);
      const dateKey = toDateInputValue(dateObj);
      cells.push({
        empty: false,
        day,
        dateObj,
        dateKey,
        items: leavesByDate[dateKey] || []
      });
    }
    return cells;
  }, [viewYear, viewMonth, leavesByDate]);

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth() + 1);
    setSelectedDateKey(todayKey);
  };

  const selectedLeaves = leavesByDate[selectedDateKey] || [];
  const selectedDateLabel = selectedDateKey
    ? formatDate(`${selectedDateKey}T00:00:00`)
    : 'Select a date';

  return (
    <div className="space-y-6">
      {/* Calendar Header & Filters */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 transition-colors"
            aria-label="Previous month"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h3 className="text-lg sm:text-xl font-bold text-[#1e3a5f] min-w-[170px] text-center">
            {MONTH_NAMES[viewMonth - 1]} {viewYear}
          </h3>
          <button
            type="button"
            onClick={handleNextMonth}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 transition-colors"
            aria-label="Next month"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <button
            type="button"
            onClick={handleToday}
            className="ml-1 px-3.5 py-2 rounded-xl bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#152a45] transition-colors"
          >
            Today
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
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
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-[#3b82f6] focus:outline-none"
          >
            <option value="">All Leave Types</option>
            <option value="sick">Sick</option>
            <option value="casual">Casual</option>
            <option value="annual">Annual</option>
            <option value="unpaid">Unpaid</option>
          </select>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600 px-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-red-200 border border-red-300"></span> Sick Leave
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-blue-200 border border-blue-300"></span> Casual Leave
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-200 border border-emerald-300"></span> Annual Leave
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-amber-200 border border-amber-300"></span> Unpaid Leave
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Calendar Grid */}
        <div className="xl:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <div className="min-w-[600px]">
              <div className="grid grid-cols-7 bg-[#1e3a5f] text-white">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="py-2.5 text-center text-xs font-semibold uppercase tracking-wide">
                    {day}
                  </div>
                ))}
              </div>

              {loading ? (
                <div className="flex items-center justify-center h-80">
                  <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#1e3a5f]"></div>
                </div>
              ) : (
                <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 border-b border-slate-200">
                  {calendarCells.map((cell) => {
                    if (cell.empty) {
                      return <div key={cell.key} className="min-h-[96px] bg-slate-50/70" />;
                    }
                    const isToday = cell.dateKey === todayKey;
                    const isSelected = cell.dateKey === selectedDateKey;
                    const overflow = cell.items.length > 2 ? cell.items.length - 2 : 0;

                    return (
                      <button
                        type="button"
                        key={cell.dateKey}
                        onClick={() => setSelectedDateKey(cell.dateKey)}
                        className={`min-h-[96px] p-1.5 text-left align-top flex flex-col transition-colors focus:outline-none ${
                          isSelected
                            ? 'bg-blue-50/80 ring-2 ring-inset ring-[#3b82f6]'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span
                            className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-semibold ${
                              isToday
                                ? 'bg-[#1e3a5f] text-white'
                                : 'text-slate-700'
                            }`}
                          >
                            {cell.day}
                          </span>
                          {cell.items.length > 0 && (
                            <span className="text-[10px] font-semibold text-slate-500">
                              {cell.items.length}
                            </span>
                          )}
                        </div>
                        <div className="space-y-1 w-full">
                          {cell.items.slice(0, 2).map((leave) => {
                            const pillClass = TYPE_PILL_STYLES[leave.type] || 'bg-slate-100 text-slate-700 border-slate-200';
                            return (
                              <div
                                key={`${cell.dateKey}-${leave._id}`}
                                className={`px-1.5 py-0.5 rounded border text-[11px] font-medium truncate ${pillClass}`}
                                title={`${leave.employee?.fullName || 'Employee'} (${leave.type})`}
                              >
                                {leave.employee?.fullName || 'Employee'}
                              </div>
                            );
                          })}
                          {overflow > 0 && (
                            <div className="text-[10px] font-semibold text-[#1e3a5f] pl-1">
                              +{overflow} more
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Selected Date Details Panel */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 h-fit">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
            <div>
              <h4 className="text-base font-bold text-[#1e3a5f]">Approved Leaves</h4>
              <p className="text-xs text-slate-500 mt-0.5">{selectedDateLabel}</p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
              {selectedLeaves.length}
            </span>
          </div>

          {selectedLeaves.length === 0 ? (
            <div className="text-center py-8">
              <svg className="w-10 h-10 text-slate-300 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p className="text-sm text-slate-500">No approved leaves on this date</p>
            </div>
          ) : (
            <div className="space-y-3">
              {selectedLeaves.map((leave) => (
                <div
                  key={leave._id}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {leave.employee?.fullName || 'Unknown Employee'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {leave.employee?.employeeId || '-'}
                        {leave.employee?.department ? ` • ${leave.employee.department}` : ''}
                      </p>
                    </div>
                    <StatusBadge
                      status={leave.type === 'sick' ? 'absent' : leave.type === 'casual' ? 'half-day' : leave.type === 'annual' ? 'approved' : 'pending'}
                      label={`${leave.type} leave`}
                    />
                  </div>
                  <p className="text-xs text-slate-600">
                    {formatDate(leave.startDate)} – {formatDate(leave.endDate)}
                  </p>
                  {leave.reason && (
                    <p className="text-xs text-slate-500 line-clamp-2">{leave.reason}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ApprovedLeaveCalendar;
