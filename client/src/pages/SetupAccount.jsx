import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { verifySetupToken, setupAccount } from '../services/authService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const SetupAccount = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();
  const { login } = useAuth();
  const toast = useToast();

  const [verifying, setVerifying] = useState(Boolean(token));
  const [accountInfo, setAccountInfo] = useState(null);
  const [verifyError, setVerifyError] = useState(token ? '' : 'Setup token is missing from the link.');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return;

    verifySetupToken(token)
      .then((res) => {
        setAccountInfo(res.user);
      })
      .catch((err) => {
        setVerifyError(err.response?.data?.message || 'Setup link is invalid or has expired.');
      })
      .finally(() => {
        setVerifying(false);
      });
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await setupAccount({ token, password, confirmPassword });
      login(res.token, res.user);
      toast.success('Account activated! Welcome to Vighnotech HRMS.');
      navigate('/dashboard');
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to activate account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[#1e3a5f] rounded-2xl mb-4 shadow-lg">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-[#1e3a5f] mb-2">Activate Account</h1>
          <p className="text-slate-600">Set your password to access Vighnotech HRMS</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-6 sm:p-8 border border-slate-200">
          {verifying ? (
            <div className="flex flex-col items-center py-8 gap-3">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#1e3a5f]"></div>
              <p className="text-sm text-slate-500">Verifying setup link...</p>
            </div>
          ) : verifyError ? (
            <div className="space-y-4 text-center">
              <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                {verifyError}
              </div>
              <Link
                to="/login"
                className="inline-block px-5 py-2.5 rounded-xl bg-[#1e3a5f] text-white text-sm font-semibold hover:bg-[#152a45] transition-colors"
              >
                Back to Sign In
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                <p className="text-sm font-semibold text-slate-800">{accountInfo?.fullName}</p>
                <p className="text-xs text-slate-500">{accountInfo?.email}</p>
              </div>

              {formError && (
                <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    New Password
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:border-[#3b82f6] focus:outline-none"
                    placeholder="At least 6 characters"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#3b82f6] focus:border-[#3b82f6] focus:outline-none"
                    placeholder="Re-enter your password"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-[#1e3a5f] text-white py-3 rounded-xl font-semibold hover:bg-[#152a45] transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Activating Account...' : 'Set Password & Sign In'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default SetupAccount;
