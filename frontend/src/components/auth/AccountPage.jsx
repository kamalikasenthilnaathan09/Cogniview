import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { changeAccountPassword, updateAccountProfile } from '../../services/authApi';
import { CogniviewLogo } from '../CogniviewLogo';
import { PasswordField, PasswordStrengthGuide } from './AuthLayout';

export function AccountPage({
  onBackToDashboard,
  onOpenResumeAnalyzer,
  onLogout,
  embedded = false,
}) {
  const { user, setUser, logout } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [headline, setHeadline] = useState(user?.headline || '');
  const [targetRole, setTargetRole] = useState(user?.target_role || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  const handleProfileSave = async (event) => {
    event.preventDefault();
    const cleanedName = fullName.trim();
    const cleanedHeadline = headline.trim();
    const cleanedRole = targetRole.trim();

    if (cleanedName.length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }
    if (cleanedName.length > 120) {
      setProfileError('Full name must be 120 characters or fewer.');
      return;
    }
    if (cleanedHeadline.length > 255) {
      setProfileError('Professional headline must be 255 characters or fewer.');
      return;
    }
    if (cleanedRole.length > 255) {
      setProfileError('Target role must be 255 characters or fewer.');
      return;
    }

    setProfileError('');
    setProfileSuccess('');
    setProfileSaving(true);

    try {
      const updated = await updateAccountProfile({
        fullName: cleanedName,
        headline: cleanedHeadline,
        targetRole: cleanedRole,
      });
      setUser(updated);
      setProfileSuccess('Account profile updated.');
    } catch (error) {
      setProfileError(
        error instanceof Error && error.message ? error.message : 'Unable to update profile.'
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwError('Please fill in all password fields.');
      return;
    }
    if (newPassword === currentPassword) {
      setPwError('New password must be different from your current password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation password do not match.');
      return;
    }

    setPwError('');
    setPwSuccess('');
    setPwSaving(true);

    try {
      const res = await changeAccountPassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setUser(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess('Password changed successfully.');
    } catch (error) {
      setPwError(
        error instanceof Error && error.message ? error.message : 'Unable to change password.'
      );
    } finally {
      setPwSaving(false);
    }
  };

  const handleSignOut = async () => {
    if (onLogout) {
      await onLogout();
      return;
    }
    await logout();
  };

  const initials = (user?.full_name || 'CV')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'CV';

  const content = (
    <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Account Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your Cogniview candidate account details and security settings.
          </p>
        </div>

        {/* Account Overview */}
        <section
          aria-label="Account overview"
          className="rounded-3xl border border-violet-100 bg-white p-6 shadow-xs sm:p-7"
        >
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-4 sm:items-center">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-lg font-extrabold text-white shadow-sm">
                {initials}
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-slate-900 truncate">
                    {user?.full_name || 'Candidate Account'}
                  </h2>
                  <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                    {user?.is_active === false ? 'Inactive' : 'Active'}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-500 truncate">
                  {user?.email || 'No email available'}
                  {user?.id != null ? ` • Account #${user.id}` : ''}
                </p>
              </div>
            </div>

            {onOpenResumeAnalyzer && (
              <button
                type="button"
                onClick={onOpenResumeAnalyzer}
                className="self-start rounded-full border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 sm:self-auto cursor-pointer"
              >
                Open Resume Analyzer
              </button>
            )}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-violet-100/80 bg-[#faf9fe] px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Professional Headline
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-800 truncate">
                {user?.headline || 'Not set'}
              </p>
            </div>
            <div className="rounded-2xl border border-violet-100/80 bg-[#faf9fe] px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Target Role
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-800 truncate">
                {user?.target_role || 'Not set'}
              </p>
            </div>
          </div>
        </section>

        {/* Account Details */}
        <form
          onSubmit={handleProfileSave}
          className="rounded-3xl border border-violet-100 bg-white p-6 shadow-xs sm:p-8"
        >
          <h2 className="font-display text-lg font-bold text-slate-900">Profile Details</h2>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="acc-full-name"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Full Name
              </label>
              <input
                id="acc-full-name"
                type="text"
                value={fullName}
                disabled={profileSaving}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="acc-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Email Address (Verified Account ID)
              </label>
              <input
                id="acc-email"
                type="email"
                value={user?.email || ''}
                disabled
                className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Email changes require email verification and are disabled here.
              </p>
            </div>

            <div>
              <label
                htmlFor="acc-headline"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Professional Headline
              </label>
              <input
                id="acc-headline"
                type="text"
                value={headline}
                disabled={profileSaving}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="e.g. Software Engineering Intern"
                className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="acc-target-role"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Target Role
              </label>
              <input
                id="acc-target-role"
                type="text"
                value={targetRole}
                disabled={profileSaving}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Full-Stack Developer"
                className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {profileError && (
            <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
              {profileError}
            </div>
          )}
          {profileSuccess && (
            <div role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">
              {profileSuccess}
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              disabled={profileSaving}
              className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:brightness-105 disabled:opacity-60"
            >
              {profileSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>

        {/* Change Password */}
        <form
          onSubmit={handlePasswordChange}
          className="rounded-3xl border border-violet-100 bg-white p-6 shadow-xs sm:p-8"
        >
          <h2 className="font-display text-lg font-bold text-slate-900">Change Password</h2>

          <div className="mt-5 space-y-4">
            <PasswordField
              id="acc-current-pw"
              label="Current Password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              showPassword={showCurrent}
              onToggleShow={() => setShowCurrent((prev) => !prev)}
              placeholder="Enter current password"
              autoComplete="current-password"
              disabled={pwSaving}
            />

            <div>
              <PasswordField
                id="acc-new-pw"
                label="New Password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                showPassword={showNew}
                onToggleShow={() => setShowNew((prev) => !prev)}
                placeholder="Enter strong new password"
                autoComplete="new-password"
                disabled={pwSaving}
              />
              <PasswordStrengthGuide password={newPassword} />
            </div>

            <PasswordField
              id="acc-confirm-pw"
              label="Confirm New Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              showPassword={showConfirm}
              onToggleShow={() => setShowConfirm((prev) => !prev)}
              placeholder="Confirm new password"
              autoComplete="new-password"
              disabled={pwSaving}
            />
          </div>

          {pwError && (
            <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
              {pwError}
            </div>
          )}
          {pwSuccess && (
            <div role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">
              {pwSuccess}
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              disabled={pwSaving}
              className="rounded-full border border-violet-300 bg-violet-50 px-6 py-2.5 text-sm font-semibold text-violet-700 hover:bg-violet-100 disabled:opacity-60 cursor-pointer"
            >
              {pwSaving ? 'Updating Password...' : 'Update Password'}
            </button>
          </div>
        </form>

        {/* Session & Sign Out */}
        <section
          aria-label="Session security"
          className="flex flex-col justify-between gap-4 rounded-3xl border border-violet-100 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:p-7"
        >
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Session &amp; Sign Out</h2>
            <p className="mt-1 text-xs text-slate-500">
              Sign out of your Cogniview account on this browser. Protected pages will require signing in again.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="self-start rounded-full border border-rose-200 bg-rose-50 px-5 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 sm:self-auto cursor-pointer"
          >
            Sign Out
          </button>
        </section>
      </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <div className="min-h-screen bg-[#f4f3fb] text-slate-900">
      <header className="border-b border-violet-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <CogniviewLogo size={28} textClassName="text-slate-900" />
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToDashboard}
              className="rounded-full border border-violet-200 bg-white px-4 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-50 sm:text-sm"
            >
              Back to Dashboard
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 sm:text-sm"
            >
              Logout
            </button>
          </div>
        </div>
      </header>
      <main className="px-4 py-8 sm:px-8">{content}</main>
    </div>
  );
}
