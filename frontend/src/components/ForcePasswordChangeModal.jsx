import React, { useState } from 'react';
import { KeyRound, ShieldCheck, AlertTriangle } from 'lucide-react';
import { changeOwnPassword } from '../api';
import { useUi } from '../context/UiContext';

export default function ForcePasswordChangeModal({ currentUser, onPasswordChanged, onLogout }) {
  const { notify } = useUi();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('Please choose a different password from your temporary password.');
      return;
    }

    setSubmitting(true);
    try {
      const updatedUser = await changeOwnPassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      notify({ type: 'success', message: 'Password updated successfully.' });
      if (onPasswordChanged) onPasswordChanged(updatedUser);
    } catch (err) {
      setError(err?.message || 'Unable to update password. Please check your current password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="force-pw-title"
      className="min-h-[70vh] flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-xl border border-slate-300 shadow-lg max-w-md w-full p-6 space-y-4">
        <div className="flex items-start gap-3 pb-3 border-b border-slate-200">
          <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-800 flex-shrink-0">
            <KeyRound size={20} aria-hidden="true" />
          </div>
          <div>
            <h2 id="force-pw-title" className="text-base font-bold text-slate-900">
              Password Change Required
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Signed in as <strong>{currentUser?.username}</strong>. For account security, set a new password before continuing.
            </p>
          </div>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold flex items-start gap-2">
            <AlertTriangle size={15} className="text-rose-700 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label htmlFor="force-cur-pw" className="block font-bold text-slate-700 mb-1">
              Temporary / Current Password
            </label>
            <input
              id="force-cur-pw"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-civic-700"
            />
          </div>
          <div>
            <label htmlFor="force-new-pw" className="block font-bold text-slate-700 mb-1">
              New Password (minimum 6 characters)
            </label>
            <input
              id="force-new-pw"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-civic-700"
            />
          </div>
          <div>
            <label htmlFor="force-confirm-pw" className="block font-bold text-slate-700 mb-1">
              Confirm New Password
            </label>
            <input
              id="force-confirm-pw"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-civic-700"
            />
          </div>
          <div className="flex items-center justify-between gap-2 pt-2">
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
              >
                Sign Out
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-accent-700 hover:bg-accent-800 disabled:bg-slate-300 text-white rounded-lg font-bold cursor-pointer"
            >
              <ShieldCheck size={16} aria-hidden="true" />
              <span>{submitting ? 'Updating...' : 'Update Password & Continue'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
