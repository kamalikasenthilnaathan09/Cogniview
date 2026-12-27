import React from 'react';
import { CogniviewLogo } from '../CogniviewLogo';

export function AuthLayout({ title, subtitle, onNavigateHome, children }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-[#f4f3fb] text-slate-900">
      <div
        className="pointer-events-none absolute top-10 left-1/2 h-80 w-[85%] max-w-3xl -translate-x-1/2 rounded-full bg-violet-400/20 blur-[110px]"
        aria-hidden="true"
      />

      <header className="relative z-10 border-b border-violet-100/90 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-8">
          <button type="button" onClick={onNavigateHome} className="focus:outline-none">
            <CogniviewLogo size={28} textClassName="text-slate-900" />
          </button>

          <button
            type="button"
            onClick={onNavigateHome}
            className="rounded-full border border-violet-200 bg-white px-4 py-1.5 text-xs font-semibold text-violet-700 transition hover:bg-violet-50 sm:text-sm"
          >
            Back to Home
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <div className="rounded-3xl border border-violet-100 bg-white p-6 shadow-[0_20px_55px_-18px_rgba(124,58,237,0.22)] sm:p-8">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
            {title}
          </h1>
          {subtitle && <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </div>
  );
}

export function PasswordField({
  id,
  label,
  value,
  onChange,
  showPassword,
  onToggleShow,
  placeholder,
  autoComplete,
  disabled,
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={showPassword ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] py-2.5 pr-16 pl-3.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
        />
        <button
          type="button"
          onClick={onToggleShow}
          className="absolute inset-y-0 right-2.5 my-auto h-7 rounded-lg px-2 text-xs font-semibold text-violet-700 hover:bg-violet-100/70"
        >
          {showPassword ? 'Hide' : 'Show'}
        </button>
      </div>
    </div>
  );
}

export function PasswordStrengthGuide({ password }) {
  const checks = [
    { label: 'At least 8 characters', met: password.length >= 8 },
    { label: 'Uppercase & lowercase letters', met: /[A-Z]/.test(password) && /[a-z]/.test(password) },
    { label: 'At least one number', met: /\d/.test(password) },
    { label: 'At least one special character', met: /[^A-Za-z0-9]/.test(password) },
  ];

  return (
    <ul className="mt-2 grid grid-cols-1 gap-1 rounded-xl border border-violet-100 bg-[#faf9fe] p-3 text-[11px] sm:grid-cols-2">
      {checks.map((c) => (
        <li
          key={c.label}
          className={`flex items-center gap-1.5 font-medium ${
            c.met ? 'text-emerald-700' : 'text-slate-500'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${c.met ? 'bg-emerald-500' : 'bg-slate-300'}`}
          />
          <span>{c.label}</span>
        </li>
      ))}
    </ul>
  );
}
