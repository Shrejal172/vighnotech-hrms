import React from 'react';

const STYLE_MAP = {
  // Employee status
  active: 'bg-emerald-100 text-emerald-700',
  inactive: 'bg-red-100 text-red-700',
  'on-leave': 'bg-amber-100 text-amber-700',

  // Roles
  admin: 'bg-[#1e3a5f] text-white',
  hr: 'bg-blue-100 text-blue-800',
  employee: 'bg-slate-100 text-slate-700',

  // Candidate statuses
  Applied: 'bg-slate-100 text-slate-700',
  Shortlisted: 'bg-blue-100 text-blue-700',
  Interview: 'bg-purple-100 text-purple-700',
  Selected: 'bg-emerald-100 text-emerald-700',
  Rejected: 'bg-red-100 text-red-700',
  Converted: 'bg-indigo-100 text-indigo-700',

  // Attendance statuses
  present: 'bg-emerald-100 text-emerald-700',
  late: 'bg-amber-100 text-amber-700',
  'half-day': 'bg-blue-100 text-blue-700',
  absent: 'bg-red-100 text-red-700',

  // Leave statuses
  pending: 'bg-amber-100 text-amber-700',
  approved: 'bg-emerald-100 text-emerald-700',
  rejected: 'bg-red-100 text-red-700',

  // Account setup status
  pending_setup: 'bg-amber-100 text-amber-700'
};

const LABEL_MAP = {
  'on-leave': 'On Leave',
  'half-day': 'Half-Day',
  pending_setup: 'Setup Pending',
  hr: 'HR',
  admin: 'Admin',
  employee: 'Employee'
};

const StatusBadge = ({ status, label }) => {
  const classes = STYLE_MAP[status] || 'bg-slate-100 text-slate-700';
  const text = label || LABEL_MAP[status] || status || '-';

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize whitespace-nowrap ${classes}`}>
      {text}
    </span>
  );
};

export default StatusBadge;
