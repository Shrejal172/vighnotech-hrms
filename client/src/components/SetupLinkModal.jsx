import React, { useState } from 'react';
import Modal from './Modal';
import { formatDateTime } from '../utils/dateUtils';
import { useToast } from '../context/ToastContext';

const SetupLinkModal = ({ isOpen, onClose, setupInfo }) => {
  const [copied, setCopied] = useState(false);
  const toast = useToast();

  if (!setupInfo?.setupUrl) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(setupInfo.setupUrl);
      setCopied(true);
      toast.success('Setup link copied to clipboard');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Failed to copy link. Please select and copy it manually.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Employee Account Setup Link"
      subtitle={`For ${setupInfo.employeeName || setupInfo.email || 'the employee'}`}
      size="lg"
    >
      <div className="space-y-4">
        <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-900">
          <p className="font-semibold mb-1">Secure One-Time Setup Required</p>
          <p className="text-blue-800">
            No hardcoded password was assigned. Share this one-time link securely with the employee so they can set their own password and activate their login account.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1.5">
            Setup URL
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={setupInfo.setupUrl}
              onFocus={(e) => e.target.select()}
              className="flex-1 px-3 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl font-mono text-slate-800"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-4 py-2.5 rounded-xl bg-[#1e3a5f] text-white text-sm font-semibold hover:bg-[#152a45] transition-colors shrink-0"
            >
              {copied ? 'Copied!' : 'Copy Link'}
            </button>
          </div>
          {setupInfo.setupTokenExpires && (
            <p className="text-xs text-slate-500 mt-2">
              Link expires on <span className="font-medium text-slate-700">{formatDateTime(setupInfo.setupTokenExpires)}</span>. You can generate a new link anytime from the employee list.
            </p>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-sm font-semibold transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default SetupLinkModal;
