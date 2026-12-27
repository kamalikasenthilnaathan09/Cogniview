import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { AuthLayout, PasswordField } from './AuthLayout';

export function LoginPage({ onNavigate }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    setErrorMessage('');
    setIsSubmitting(true);

    try {
      await login({
        email: email.trim(),
        password,
        rememberMe,
      });
      onNavigate('/dashboard');
    } catch (error) {
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : 'Invalid email or password.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to access your Cogniview interview workspace."
      onNavigateHome={() => onNavigate('/')}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Email Address
          </label>
          <input
            id="login-email"
            type="email"
            value={email}
            disabled={isSubmitting}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@example.com"
            autoComplete="email"
            className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
          />
        </div>

        <PasswordField
          id="login-password"
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          showPassword={showPassword}
          onToggleShow={() => setShowPassword((prev) => !prev)}
          placeholder="Enter your password"
          autoComplete="current-password"
          disabled={isSubmitting}
        />

        <div className="flex items-center justify-between gap-2 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-violet-300 text-violet-600 focus:ring-violet-500"
            />
            <span>Remember me</span>
          </label>

          <button
            type="button"
            onClick={() => onNavigate('/forgot-password')}
            className="font-semibold text-violet-700 hover:underline"
          >
            Forgot password?
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            data-testid="login-error"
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
          {isSubmitting ? 'Signing In...' : 'Sign In'}
        </button>

        <p className="pt-2 text-center text-xs text-slate-600">
          Don&apos;t have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigate('/register')}
            className="font-semibold text-violet-700 hover:underline"
          >
            Get Started Free
          </button>
        </p>
      </form>
    </AuthLayout>
  );
}
