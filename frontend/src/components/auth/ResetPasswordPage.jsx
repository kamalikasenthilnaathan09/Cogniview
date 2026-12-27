import React, { useState } from 'react';
import { resetPasswordWithToken } from '../../services/authApi';
import { AuthLayout, PasswordField, PasswordStrengthGuide } from './AuthLayout';

export function ResetPasswordPage({ onNavigate }) {
  const initialToken =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('token') || ''
      : '';

  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!token.trim()) {
      setErrorMessage('Please enter your password reset token.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('New password and confirmation password do not match.');
      return;
    }

    setErrorMessage('');
    setSuccessMessage('');
    setIsSubmitting(true);

    try {
      const res = await resetPasswordWithToken({
        token: token.trim(),
        newPassword,
        confirmPassword,
      });
      setSuccessMessage(res.message);
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : 'Unable to reset password.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Enter your reset token and choose a strong new password."
      onNavigateHome={() => onNavigate('/')}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="reset-token"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Reset Token
          </label>
          <input
            id="reset-token"
            type="text"
            value={token}
            disabled={isSubmitting}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Paste your password reset token"
            className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <PasswordField
            id="reset-new-password"
            label="New Password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            showPassword={showNew}
            onToggleShow={() => setShowNew((prev) => !prev)}
            placeholder="Create a strong new password"
            autoComplete="new-password"
            disabled={isSubmitting}
          />
          <PasswordStrengthGuide password={newPassword} />
        </div>

        <PasswordField
          id="reset-confirm-password"
          label="Confirm New Password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          showPassword={showConfirm}
          onToggleShow={() => setShowConfirm((prev) => !prev)}
          placeholder="Confirm your new password"
          autoComplete="new-password"
          disabled={isSubmitting}
        />

        {errorMessage && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {errorMessage}
          </div>
        )}

        {successMessage && (
          <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
            {successMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.5)] transition hover:brightness-105 disabled:opacity-60"
        >
          {isSubmitting ? 'Resetting Password...' : 'Reset Password'}
        </button>

        <p className="pt-2 text-center text-xs text-slate-600">
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="font-semibold text-violet-700 hover:underline"
          >
            Return to Sign In
          </button>
        </p>
      </form>
    </AuthLayout>
  );
}
