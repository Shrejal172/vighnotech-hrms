import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getDashboardStats } from '../services/authService';
import { formatDate } from '../utils/dateUtils';
import StatusBadge from '../components/StatusBadge';

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentActivities, setRecentActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const isAdminOrHR = user?.role === 'admin' || user?.role === 'hr';

  const fetchDashboardStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await getDashboardStats();
      setStats(response.stats || {});
      setRecentActivities(response.recentActivities || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard statistics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardStats();
  }, [fetchDashboardStats]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#1e3a5f]"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#1e3a5f]">
            {isAdminOrHR ? 'Admin / HR Dashboard' : 'My Dashboard'}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {isAdminOrHR
              ? 'Live workforce metrics from Vighnotech HRMS'
              : stats?.hasEmployeeRecord === false
                ? 'Your user account is active. Contact HR/Admin to link an employee profile.'
                : `${stats?.employeeId || ''}${stats?.department ? ` • ${stats.department}` : ''}${stats?.position ? ` • ${stats.position}` : ''}`}
          </p>
        </div>
        <button
          type="button"
          onClick={fetchDashboardStats}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchDashboardStats}
            className="text-red-800 font-semibold underline shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Stats Cards */}
      {isAdminOrHR ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 sm:gap-5">
          <Link to="/employees" className="bg-white rounded-2xl shadow-sm p-5 border border-slate-200 hover:shadow-md transition-shadow">
            <div className="flex items-center">
              <div className="p-3 bg-blue-50 rounded-xl shrink-0">
                <svg className="w-6 h-6 text-[#3b82f6]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div className="ml-4 min-w-0">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Employees</p>
                <p className="text-2xl font-bold text-[#1e3a5f] mt-0.5">{stats?.totalEmployees ?? 0}</p>
              </div>
            </div>
          </Link>

          <Link to="/employees" className="bg-white rounded-2xl shadow-sm p-5 border border-slate-200 hover:shadow-md transition-shadow">
            <div className="flex items-center">
              <div className="p-3 bg-emerald-50 rounded-xl shrink-0">
                <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-4 min-w-0">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Active Employees</p>
                <p className="text-2xl font-bold text-[#1e3a5f] mt-0.5">{stats?.activeEmployees ?? 0}</p>
              </div>
            </div>
          </Link>

          <Link to="/candidates" className="bg-white rounded-2xl shadow-sm p-5 border border-slate-200 hover:shadow-md transition-shadow">
            <div className="flex items-center">
              <div className="p-3 bg-indigo-50 rounded-xl shrink-0">
                <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                </svg>
              </div>
              <div className="ml-4 min-w-0">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Candidates</p>
                <p className="text-2xl font-bold text-[#1e3a5f] mt-0.5">{stats?.totalCandidates ?? 0}</p>
                {stats?.selectedCandidates > 0 && (
                  <p className="text-[11px] text-indigo-600 font-medium">{stats.selectedCandidates} selected</p>
                )}
              </div>
            </div>
          </Link>

          <Link to="/leave" className="bg-white rounded-2xl shadow-sm p-5 border border-slate-200 hover:shadow-md transition-shadow">
            <div className="flex items-center">
              <div className="p-3 bg-amber-50 rounded-xl shrink-0">
                <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-4 min-w-0">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Pending Leaves</p>
                <p className="text-2xl font-bold text-[#1e3a5f] mt-0.5">{stats?.pendingLeaves ?? 0}</p>
              </div>
            </div>
          </Link>

          <Link to="/attendance" className="bg-white rounded-2xl shadow-sm p-5 border border-slate-200 hover:shadow-md transition-shadow">
            <div className="flex items-center">
              <div className="p-3 bg-purple-50 rounded-xl shrink-0">
                <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <div className="ml-4 min-w-0">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Present Today</p>
                <p className="text-2xl font-bold text-[#1e3a5f] mt-0.5">
                  {stats?.attendanceOverview?.present ?? 0}
                  <span className="text-sm font-medium text-slate-400">
                    /{stats?.attendanceOverview?.total ?? 0}
                  </span>
                </p>
                {stats?.attendanceOverview?.late > 0 && (
                  <p className="text-[11px] text-amber-600 font-medium">
                    {stats.attendanceOverview.late} late
                  </p>
                )}
              </div>
            </div>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <Link to="/attendance" className="bg-white rounded-2xl shadow-sm p-5 border border-slate-200 hover:shadow-md transition-shadow">
            <div className="flex items-center">
              <div className="p-3 bg-blue-50 rounded-xl shrink-0">
                <svg className="w-6 h-6 text-[#3b82f6]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-4 min-w-0">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Today's Attendance</p>
                <div className="mt-1">
                  {stats?.myTodayAttendance ? (
                    <StatusBadge status={stats.myTodayAttendance.status} />
                  ) : (
                    <span className="text-sm font-semibold text-slate-500">Not Checked In</span>
                  )}
                </div>
                {stats?.myTodayAttendance?.checkIn && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    In: {stats.myTodayAttendance.checkIn}
                    {stats.myTodayAttendance.checkOut ? ` • Out: ${stats.myTodayAttendance.checkOut}` : ''}
                  </p>
                )}
              </div>
            </div>
          </Link>

          <Link to="/attendance" className="bg-white rounded-2xl shadow-sm p-5 border border-slate-200 hover:shadow-md transition-shadow">
            <div className="flex items-center">
              <div className="p-3 bg-emerald-50 rounded-xl shrink-0">
                <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-4 min-w-0">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Days This Month</p>
                <p className="text-2xl font-bold text-[#1e3a5f] mt-0.5">{stats?.myAttendanceThisMonth ?? 0}</p>
                <p className="text-[11px] text-slate-500">{stats?.myHoursThisMonth ?? 0} hrs logged</p>
              </div>
            </div>
          </Link>

          <Link to="/leave" className="bg-white rounded-2xl shadow-sm p-5 border border-slate-200 hover:shadow-md transition-shadow">
            <div className="flex items-center">
              <div className="p-3 bg-amber-50 rounded-xl shrink-0">
                <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <div className="ml-4 min-w-0">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Pending Leaves</p>
                <p className="text-2xl font-bold text-[#1e3a5f] mt-0.5">{stats?.myPendingLeaves ?? 0}</p>
                <p className="text-[11px] text-slate-500">{stats?.myApprovedLeaves ?? 0} approved</p>
              </div>
            </div>
          </Link>

          <div className="bg-white rounded-2xl shadow-sm p-5 border border-slate-200">
            <div className="flex items-center">
              <div className="p-3 bg-indigo-50 rounded-xl shrink-0">
                <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <div className="ml-4 min-w-0">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Employment Status</p>
                <div className="mt-1">
                  <StatusBadge status={stats?.myStatus || 'pending'} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Recent Activities */}
      <div className="bg-white rounded-2xl shadow-sm p-5 sm:p-6 border border-slate-200">
        <h3 className="text-lg font-bold text-[#1e3a5f] mb-4">
          {isAdminOrHR ? 'Recent Activities' : 'My Recent Activities'}
        </h3>
        {recentActivities.length === 0 ? (
          <div className="text-center py-10">
            <svg className="w-12 h-12 text-slate-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <p className="text-slate-500 text-sm">No recent activities yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {recentActivities.map((activity, idx) => (
              <div
                key={activity.id || idx}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 bg-slate-50 rounded-xl border border-slate-100 hover:bg-slate-100/80 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 truncate">{activity.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activity.subtitle}
                    {activity.timestamp ? ` • ${formatDate(activity.timestamp)}` : ''}
                  </p>
                </div>
                <div className="shrink-0">
                  <StatusBadge status={activity.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
