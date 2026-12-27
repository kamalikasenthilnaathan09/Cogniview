import React, { useState } from 'react';
import { requestPasswordReset } from '../../services/authApi';
import { AuthLayout } from './AuthLayout';

export function ForgotPasswordPage({ onNavigate }) {
  const [email, setEmail] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!email.trim()) {
      setErrorMessage('Please enter your registered email address.');
      return;
    }

    setErrorMessage('');
    setStatusMessage('');
    setIsSubmitting(true);

    try {
      const res = await requestPasswordReset(email.trim());
      setStatusMessage(res.message);
    } catch (error) {
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : 'Unable to process password reset request.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your registered email address to request a password reset."
      onNavigateHome={() => onNavigate('/')}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="forgot-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Registered Email
          </label>
          <input
            id="forgot-email"
            type="email"
            value={email}
            disabled={isSubmitting}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@example.com"
            autoComplete="email"
            className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
          />
        </div>

        {errorMessage && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {errorMessage}
          </div>
        )}

        {statusMessage && (
          <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
            {statusMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.5)] transition hover:brightness-105 disabled:opacity-60"
        >
          {isSubmitting ? 'Submitting Request...' : 'Request Password Reset'}
        </button>

        <div className="flex items-center justify-between pt-2 text-xs">
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="font-semibold text-slate-600 hover:text-violet-700"
          >
            Back to Sign In
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/reset-password')}
            className="font-semibold text-violet-700 hover:underline"
          >
            Have a reset token?
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}
