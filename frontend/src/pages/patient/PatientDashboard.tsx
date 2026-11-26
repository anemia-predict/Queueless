import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { getSignalRConnection, startSignalR } from '../../services/signalr';
import { Booking, Prescription, MedicalReport, PatientUnifiedHistory } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { Badge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { QRCodeSVG } from 'qrcode.react';
import {
  Clock,
  Activity,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Search,
  Sparkles,
  QrCode,
  Printer,
  Building,
  Stethoscope,
  Bell,
  X,
  Pause,
  Pill,
  FileText,
  Download,
  Eye,
  Calendar,
  ShieldCheck,
  Check,
} from 'lucide-react';

const CountdownBadge: React.FC<{
  callTime?: string;
  isPaused?: boolean;
  pausedAt?: string;
  onExpire?: () => void;
}> = ({ callTime, isPaused, pausedAt, onExpire }) => {
  const getRemainingSeconds = React.useCallback(() => {
    if (!callTime) return 120;
    const callMs = new Date(callTime).getTime();
    if (isPaused) {
      const pauseMs = pausedAt ? new Date(pausedAt).getTime() : Date.now();
      const diff = Math.floor((callMs + 120000 - pauseMs) / 1000);
      return Math.max(0, Math.min(120, diff));
    }
    const diff = Math.floor((callMs + 120000 - Date.now()) / 1000);
    return Math.max(0, diff);
  }, [callTime, isPaused, pausedAt]);

  const [secondsLeft, setSecondsLeft] = useState<number>(getRemainingSeconds);

  useEffect(() => {
    setSecondsLeft(getRemainingSeconds());
  }, [getRemainingSeconds]);

  useEffect(() => {
    if (isPaused) return; // Completely freeze the timer while queue is paused!
    if (!callTime) return;

    const timer = setInterval(() => {
      const diff = Math.floor((new Date(callTime).getTime() + 120000 - Date.now()) / 1000);
      if (diff <= 0) {
        setSecondsLeft(0);
        clearInterval(timer);
        onExpire?.();
      } else {
        setSecondsLeft(diff);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [callTime, isPaused, onExpire]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const timeFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  if (isPaused) {
    return (
      <div className="p-2.5 rounded-xl text-center font-bold text-xs bg-amber-100 text-amber-950 border-2 border-amber-400 shadow-xs">
        <div className="flex items-center justify-center space-x-1.5 text-amber-900 font-extrabold">
          <Pause className="w-4 h-4 shrink-0 text-amber-700 animate-pulse" />
          <span>Queue Paused by Doctor:</span>
        </div>
        <div className="text-xl font-black mt-0.5 tracking-tight text-amber-900">
          ⏸️ {timeFormatted} (Timer Frozen)
        </div>
        <div className="text-[10px] text-amber-800 mt-1 font-semibold">
          Countdown will resume when the doctor resumes the queue.
        </div>
      </div>
    );
  }

  return (
    <div className={`p-2 rounded-xl text-center font-bold text-xs ${
      secondsLeft < 30 ? 'bg-rose-100 text-rose-800 border border-rose-300 animate-pulse' : 'bg-amber-100 text-amber-900 border border-amber-300'
    }`}>
      <div className="flex items-center justify-center space-x-1">
        <Clock className="w-4 h-4 shrink-0" />
        <span>Time to Enter Doctor Room:</span>
      </div>
      <div className="text-xl font-black mt-0.5 tracking-tight">
        {secondsLeft <= 0 ? '00:00 (Window Expired)' : timeFormatted}
      </div>
    </div>
  );
};

export const PatientDashboard: React.FC = () => {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const bookingsRef = useRef(bookings);
  useEffect(() => {
    bookingsRef.current = bookings;
  }, [bookings]);

  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [selectedQrBooking, setSelectedQrBooking] = useState<Booking | null>(null);
  const [liveAlert, setLiveAlert] = useState<{ title: string; message: string } | null>(null);

  // Patient Tab Navigation & Medical History
  const [patientTab, setPatientTab] = useState<'tokens' | 'history'>('tokens');
  const [unifiedHistory, setUnifiedHistory] = useState<PatientUnifiedHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedPrescriptionForPrint, setSelectedPrescriptionForPrint] = useState<Prescription | null>(null);

  const fetchMedicalHistory = async () => {
    setHistoryLoading(true);
    try {
      const data = await api.getMyUnifiedHistory();
      setUnifiedHistory(data);
    } catch (err) {
      console.error('Failed to load medical history:', err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const fetchBookings = async () => {
    try {
      const data = await api.getMyBookings();
      setBookings(data);
      bookingsRef.current = data;
    } catch (err) {
      console.error('Failed to load bookings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();

    // SignalR Real-Time Listener
    let conn: any;
    startSignalR().then((c) => {
      conn = c;
      if (user) {
        conn.invoke('JoinPatientChannel', user.id).catch(() => {});
      }
      conn.on('QueueUpdated', () => {
        fetchBookings();
      });
      conn.on('TokenCalled', (data: any) => {
        fetchBookings();
        // Only show "Your Token Is Being Called!" alert if THIS logged-in user owns the called token!
        const isMyToken = bookingsRef.current.some(
          (b) => b.id === data.bookingId || b.tokenNumber === data.tokenNumber
        );
        if (isMyToken) {
          setLiveAlert({
            title: 'Your Token Is Being Called!',
            message: `Doctor is calling your Token #${data.tokenNumber}. You have 2 minutes to enter the consultation room!`
          });
          try {
            const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const osc = ctx.createOscillator();
            osc.connect(ctx.destination);
            osc.frequency.setValueAtTime(440, ctx.currentTime);
            osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15);
            osc.start();
            osc.stop(ctx.currentTime + 0.35);
          } catch (_) {}
        }
      });
      conn.on('YouAreNext', (data: any) => {
        fetchBookings();
        setLiveAlert({
          title: "You're Next in Line!",
          message: `Token #${data.currentServingToken} is consulting with ${data.doctorName}. You are Token #${data.tokenNumber} and next! Please wait near the consultation room.`
        });
        try {
          const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
          const osc = ctx.createOscillator();
          osc.connect(ctx.destination);
          osc.frequency.setValueAtTime(587.33, ctx.currentTime);
          osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15);
          osc.start();
          osc.stop(ctx.currentTime + 0.35);
        } catch (_) {}
      });
      conn.on('ConsultationStarted', () => {
        fetchBookings();
      });
      conn.on('ConsultationCompleted', () => {
        fetchBookings();
        fetchMedicalHistory();
      });
      conn.on('PrescriptionIssued', () => {
        fetchBookings();
        fetchMedicalHistory();
      });
    });

    // 5-second auto-heartbeat so queue countdown & positions stay perfectly synced
    const heartbeat = setInterval(() => {
      fetchBookings();
    }, 5000);

    return () => {
      clearInterval(heartbeat);
      if (conn) {
        conn.off('QueueUpdated');
        conn.off('TokenCalled');
        conn.off('YouAreNext');
        conn.off('ConsultationStarted');
        conn.off('ConsultationCompleted');
        conn.off('PrescriptionIssued');
      }
    };
  }, [user]);

  const handleCancelBooking = async (id: string) => {
    if (!confirm('Are you sure you want to cancel this booking token?')) return;
    setCancellingId(id);
    try {
      await api.cancelBooking(id, 'Patient cancelled from portal');
      await fetchBookings();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  };

  const activeBooking =
    bookings.find((b) => b.status === 'SERVING') ||
    bookings.find((b) => b.status === 'CALLED') ||
    bookings.find((b) => b.status === 'WAITING');

  // Join all queue sessions the patient has tokens in so real-time updates always arrive
  useEffect(() => {
    const sessionIds = Array.from(new Set(bookings.map((b) => b.queueSessionId).filter(Boolean)));
    if (sessionIds.length > 0) {
      startSignalR().then((conn) => {
        sessionIds.forEach((sId) => {
          conn.invoke('JoinQueueSession', sId).catch(() => {});
        });
      });
    }
  }, [bookings]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Welcome & Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Patient Portal & Queue Tracker
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Logged in as <span className="font-semibold text-slate-700">{user?.fullName}</span> ({user?.email})
          </p>
        </div>

        <Link
          to="/hospitals"
          className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs shadow-md shadow-teal-600/20 transition flex items-center justify-center space-x-1.5"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Find Hospitals & Book New Token</span>
        </Link>
      </div>

      {/* Main Patient Navigation Tabs */}
      <div className="flex space-x-2 border-b border-slate-200 mb-8 overflow-x-auto">
        <button
          type="button"
          onClick={() => setPatientTab('tokens')}
          className={`pb-3.5 px-4 font-bold text-xs sm:text-sm border-b-2 transition flex items-center space-x-2 shrink-0 cursor-pointer ${
            patientTab === 'tokens'
              ? 'border-teal-600 text-teal-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Live Queue & Active Tokens</span>
          {activeBooking && (
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setPatientTab('history');
            fetchMedicalHistory();
          }}
          className={`pb-3.5 px-4 font-bold text-xs sm:text-sm border-b-2 transition flex items-center space-x-2 shrink-0 cursor-pointer ${
            patientTab === 'history'
              ? 'border-teal-600 text-teal-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Pill className="w-4 h-4 text-teal-600" />
          <span>Medical History & Prescriptions</span>
          {unifiedHistory && unifiedHistory.prescriptions && unifiedHistory.prescriptions.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-extrabold">
              {unifiedHistory.prescriptions.length}
            </span>
          )}
        </button>
      </div>

      {/* Real-time Push Alert Banner */}
      {liveAlert && (
        <div className="mb-6 p-4 rounded-2xl bg-teal-600 text-white shadow-lg flex items-start justify-between border-2 border-teal-400">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-white/20 rounded-xl shrink-0">
              <Bell className="w-6 h-6 text-amber-300 animate-bounce" />
            </div>
            <div>
              <h4 className="font-extrabold text-sm">{liveAlert.title}</h4>
              <p className="text-xs text-teal-100 mt-0.5">{liveAlert.message}</p>
            </div>
          </div>
          <button
            onClick={() => setLiveAlert(null)}
            className="p-1 rounded-lg hover:bg-white/10 text-white/80 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {patientTab === 'tokens' ? (
        <>
          {/* Active Live Queue Tracker Card */}
      {activeBooking ? (
        <div className="bg-white rounded-3xl border border-teal-200/90 p-6 sm:p-8 shadow-[0_12px_40px_-8px_rgba(13,148,136,0.15)] hover:shadow-[0_20px_50px_-10px_rgba(13,148,136,0.22)] transition-all duration-300 mb-8 sm:mb-10 relative overflow-hidden">
          {/* Top 3D accent gradient strip */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-teal-500 via-emerald-400 to-teal-600" />
          <div className="absolute top-0 right-0 transform translate-x-4 -translate-y-4 w-32 h-32 bg-teal-50 rounded-full blur-xl pointer-events-none" />

          <div className="flex items-center justify-between pb-4 sm:pb-6 border-b border-slate-100">
            <div className="flex items-center space-x-2">
              <span className={`w-2.5 h-2.5 rounded-full ${activeBooking.queueStatus === 'PAUSED' ? 'bg-amber-500' : 'bg-emerald-500 animate-ping'}`} />
              <span className="text-xs font-bold text-teal-700 uppercase tracking-wider">
                {activeBooking.queueStatus === 'PAUSED' ? 'Queue Paused by Doctor' : 'Live Queue Tracker'}
              </span>
            </div>
            <Badge status={activeBooking.status} />
          </div>

          <div className="mt-5 sm:mt-6 grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
            {/* Token & QR Code Display */}
            <div className="text-center md:text-left md:border-r md:border-slate-100 md:pr-6 flex flex-col sm:flex-row md:flex-col items-center sm:items-start md:items-start gap-4">
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Your Token Number</span>
                <div className="text-5xl sm:text-6xl font-black text-teal-600 tracking-tight mt-1">#{activeBooking.tokenNumber}</div>
                <div className="text-xs font-medium text-slate-500 mt-1">{activeBooking.departmentName}</div>
              </div>

              {/* QR Code Pass Card */}
              <div
                onClick={() => setSelectedQrBooking(activeBooking)}
                className="group cursor-pointer p-2.5 bg-slate-50 hover:bg-teal-50/50 border border-slate-200 hover:border-teal-300 rounded-2xl flex items-center space-x-3 transition shadow-sm"
                title="Click to view full digital QR pass"
              >
                <div className="p-1.5 bg-white rounded-xl shadow-xs border border-slate-100 group-hover:scale-105 transition-transform">
                  <QRCodeSVG
                    value={JSON.stringify({
                      bookingId: activeBooking.id,
                      tokenNumber: activeBooking.tokenNumber,
                    })}
                    size={56}
                    level="M"
                    includeMargin={true}
                  />
                </div>
                <div className="text-left">
                  <div className="flex items-center space-x-1 text-teal-700 font-bold text-xs">
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Digital Pass</span>
                  </div>
                  <div className="text-[10px] text-slate-400 group-hover:text-teal-600 font-medium transition-colors">
                    Click to enlarge QR
                  </div>
                </div>
              </div>
            </div>

            {/* Hospital & Doctor Details */}
            <div className="space-y-3 md:col-span-2">
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase">Hospital</span>
                <div className="text-base font-bold text-slate-900">{activeBooking.hospitalName}</div>
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase">Consulting Physician</span>
                <div className="text-sm font-semibold text-slate-800">{activeBooking.doctorName}</div>
              </div>

              {/* Two-Stage Check-in Progress Tracker */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Stage 1: Building Entry</span>
                  <div className="flex items-center space-x-1.5 mt-0.5">
                    <span className={`w-2 h-2 rounded-full ${activeBooking.isBuildingCheckedIn ? 'bg-emerald-500' : 'bg-amber-400 animate-pulse'}`} />
                    <span className={`font-bold ${activeBooking.isBuildingCheckedIn ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {activeBooking.isBuildingCheckedIn ? 'Checked In' : 'Scan at Building Kiosk'}
                    </span>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Stage 2: Doctor Room Entry</span>
                  <div className="flex items-center space-x-1.5 mt-0.5">
                    <span className={`w-2 h-2 rounded-full ${
                      activeBooking.status === 'COMPLETED'
                        ? 'bg-emerald-500'
                        : activeBooking.isDoctorRoomCheckedIn
                        ? 'bg-teal-500'
                        : activeBooking.status === 'CALLED'
                        ? 'bg-amber-500 animate-ping'
                        : 'bg-slate-300'
                    }`} />
                    <span className={`font-bold ${
                      activeBooking.status === 'COMPLETED'
                        ? 'text-emerald-700'
                        : activeBooking.isDoctorRoomCheckedIn
                        ? 'text-teal-700'
                        : activeBooking.status === 'CALLED'
                        ? 'text-rose-600 animate-pulse'
                        : 'text-slate-500'
                    }`}>
                      {activeBooking.status === 'COMPLETED'
                        ? 'Completed'
                        : activeBooking.isDoctorRoomCheckedIn
                        ? 'In Consultation'
                        : activeBooking.status === 'CALLED'
                        ? 'Enter Room Now!'
                        : 'Waiting for Call'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-1 flex flex-wrap gap-2 text-xs">
                <span className={`px-3 py-1 rounded-xl font-medium ${
                  activeBooking.status === 'SERVING'
                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold'
                    : activeBooking.status === 'CALLED'
                    ? 'bg-amber-100 text-amber-900 border border-amber-300 font-bold'
                    : activeBooking.positionInQueue === 0
                    ? 'bg-amber-100 text-amber-900 border border-amber-300 font-bold'
                    : 'bg-slate-100 text-slate-700'
                }`}>
                  Queue Position:{' '}
                  <strong className="text-slate-900">
                    {activeBooking.status === 'SERVING'
                      ? 'Currently with Doctor (In Consultation)'
                      : activeBooking.status === 'CALLED'
                      ? 'Called – Proceed to Room'
                      : activeBooking.positionInQueue === 0
                      ? '0 ahead (You are NEXT!)'
                      : `${activeBooking.positionInQueue} ahead`}
                  </strong>
                </span>
                <span className="px-3 py-1 rounded-xl bg-teal-50 text-teal-800 font-medium flex items-center space-x-1">
                  <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                  <span>Est. Waiting: <strong>~{activeBooking.estimatedWaitMinutes} mins</strong></span>
                </span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-col gap-2">
              {activeBooking.status === 'WAITING' && activeBooking.positionInQueue === 0 && (
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md space-y-1">
                  <div className="flex items-center space-x-1.5 font-black text-xs uppercase tracking-wider">
                    <Bell className="w-4 h-4 text-amber-300 animate-bounce" />
                    <span>YOU'RE NEXT IN LINE!</span>
                  </div>
                  <p className="text-[11px] text-teal-50 leading-relaxed">
                    Doctor is currently seeing the previous patient. You are Token #{activeBooking.tokenNumber} and next! Please stand by near the consultation room.
                  </p>
                </div>
              )}

              <button
                onClick={() => setSelectedQrBooking(activeBooking)}
                className="w-full py-2 px-3 rounded-xl border border-teal-200 bg-teal-50/60 hover:bg-teal-100 text-teal-800 font-semibold text-xs flex items-center justify-center space-x-1.5 transition"
              >
                <QrCode className="w-3.5 h-3.5 text-teal-600" />
                <span>Show Token QR Pass</span>
              </button>

              {activeBooking.status === 'WAITING' && (
                <button
                  disabled={cancellingId === activeBooking.id}
                  onClick={() => handleCancelBooking(activeBooking.id)}
                  className="w-full py-2.5 px-4 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-xs transition disabled:opacity-50"
                >
                  {cancellingId === activeBooking.id ? 'Cancelling...' : 'Cancel Token'}
                </button>
              )}
              {activeBooking.status === 'CALLED' && (
                <div className={`p-3.5 rounded-2xl border-2 text-xs font-semibold text-center space-y-2.5 shadow-sm transition-all ${
                  activeBooking.queueStatus === 'PAUSED'
                    ? 'bg-amber-50/90 border-amber-400 text-amber-950'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}>
                  <div className="font-black flex items-center justify-center space-x-1.5">
                    {activeBooking.queueStatus === 'PAUSED' ? (
                      <>
                        <Pause className="w-4 h-4 text-amber-700 animate-pulse" />
                        <span className="text-amber-900 font-black">QUEUE PAUSED BY DOCTOR</span>
                      </>
                    ) : (
                      <>
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                        <span className="text-rose-700 font-black">DOCTOR IS CALLING YOUR TOKEN!</span>
                      </>
                    )}
                  </div>
                  <p className="text-[11px] text-amber-800">
                    {activeBooking.queueStatus === 'PAUSED'
                      ? 'The doctor has temporarily paused this queue. Your 2-minute arrival timer is frozen and will resume automatically when the doctor resumes the queue.'
                      : 'Proceed to the doctor consultation room immediately.'}
                  </p>
                  <CountdownBadge
                    callTime={activeBooking.actualCallTime}
                    isPaused={activeBooking.queueStatus === 'PAUSED'}
                    pausedAt={activeBooking.queueUpdatedAt}
                    onExpire={fetchBookings}
                  />
                  <p className="text-[10px] font-bold text-slate-500">
                    {activeBooking.queueStatus === 'PAUSED'
                      ? 'Your token will NOT be forfeited while the queue is paused.'
                      : 'Tokens are forfeited after 2 minutes if room entry is missed.'}
                  </p>
                </div>
              )}
              {activeBooking.status === 'SERVING' && (
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold text-center">
                  Consultation currently in progress.
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm mb-10 text-center">
          <Activity className="w-12 h-12 text-teal-500/50 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">No Active Queue Token</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            You currently have no waiting consultations. Search our multi-hospital network to book your next appointment token.
          </p>
          <div className="mt-4">
            <Link
              to="/hospitals"
              className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs shadow-md shadow-teal-600/20 transition"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Browse Hospitals</span>
            </Link>
          </div>
        </div>
      )}

      {/* Booking History Table */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Booking History</h2>
          <span className="text-xs text-slate-500">{bookings.length} total bookings</span>
        </div>

        {bookings.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">No previous bookings found.</div>
        ) : (
          <>
            {/* Mobile Booking Cards (Phones) */}
            <div className="block sm:hidden divide-y divide-slate-100">
              {bookings.map((b) => (
                <div key={b.id} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <span className="text-base font-black text-teal-700 bg-teal-50 px-2 py-0.5 rounded-lg border border-teal-200">
                        #{b.tokenNumber}
                      </span>
                      <span className="font-bold text-slate-900 text-sm">{b.hospitalName}</span>
                    </div>
                    <Badge status={b.status} />
                  </div>

                  <div className="text-xs text-slate-600">
                    <div>Doctor: <strong className="text-slate-800">{b.doctorName}</strong></div>
                    <div className="text-slate-500 mt-0.5">Department: {b.departmentName}</div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      Booked: {new Date(b.bookingTime).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-50">
                    <button
                      onClick={() => setSelectedQrBooking(b)}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-teal-200 bg-teal-50/60 hover:bg-teal-100 text-teal-800 font-bold text-xs transition"
                    >
                      <QrCode className="w-3.5 h-3.5 text-teal-600" />
                      <span>View QR Pass</span>
                    </button>
                    {b.status === 'WAITING' && (
                      <button
                        onClick={() => handleCancelBooking(b.id)}
                        className="text-rose-600 hover:text-rose-800 font-semibold text-xs px-2 py-1"
                      >
                        Cancel Token
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table View (Tablets & Desktops) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">Token</th>
                    <th className="py-3 px-4">Hospital</th>
                    <th className="py-3 px-4">Doctor</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Booked At</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-bold text-teal-700">#{b.tokenNumber}</td>
                      <td className="py-3 px-4 font-semibold text-slate-800">{b.hospitalName}</td>
                      <td className="py-3 px-4 text-slate-600">{b.doctorName}</td>
                      <td className="py-3 px-4 text-slate-500">{b.departmentName}</td>
                      <td className="py-3 px-4 text-slate-500">
                        {new Date(b.bookingTime).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-4">
                        <Badge status={b.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => setSelectedQrBooking(b)}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:border-teal-500 hover:text-teal-600 text-slate-600 font-semibold text-[11px] transition shadow-2xs"
                            title="View QR Code Pass"
                          >
                            <QrCode className="w-3.5 h-3.5 text-teal-600" />
                            <span>QR Pass</span>
                          </button>
                          {b.status === 'WAITING' && (
                            <button
                              onClick={() => handleCancelBooking(b.id)}
                              className="text-rose-600 hover:text-rose-800 font-semibold text-[11px] px-1 py-1"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      </>
      ) : (
        /* Medical History & Prescriptions Tab */
        <div className="space-y-8">
          {/* Summary Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-teal-50 text-teal-700 rounded-xl">
                  <Pill className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-2xl font-black text-slate-900">
                    {unifiedHistory?.prescriptions?.length || 0}
                  </div>
                  <div className="text-xs text-slate-500 font-medium">Prescriptions Recorded</div>
                </div>
              </div>
            </div>

            <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-2xl font-black text-slate-900">
                    {unifiedHistory?.prescriptions?.filter((p) => p.status === 'DISPENSED').length || 0}
                  </div>
                  <div className="text-xs text-slate-500 font-medium">Pharmacy Dispensed</div>
                </div>
              </div>
            </div>

            <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-purple-50 text-purple-700 rounded-xl">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-2xl font-black text-slate-900">
                    {unifiedHistory?.medicalReports?.length || 0}
                  </div>
                  <div className="text-xs text-slate-500 font-medium">Diagnostic Scans & Reports</div>
                </div>
              </div>
            </div>
          </div>

          {/* Prescriptions Section */}
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Prescription History & Active Medications</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Chronological list of all prescriptions issued by doctors across all hospitals
                </p>
              </div>
              <button
                type="button"
                onClick={fetchMedicalHistory}
                disabled={historyLoading}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
              >
                {historyLoading ? 'Refreshing...' : 'Refresh Records'}
              </button>
            </div>

            {historyLoading ? (
              <div className="p-12 text-center text-xs text-slate-400">
                <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                Loading medical history records...
              </div>
            ) : !unifiedHistory || unifiedHistory.prescriptions.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-xs">
                <Pill className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                No prescriptions on record yet. Prescriptions will appear here once doctors complete your consultations.
              </div>
            ) : (
              <div className="p-6 space-y-6">
                {unifiedHistory.prescriptions.map((prescription) => (
                  <div
                    key={prescription.id}
                    className="p-5 border border-slate-200/90 rounded-2xl shadow-xs bg-gradient-to-b from-white to-slate-50/50 space-y-4"
                  >
                    {/* Header: Hospital, Doctor, Date, Status */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-extrabold text-sm text-slate-900">{prescription.hospitalName}</span>
                          {prescription.hospitalCity && (
                            <span className="text-xs text-slate-400">({prescription.hospitalCity})</span>
                          )}
                          <span className="px-2 py-0.5 bg-teal-50 text-teal-800 text-[11px] font-bold rounded-md">
                            {prescription.departmentName}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 mt-1">
                          Consulting Doctor: <strong className="text-slate-800">{prescription.doctorName}</strong>
                          {prescription.doctorSpecialization && ` (${prescription.doctorSpecialization})`}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* Date Tag */}
                        <div className="flex items-center space-x-1.5 px-3 py-1 bg-slate-100 rounded-lg text-xs font-bold text-slate-700">
                          <Calendar className="w-3.5 h-3.5 text-teal-600" />
                          <span>
                            {new Date(prescription.prescribedAt).toLocaleDateString(undefined, {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        </div>

                        {/* Status Tag */}
                        <span
                          className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center space-x-1 ${
                            prescription.status === 'DISPENSED'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-100 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {prescription.status === 'DISPENSED' ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                              <span>Dispensed</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5 text-amber-700" />
                              <span>Ready for Pharmacy Pickup</span>
                            </>
                          )}
                        </span>

                        {/* Print / View Pass */}
                        <button
                          type="button"
                          onClick={() => setSelectedPrescriptionForPrint(prescription)}
                          className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs rounded-lg transition flex items-center space-x-1 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5 text-teal-600" />
                          <span>Print E-Rx</span>
                        </button>
                      </div>
                    </div>

                    {/* Diagnosis & Advice */}
                    {(prescription.diagnosis || prescription.clinicalNotes) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        {prescription.diagnosis && (
                          <div className="p-3 bg-teal-50/70 border border-teal-100 rounded-xl">
                            <span className="font-bold text-teal-900 block mb-0.5">Clinical Diagnosis:</span>
                            <span className="text-teal-800">{prescription.diagnosis}</span>
                          </div>
                        )}
                        {prescription.clinicalNotes && (
                          <div className="p-3 bg-slate-100/70 border border-slate-200 rounded-xl">
                            <span className="font-bold text-slate-800 block mb-0.5">Doctor's Advice:</span>
                            <span className="text-slate-700">{prescription.clinicalNotes}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Medicines Table */}
                    {prescription.medicines && prescription.medicines.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border border-slate-200 rounded-xl overflow-hidden">
                          <thead className="bg-slate-100/80 text-slate-600 uppercase tracking-wider font-semibold text-[11px]">
                            <tr>
                              <th className="py-2.5 px-3">Medicine</th>
                              <th className="py-2.5 px-3">Dosage</th>
                              <th className="py-2.5 px-3">Schedule</th>
                              <th className="py-2.5 px-3">Duration</th>
                              <th className="py-2.5 px-3">Instructions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {prescription.medicines.map((item, idx) => (
                              <tr key={idx} className="hover:bg-slate-50">
                                <td className="py-2.5 px-3 font-bold text-slate-900">{item.medicineName}</td>
                                <td className="py-2.5 px-3 text-slate-600">{item.dosage || '-'}</td>
                                <td className="py-2.5 px-3 font-semibold text-teal-700">{item.frequency || '-'}</td>
                                <td className="py-2.5 px-3 text-slate-600">{item.duration || '-'}</td>
                                <td className="py-2.5 px-3 text-slate-500 italic">{item.instructions || '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Pharmacy Dispense Note */}
                    {prescription.status === 'DISPENSED' && prescription.dispensedAt && (
                      <div className="text-[11px] text-emerald-800 bg-emerald-50/80 border border-emerald-100 p-2.5 rounded-xl flex items-center justify-between">
                        <span>
                          ✅ Dispensed by Hospital Pharmacy on {new Date(prescription.dispensedAt).toLocaleString()}
                          {prescription.dispensedByName && ` (Pharmacist: ${prescription.dispensedByName})`}
                        </span>
                        {prescription.pharmacistNotes && (
                          <span className="italic">"{prescription.pharmacistNotes}"</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Diagnostic Scans & Lab Reports Section */}
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Diagnostic Scans & Medical Reports</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  X-Rays, MRIs, CT Scans, and Blood Test reports uploaded by hospitals
                </p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 bg-teal-50 text-teal-800 rounded-lg">
                {unifiedHistory?.medicalReports?.length || 0} Reports
              </span>
            </div>

            {!unifiedHistory || unifiedHistory.medicalReports.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-xs">
                <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                No diagnostic scan reports uploaded yet. Reports uploaded by hospital diagnostic labs will appear here.
              </div>
            ) : (
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                {unifiedHistory.medicalReports.map((report) => (
                  <div
                    key={report.id}
                    className="p-4 border border-slate-200 rounded-2xl shadow-xs bg-slate-50/50 space-y-3 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-teal-100 text-teal-800 rounded">
                            {report.reportType}
                          </span>
                          <h4 className="font-extrabold text-sm text-slate-900 mt-1">{report.reportTitle}</h4>
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                          {new Date(report.reportDate).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 mt-1">
                        Hospital: <strong className="text-slate-800">{report.hospitalName}</strong>
                      </div>

                      {report.clinicalFindings && (
                        <p className="mt-2 text-xs text-slate-700 bg-white p-2.5 rounded-xl border border-slate-200">
                          <span className="font-bold text-slate-800">Findings: </span>
                          {report.clinicalFindings}
                        </p>
                      )}
                    </div>

                    {report.fileBase64 && (
                      <div className="pt-2 border-t border-slate-200 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            const win = window.open();
                            if (win) {
                              win.document.write(
                                `<html><head><title>${report.reportTitle}</title></head><body style="margin:0;display:flex;justify-content:center;align-items:center;background:#0f172a;"><img src="${report.fileBase64}" style="max-width:95vw;max-height:95vh;object-fit:contain;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,0.6);" /></body></html>`
                              );
                            }
                          }}
                          className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-bold text-xs rounded-xl shadow-xs transition flex items-center space-x-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-teal-600" />
                          <span>View Document</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Digital QR Token Pass Modal */}
      <Modal
        isOpen={!!selectedQrBooking}
        onClose={() => setSelectedQrBooking(null)}
        title="Digital E-Token Pass"
      >
        {selectedQrBooking && (
          <div className="text-center py-2 space-y-4">
            <div className="p-5 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col items-center justify-center space-y-3">
              <div className="p-3 bg-white rounded-2xl shadow-sm border border-slate-200">
                <QRCodeSVG
                  value={JSON.stringify({
                    bookingId: selectedQrBooking.id,
                    tokenNumber: selectedQrBooking.tokenNumber,
                  })}
                  size={210}
                  level="M"
                  includeMargin={true}
                />
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Queue Token</span>
                <div className="text-5xl font-black text-teal-600">#{selectedQrBooking.tokenNumber}</div>
              </div>

              <Badge status={selectedQrBooking.status} />

              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/60 text-amber-800 text-[11px] leading-tight max-w-xs mx-auto">
                📱 <strong>Camera Tip:</strong> Set phone screen brightness to ~70% and hold steady 15–25 cm (6–10 in) in front of the laptop camera.
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl text-left text-xs space-y-2 border border-slate-200">
              <div className="flex justify-between">
                <span className="text-slate-500">Patient Name:</span>
                <span className="font-semibold text-slate-800">{user?.fullName || selectedQrBooking.patientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Hospital:</span>
                <span className="font-semibold text-slate-800">{selectedQrBooking.hospitalName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Doctor:</span>
                <span className="font-semibold text-slate-800">{selectedQrBooking.doctorName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Department:</span>
                <span className="font-semibold text-slate-800">{selectedQrBooking.departmentName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Booking ID:</span>
                <span className="font-mono text-[10px] text-slate-600 truncate max-w-[200px]">{selectedQrBooking.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Booked At:</span>
                <span className="text-slate-700">{new Date(selectedQrBooking.bookingTime).toLocaleString()}</span>
              </div>
            </div>

            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center justify-center space-x-1.5 transition"
              >
                <Printer className="w-4 h-4 text-slate-500" />
                <span>Print Pass</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedQrBooking(null)}
                className="flex-1 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs transition shadow-md shadow-teal-600/20 flex items-center justify-center space-x-1.5 cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
                <span>Close</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
      {/* Official Digital E-Prescription Printable Modal */}
      <Modal
        isOpen={!!selectedPrescriptionForPrint}
        onClose={() => setSelectedPrescriptionForPrint(null)}
        title="Official Digital E-Prescription"
      >
        {selectedPrescriptionForPrint && (
          <div className="space-y-4 text-xs">
            {/* Printable Prescription Card */}
            <div className="p-6 bg-white border border-slate-300 rounded-2xl shadow-sm space-y-4 print:p-0 print:border-none">
              {/* Hospital Letterhead Header */}
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
                <div>
                  <h2 className="text-lg font-black text-slate-900 tracking-tight">
                    {selectedPrescriptionForPrint.hospitalName}
                  </h2>
                  <p className="text-[11px] text-slate-600">
                    Department of {selectedPrescriptionForPrint.departmentName}
                    {selectedPrescriptionForPrint.hospitalCity && ` • ${selectedPrescriptionForPrint.hospitalCity}`}
                  </p>
                  <div className="mt-1 text-[11px] font-bold text-teal-800">
                    Consulting Doctor: {selectedPrescriptionForPrint.doctorName}
                    {selectedPrescriptionForPrint.doctorSpecialization && ` (${selectedPrescriptionForPrint.doctorSpecialization})`}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-2xl font-black text-teal-600">
                    Token #{selectedPrescriptionForPrint.tokenNumber}
                  </div>
                  <div className="text-[11px] text-slate-500 font-semibold">
                    Date: {new Date(selectedPrescriptionForPrint.prescribedAt).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </div>
                </div>
              </div>

              {/* Patient Information Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 bg-slate-50 rounded-xl text-[11px]">
                <div>
                  <span className="text-slate-500 block">Patient Name:</span>
                  <strong className="text-slate-900">{selectedPrescriptionForPrint.patientName}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Contact Phone:</span>
                  <strong className="text-slate-900">{selectedPrescriptionForPrint.patientPhone || 'N/A'}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Rx Status:</span>
                  <strong className={selectedPrescriptionForPrint.status === 'DISPENSED' ? 'text-emerald-700' : 'text-amber-700'}>
                    {selectedPrescriptionForPrint.status}
                  </strong>
                </div>
              </div>

              {/* Clinical Diagnosis */}
              {selectedPrescriptionForPrint.diagnosis && (
                <div className="p-3 bg-teal-50/60 border border-teal-200/80 rounded-xl">
                  <span className="font-bold text-teal-900 text-xs block mb-0.5">Clinical Diagnosis:</span>
                  <span className="text-slate-800">{selectedPrescriptionForPrint.diagnosis}</span>
                </div>
              )}

              {/* Rx Medicines List */}
              <div className="space-y-2">
                <div className="text-sm font-black text-slate-900 flex items-center space-x-1.5">
                  <span className="text-teal-700 font-serif italic text-base">Rx</span>
                  <span className="text-xs uppercase tracking-wider text-slate-600">Prescribed Medications</span>
                </div>

                <table className="w-full text-left text-xs border border-slate-200 rounded-xl overflow-hidden">
                  <thead className="bg-slate-100 text-slate-700 font-semibold text-[11px]">
                    <tr>
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">Medicine & Strength</th>
                      <th className="py-2 px-3">Dosage</th>
                      <th className="py-2 px-3">Schedule</th>
                      <th className="py-2 px-3">Duration</th>
                      <th className="py-2 px-3">Instructions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedPrescriptionForPrint.medicines?.map((m, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="py-2 px-3 text-slate-400 font-bold">{i + 1}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{m.medicineName}</td>
                        <td className="py-2 px-3 text-slate-700">{m.dosage || '-'}</td>
                        <td className="py-2 px-3 font-semibold text-teal-700">{m.frequency || '-'}</td>
                        <td className="py-2 px-3 text-slate-700">{m.duration || '-'}</td>
                        <td className="py-2 px-3 text-slate-600 italic">{m.instructions || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Advice */}
              {selectedPrescriptionForPrint.clinicalNotes && (
                <div className="text-xs text-slate-700 p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <strong className="text-slate-900 block mb-0.5">Doctor's Advice:</strong>
                  {selectedPrescriptionForPrint.clinicalNotes}
                </div>
              )}

              {/* Pharmacy QR & Verification Footer */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <QRCodeSVG
                    value={JSON.stringify({
                      prescriptionId: selectedPrescriptionForPrint.id,
                      hospitalId: selectedPrescriptionForPrint.hospitalId,
                      tokenNumber: selectedPrescriptionForPrint.tokenNumber,
                    })}
                    size={72}
                    level="M"
                    includeMargin={false}
                  />
                  <div className="text-[10px] text-slate-500">
                    <span className="font-bold text-slate-700 block">Pharmacy Scan QR Code</span>
                    Show this QR or Token #{selectedPrescriptionForPrint.tokenNumber} to the hospital pharmacy to dispense medicines.
                  </div>
                </div>

                <div className="text-right text-[11px] text-slate-600">
                  <div className="border-t border-slate-400 w-36 mb-1" />
                  <span>Authorized Doctor Signature</span>
                </div>
              </div>
            </div>

            {/* Modal Buttons */}
            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center justify-center space-x-1.5 transition cursor-pointer"
              >
                <Printer className="w-4 h-4 text-teal-600" />
                <span>Print Official Prescription</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedPrescriptionForPrint(null)}
                className="flex-1 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs transition shadow-md shadow-teal-600/20 flex items-center justify-center space-x-1.5 cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
                <span>Close</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
