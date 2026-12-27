import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { AuthLayout, PasswordField, PasswordStrengthGuide } from './AuthLayout';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterPage({ onNavigate }) {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleanedName = fullName.trim();
    const cleanedEmail = email.trim();

    if (cleanedName.length < 2) {
      setErrorMessage('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!EMAIL_RE.test(cleanedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/\d/.test(password) ||
      !/[^A-Za-z0-9]/.test(password)
    ) {
      setErrorMessage('Please choose a stronger password that meets all listed requirements.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Password and confirmation password do not match.');
      return;
    }

    setErrorMessage('');
    setIsSubmitting(true);

    try {
      await register({
        fullName: cleanedName,
        email: cleanedEmail,
        password,
        confirmPassword,
      });
      onNavigate('/dashboard');
    } catch (error) {
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : 'Unable to create your account.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your Cogniview account"
      subtitle="Start preparing smarter with personalized AI interviews."
      onNavigateHome={() => onNavigate('/')}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="reg-full-name"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Full Name
          </label>
          <input
            id="reg-full-name"
            type="text"
            value={fullName}
            disabled={isSubmitting}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Alex Candidate"
            autoComplete="name"
            className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="reg-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Email Address
          </label>
          <input
            id="reg-email"
            type="email"
            value={email}
            disabled={isSubmitting}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@example.com"
            autoComplete="email"
            className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <PasswordField
            id="reg-password"
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            showPassword={showPassword}
            onToggleShow={() => setShowPassword((prev) => !prev)}
            placeholder="Create a strong password"
            autoComplete="new-password"
            disabled={isSubmitting}
          />
          <PasswordStrengthGuide password={password} />
        </div>

        <PasswordField
          id="reg-confirm-password"
          label="Confirm Password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          showPassword={showConfirm}
          onToggleShow={() => setShowConfirm((prev) => !prev)}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          disabled={isSubmitting}
        />

        {errorMessage && (
          <div
            role="alert"
            data-testid="register-error"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
          >
            {errorMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.5)] transition hover:brightness-105 disabled:opacity-60"
        >
          {isSubmitting ? 'Creating Account...' : 'Create Account'}
        </button>

        <p className="pt-2 text-center text-xs text-slate-600">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="font-semibold text-violet-700 hover:underline"
          >
            Sign in
          </button>
        </p>
      </form>
    </AuthLayout>
  );
}
