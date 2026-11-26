import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { getSignalRConnection, startSignalR } from '../services/signalr';
import { NotificationItem, UserRole } from '../types';
import {
  Bell,
  Activity,
  User,
  LogOut,
  ChevronDown,
  CheckCircle2,
  Menu,
  X,
  Volume2,
  Sparkles,
  Pill,
  Stethoscope,
  CheckCheck,
  Calendar
} from 'lucide-react';

interface ActiveToast {
  id: string;
  title: string;
  message: string;
  type?: string;
}

export const playLivelyNotificationChime = () => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.18, now);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    masterGain.connect(ctx.destination);

    // Arpeggio chime: Note 1 (523.25 Hz - C5)
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, now);
    osc1.connect(masterGain);
    osc1.start(now);
    osc1.stop(now + 0.12);

    // Note 2 (659.25 Hz - E5)
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(659.25, now + 0.1);
    osc2.connect(masterGain);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.24);

    // Note 3 (783.99 Hz - G5) + Bell harmonic (1567.98 Hz)
    const osc3 = ctx.createOscillator();
    osc3.type = 'triangle';
    osc3.frequency.setValueAtTime(783.99, now + 0.22);
    osc3.connect(masterGain);
    osc3.start(now + 0.22);
    osc3.stop(now + 0.65);

    const overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(1567.98, now + 0.22);
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.07, now + 0.22);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    overtone.connect(overtoneGain);
    overtoneGain.connect(ctx.destination);
    overtone.start(now + 0.22);
    overtone.stop(now + 0.55);
  } catch (_) {
    // Audio context may be waiting for user interaction; safe to ignore
  }
};

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeToast, setActiveToast] = useState<ActiveToast | null>(null);
  const [notificationFilter, setNotificationFilter] = useState<'all' | 'unread'>('all');
  const toastTimeoutRef = useRef<any>(null);

  const showToast = (title: string, message: string, type?: string) => {
    playLivelyNotificationChime();
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setActiveToast({
      id: Math.random().toString(),
      title,
      message,
      type
    });
    toastTimeoutRef.current = setTimeout(() => {
      setActiveToast(null);
    }, 6000);
  };

  useEffect(() => {
    if (user) {
      api.getNotifications().then(setNotifications).catch(() => {});

      startSignalR().then((conn) => {
        conn.invoke('JoinPatientChannel', user.id).catch(() => {});

        conn.on('NotificationReceived', (newNotif: NotificationItem) => {
          setNotifications((prev) => [newNotif, ...prev]);
          showToast(newNotif.title, newNotif.message, newNotif.type);
        });

        conn.on('TokenCalled', (data: any) => {
          showToast(
            `🔔 Token #${data.tokenNumber} Called!`,
            `Dr. ${data.doctorName || 'Doctor'} is calling Token #${data.tokenNumber}. 2-minute entry countdown started.`,
            'TokenCalled'
          );
        });

        conn.on('PrescriptionIssued', (data: any) => {
          showToast(
            `💊 Prescription Issued for Token #${data.tokenNumber}`,
            `Dr. ${data.doctorName || 'Doctor'} has issued the electronic prescription. Available in medical history & pharmacy.`,
            'Prescription'
          );
        });
      });
    }
    return () => {
      const conn = getSignalRConnection();
      conn.off('NotificationReceived');
      conn.off('TokenCalled');
      conn.off('PrescriptionIssued');
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, [user]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkRead = async (id: string) => {
    await api.markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (_) {}
  };

  const getNotificationIcon = (title: string, type?: string) => {
    const t = (title + ' ' + (type || '')).toLowerCase();
    if (t.includes('prescription') || t.includes('medicine') || t.includes('pharmacy')) {
      return <Pill className="w-4 h-4 text-emerald-600" />;
    }
    if (t.includes('consultation') || t.includes('doctor')) {
      return <Stethoscope className="w-4 h-4 text-teal-600" />;
    }
    if (t.includes('called') || t.includes('token')) {
      return <Bell className="w-4 h-4 text-amber-600" />;
    }
    return <Calendar className="w-4 h-4 text-indigo-600" />;
  };

  const displayedNotifications = notifications.filter((n) =>
    notificationFilter === 'all' ? true : !n.isRead
  );

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center space-x-3">
            <Link to="/" className="flex items-center space-x-2.5">
              <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-md shadow-teal-600/20">
                <Activity className="w-6 h-6 stroke-[2.5]" />
              </div>
              <span className="text-xl font-bold tracking-tight text-slate-900">
                Queue<span className="text-teal-600">Less</span>
              </span>
            </Link>
            <span className="hidden md:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-teal-50 text-teal-700 border border-teal-200">
              AI-Powered Multi-Hospital
            </span>
          </div>

          {/* Nav links */}
          <nav className="hidden md:flex items-center space-x-6 text-sm font-medium text-slate-600">
            <Link to="/hospitals" className="hover:text-teal-600 transition">Find Hospitals</Link>
            {user?.role === 'Patient' && (
              <Link to="/patient" className="hover:text-teal-600 transition">My Queue & Bookings</Link>
            )}
            {user?.role === 'HospitalAdmin' && (
              <Link to="/hospital" className="hover:text-teal-600 transition">Hospital Management</Link>
            )}
            {user?.role === 'Doctor' && (
              <Link to="/doctor" className="hover:text-teal-600 transition">Doctor Queue Console</Link>
            )}
            {user?.role === 'Pharmacy' && (
              <Link to="/pharmacy" className="hover:text-teal-600 transition flex items-center gap-1">
                <span>Pharmacy</span>
              </Link>
            )}
            {user?.role === 'LabTechnician' && (
              <Link to="/lab" className="hover:text-teal-600 transition flex items-center gap-1">
                <span>Diagnostic Lab</span>
              </Link>
            )}
            {user?.role === 'PlatformAdmin' && (
              <Link to="/platform" className="hover:text-teal-600 transition">Platform Admin</Link>
            )}
          </nav>

          {/* Right section: notifications and user profile */}
          <div className="flex items-center space-x-3">
            {/* Lively Notifications */}
            {user && (
              <div className="relative">
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  className={`p-2 rounded-xl relative transition-all duration-200 cursor-pointer ${
                    unreadCount > 0
                      ? 'text-teal-700 bg-teal-50 hover:bg-teal-100 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Notifications & Live Alerts"
                >
                  <Bell className={`w-5 h-5 transition-transform ${unreadCount > 0 ? 'animate-bounce text-teal-600' : ''}`} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                      <span className="relative inline-flex items-center justify-center rounded-full h-4 w-4 bg-rose-600 text-[10px] font-black text-white shadow-xs">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-[calc(100vw-1.5rem)] sm:w-96 max-w-sm bg-white border border-slate-200 rounded-2xl shadow-2xl py-3 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="px-4 pb-2.5 border-b border-slate-100 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-sm text-slate-800">Live Notifications</span>
                        {unreadCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800">
                            {unreadCount} unread
                          </span>
                        )}
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={playLivelyNotificationChime}
                          className="p-1 rounded-md text-slate-400 hover:text-teal-600 hover:bg-teal-50 transition text-xs"
                          title="Test Lively Chime Sound"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="text-[11px] font-semibold text-teal-600 hover:text-teal-700 hover:underline flex items-center space-x-1"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            <span>Mark all read</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Filter Pills */}
                    <div className="px-4 py-2 flex items-center space-x-2 border-b border-slate-100 bg-slate-50/50">
                      <button
                        type="button"
                        onClick={() => setNotificationFilter('all')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                          notificationFilter === 'all'
                            ? 'bg-teal-600 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        All ({notifications.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotificationFilter('unread')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                          notificationFilter === 'unread'
                            ? 'bg-teal-600 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Unread ({unreadCount})
                      </button>
                    </div>

                    {/* Notification list */}
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {displayedNotifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-400">
                          {notificationFilter === 'unread' ? 'No unread notifications 🎉' : 'No notifications yet'}
                        </div>
                      ) : (
                        displayedNotifications.map((n) => (
                          <div
                            key={n.id}
                            onClick={() => handleMarkRead(n.id)}
                            className={`p-3.5 text-xs cursor-pointer hover:bg-slate-50 transition flex items-start space-x-3 ${
                              !n.isRead ? 'bg-teal-50/40 font-medium' : 'text-slate-600'
                            }`}
                          >
                            <div className="mt-0.5 p-2 rounded-xl bg-slate-100 shrink-0">
                              {getNotificationIcon(n.title, n.type)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-800 line-clamp-1">{n.title}</span>
                                {!n.isRead && (
                                  <span className="w-2 h-2 rounded-full bg-teal-500 shrink-0 ml-2" />
                                )}
                              </div>
                              <div className="text-slate-600 mt-0.5 line-clamp-2 leading-relaxed">{n.message}</div>
                              <div className="text-[10px] text-slate-400 mt-1 font-medium">
                                {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* User Profile & Session */}
            {user ? (
              <div className="flex items-center space-x-3 pl-3 border-l border-slate-200">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-teal-600 to-emerald-500 text-white font-bold text-xs flex items-center justify-center shadow-xs">
                    {user.fullName ? user.fullName.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div className="text-left hidden sm:block">
                    <div className="text-xs font-bold text-slate-900 leading-tight truncate max-w-[140px]">{user.fullName}</div>
                    <span className="inline-block text-[10px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200/80">
                      {user.role}
                    </span>
                  </div>
                </div>
                <button
                  onClick={logout}
                  className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center space-x-2">
                <Link
                  to="/login"
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-teal-600 transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-xs font-bold text-white bg-teal-600 rounded-xl hover:bg-teal-700 transition shadow-sm shadow-teal-600/20"
                >
                  Get Started
                </Link>
              </div>
            )}

            {/* Mobile Hamburger Button */}
            <div className="flex md:hidden items-center ml-1">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition focus:outline-none"
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3 shadow-lg animate-in slide-in-from-top-2 duration-150">
          <nav className="flex flex-col space-y-2 text-sm font-medium text-slate-700">
            <Link
              to="/hospitals"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg hover:bg-slate-100 transition"
            >
              Find Hospitals
            </Link>
            {user?.role === 'Patient' && (
              <Link
                to="/patient"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-100 transition"
              >
                My Queue & Bookings
              </Link>
            )}
            {user?.role === 'HospitalAdmin' && (
              <Link
                to="/hospital"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-100 transition"
              >
                Hospital Management
              </Link>
            )}
            {user?.role === 'Doctor' && (
              <Link
                to="/doctor"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-100 transition"
              >
                Doctor Queue Console
              </Link>
            )}
            {user?.role === 'Pharmacy' && (
              <Link
                to="/pharmacy"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-100 transition"
              >
                Pharmacy Dispensary
              </Link>
            )}
            {user?.role === 'LabTechnician' && (
              <Link
                to="/lab"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-100 transition"
              >
                Diagnostic Lab Console
              </Link>
            )}
            {user?.role === 'PlatformAdmin' && (
              <Link
                to="/platform"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-100 transition"
              >
                Platform Admin
              </Link>
            )}
          </nav>

          {!user && (
            <div className="pt-3 border-t border-slate-100 flex items-center space-x-3">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 py-2 text-center text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 py-2 text-center text-xs font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Lively Floating Toast Banner on Real-Time Events */}
      {activeToast && (
        <div className="fixed top-18 sm:top-20 left-3 right-3 sm:left-auto sm:right-6 z-50 sm:max-w-md w-auto animate-in slide-in-from-top-4 duration-300 pointer-events-auto">
          <div className="relative overflow-hidden rounded-2xl bg-slate-900/95 backdrop-blur-md text-white p-4 shadow-2xl border border-teal-500/40">
            <div className="flex items-start space-x-3">
              <div className="relative flex-shrink-0 mt-0.5">
                <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-400">
                  <Bell className="w-5 h-5 animate-bounce" />
                </div>
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-teal-500" />
                </span>
              </div>
              <div className="flex-1 min-w-0 pr-2">
                <div className="flex items-center space-x-1.5">
                  <span className="text-[10px] uppercase font-extrabold tracking-wider px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">
                    Live Notification
                  </span>
                  <span className="text-[11px] text-slate-400">Just now</span>
                </div>
                <h4 className="text-sm font-bold text-white mt-1 leading-snug">{activeToast.title}</h4>
                <p className="text-xs text-slate-300 mt-0.5 line-clamp-2 leading-relaxed">{activeToast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveToast(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
                title="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {/* Lively animated progress bar */}
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-800">
              <div className="h-full bg-gradient-to-r from-teal-400 to-emerald-400 animate-pulse w-full" />
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
