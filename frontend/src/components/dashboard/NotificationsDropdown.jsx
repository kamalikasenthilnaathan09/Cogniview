import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getInterviewHistory } from '../../services/interviewApi';
import { getLatestCandidateProfile } from '../../services/profileApi';

const STORAGE_KEY_PREFIX = 'cogniview_notifications_read_v1:';

function getStorageKey(userId) {
  return `${STORAGE_KEY_PREFIX}${userId}`;
}

function loadReadIds(userId) {
  if (!userId) return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id) => typeof id === 'string');
  } catch {
    return [];
  }
}

function saveReadIds(userId, ids) {
  if (!userId) return;
  try {
    window.localStorage.setItem(getStorageKey(userId), JSON.stringify(ids));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

function formatNotificationTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatModeLabel(mode) {
  if (mode === 'live_video') return 'Live AI Video';
  if (mode === 'chatbot_technical') return 'Chatbot Technical';
  return 'Mock Interview';
}

function buildNotifications({ profileMissing, sessions }) {
  const items = [];
  const seenIds = new Set();

  const pushUnique = (item) => {
    if (!seenIds.has(item.id)) {
      seenIds.add(item.id);
      items.push(item);
    }
  };

  if (profileMissing) {
    pushUnique({
      id: 'profile-missing',
      type: 'profile_reminder',
      title: 'Complete your candidate profile',
      description:
        'Upload and analyze your resume in Resume Analyzer to personalize interviews and tools.',
      timestamp: '',
      targetNav: 'resume-analyzer',
      ctaLabel: 'Open Resume Analyzer',
    });
  }

  const ordered = [...sessions].sort((a, b) => {
    const ta = new Date(a?.updated_at || a?.created_at || 0).getTime() || 0;
    const tb = new Date(b?.updated_at || b?.created_at || 0).getTime() || 0;
    return tb - ta;
  });

  for (const session of ordered) {
    if (!session || session.id == null) continue;
    const roleLabel = session.target_role || 'Mock Interview';
    const modeLabel = formatModeLabel(session.mode);

    if (session.status === 'in_progress') {
      pushUnique({
        id: `interview-in-progress-${session.id}`,
        type: 'interview_in_progress',
        title: 'Interview in progress',
        description: `${roleLabel} (${modeLabel}) is still in progress.`,
        timestamp: formatNotificationTime(session.updated_at || session.created_at),
        targetNav: 'mock-interviews',
        ctaLabel: 'Go to Mock Interviews',
      });
    } else if (session.status === 'configured') {
      pushUnique({
        id: `interview-configured-${session.id}`,
        type: 'interview_configured',
        title: 'Interview session ready',
        description: `${roleLabel} (${modeLabel}) is configured and ready.`,
        timestamp: formatNotificationTime(session.created_at),
        targetNav: 'mock-interviews',
        ctaLabel: 'Go to Mock Interviews',
      });
    } else if (session.status === 'completed') {
      const scoreText =
        typeof session.overall_score === 'number' && !Number.isNaN(session.overall_score)
          ? ` • Score: ${session.overall_score}/100`
          : ' • Pending evaluation';
      pushUnique({
        id: `interview-completed-${session.id}`,
        type: 'interview_completed',
        title: 'Completed interview session',
        description: `${roleLabel} (${modeLabel})${scoreText}.`,
        timestamp: formatNotificationTime(session.updated_at || session.created_at),
        targetNav: 'interview-history',
        ctaLabel: 'View Interview History',
      });
    }
  }

  return items;
}

export function NotificationsDropdown({ onSelectNav }) {
  const { user, isAuthenticated } = useAuth();
  const userId = user?.id ?? null;

  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [profileMissing, setProfileMissing] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [readIdsByUser, setReadIdsByUser] = useState({});

  const containerRef = useRef(null);

  const fetchNotificationData = useCallback(async () => {
    if (!isAuthenticated || !userId) {
      setProfileMissing(false);
      setSessions([]);
      setLoadError('');
      return;
    }

    setIsLoading(true);
    setLoadError('');

    const [profileResult, historyResult] = await Promise.allSettled([
      getLatestCandidateProfile(),
      getInterviewHistory(),
    ]);

    let nextProfileMissing = false;
    let nextSessions = [];
    let bothFailed = true;

    if (profileResult.status === 'fulfilled') {
      nextProfileMissing = false;
      bothFailed = false;
    } else if (profileResult.reason?.status === 404) {
      nextProfileMissing = true;
      bothFailed = false;
    }

    if (historyResult.status === 'fulfilled') {
      nextSessions = Array.isArray(historyResult.value?.sessions)
        ? historyResult.value.sessions
        : [];
      bothFailed = false;
    }

    setProfileMissing(nextProfileMissing);
    setSessions(nextSessions);
    if (bothFailed) {
      setLoadError('Unable to load notifications right now.');
    }
    setIsLoading(false);
  }, [isAuthenticated, userId]);

  useEffect(() => {
    if (!isAuthenticated || !userId) return;
    fetchNotificationData();
  }, [isAuthenticated, userId, fetchNotificationData]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const notifications = useMemo(() => {
    if (!isAuthenticated || !userId) return [];
    return buildNotifications({ profileMissing, sessions });
  }, [isAuthenticated, userId, profileMissing, sessions]);

  const currentReadSet = useMemo(() => {
    if (!userId) return new Set();
    const list = readIdsByUser[userId] ?? loadReadIds(userId);
    return new Set(list);
  }, [readIdsByUser, userId]);

  const unreadCount = useMemo(() => {
    return notifications.filter((item) => !currentReadSet.has(item.id)).length;
  }, [notifications, currentReadSet]);

  const markAsRead = (notificationId) => {
    if (!userId || !notificationId) return;
    setReadIdsByUser((prev) => {
      const existing = prev[userId] ?? loadReadIds(userId);
      if (existing.includes(notificationId)) return prev;
      const updated = [...existing, notificationId];
      saveReadIds(userId, updated);
      return { ...prev, [userId]: updated };
    });
  };

  const markAllAsRead = () => {
    if (!userId || notifications.length === 0) return;
    const allIds = Array.from(
      new Set([...(readIdsByUser[userId] ?? loadReadIds(userId)), ...notifications.map((n) => n.id)])
    );
    saveReadIds(userId, allIds);
    setReadIdsByUser((prev) => ({ ...prev, [userId]: allIds }));
  };

  const handleToggleOpen = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next && isAuthenticated && userId) {
        fetchNotificationData();
      }
      return next;
    });
  };

  const handleItemClick = (item) => {
    markAsRead(item.id);
    setIsOpen(false);
    if (item.targetNav && onSelectNav) {
      onSelectNav(item.targetNav);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : 'Notifications'
        }
        aria-expanded={isOpen}
        aria-haspopup="true"
        title="Notifications"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 bg-white text-violet-600 transition hover:border-violet-200 hover:bg-violet-50 focus:outline-none focus:ring-2 focus:ring-violet-300 cursor-pointer"
      >
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.85} aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>

        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-badge"
            className="absolute -top-1 -right-1 flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-fuchsia-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="region"
          aria-label="Notifications panel"
          className="fixed top-16 right-4 left-4 z-50 overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-[0_20px_55px_-15px_rgba(76,29,149,0.28)] sm:absolute sm:top-full sm:right-0 sm:left-auto sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-violet-100 bg-[#faf9fe] px-4 py-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Notifications</h2>
              <p className="text-[11px] text-slate-500">
                {unreadCount > 0
                  ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`
                  : 'All caught up'}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-violet-700 transition hover:bg-violet-100 cursor-pointer"
              >
                Mark all as read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {isLoading && notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Loading notifications...
              </div>
            ) : loadError && notifications.length === 0 ? (
              <div className="space-y-2 p-5 text-center">
                <p className="text-xs text-rose-700">{loadError}</p>
                <button
                  type="button"
                  onClick={fetchNotificationData}
                  className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-semibold text-slate-700">No notifications yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Real updates about your profile and interview sessions will appear here.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isRead = currentReadSet.has(item.id);
                return (
                  <div
                    key={item.id}
                    className={`flex items-start gap-3 px-4 py-3.5 transition ${
                      isRead ? 'bg-white' : 'bg-violet-50/70'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        isRead ? 'bg-slate-200' : 'bg-fuchsia-500'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handleItemClick(item)}
                        className="w-full text-left focus:outline-none cursor-pointer"
                      >
                        <p
                          className={`text-xs ${
                            isRead
                              ? 'font-medium text-slate-600'
                              : 'font-bold text-slate-900'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                          {item.description}
                        </p>
                        {item.timestamp && (
                          <p className="mt-1 text-[10px] font-medium text-slate-400">
                            {item.timestamp}
                          </p>
                        )}
                      </button>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleItemClick(item)}
                          className="text-[11px] font-semibold text-violet-600 hover:text-violet-800 cursor-pointer"
                        >
                          {item.ctaLabel} &rarr;
                        </button>
                        {!isRead && (
                          <button
                            type="button"
                            onClick={() => markAsRead(item.id)}
                            className="text-[11px] font-medium text-slate-500 hover:text-violet-700 cursor-pointer"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
