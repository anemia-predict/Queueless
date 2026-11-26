import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { getSignalRConnection, startSignalR } from '../../services/signalr';
import { QueueSession, Booking, PrescriptionItem, PatientUnifiedHistory } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { Badge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { QRCameraScanner } from '../../components/QRCameraScanner';
import {
  Stethoscope,
  Users,
  Play,
  CheckCircle2,
  UserX,
  Pause,
  PlayCircle,
  Clock,
  FileText,
  AlertCircle,
  PhoneCall,
  Building,
  QrCode,
  Pill,
  Plus,
  Trash2,
  History,
  FileCheck,
  Eye,
  Download,
  Calendar,
  Sparkles,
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
    if (isPaused) return; // Completely freeze the countdown timer when queue is paused!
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
      <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
        <Pause className="w-3.5 h-3.5 text-amber-700 animate-pulse" />
        <span>⏸️ Paused ({timeFormatted} left)</span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
      secondsLeft < 30 ? 'bg-rose-100 text-rose-700 animate-pulse' : 'bg-amber-100 text-amber-800'
    }`}>
      <Clock className="w-3.5 h-3.5" />
      <span>{secondsLeft <= 0 ? 'Timeout (Forfeited)' : `${timeFormatted} to enter room`}</span>
    </span>
  );
};

export const DoctorDashboard: React.FC = () => {
  const { user } = useAuth();
  const [queues, setQueues] = useState<QueueSession[]>([]);
  const [selectedQueue, setSelectedQueue] = useState<QueueSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [doctorScanModalOpen, setDoctorScanModalOpen] = useState(false);
  const [consultationNotes, setConsultationNotes] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [prescriptionMedicines, setPrescriptionMedicines] = useState<PrescriptionItem[]>([
    { medicineName: '', dosage: '1 tablet', frequency: '1-0-1 (Twice daily)', duration: '5 days', instructions: 'After food' }
  ]);
  const [activeServingBooking, setActiveServingBooking] = useState<Booking | null>(null);

  // Cross-Hospital Medical History Viewer
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [viewingHistory, setViewingHistory] = useState<PatientUnifiedHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const handleViewPatientHistory = async (patientUserId: string) => {
    setHistoryLoading(true);
    setHistoryModalOpen(true);
    try {
      const history = await api.getPatientUnifiedHistory(patientUserId);
      setViewingHistory(history);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to load patient medical history.');
      setHistoryModalOpen(false);
    } finally {
      setHistoryLoading(false);
    }
  };

  const addMedicineRow = () => {
    setPrescriptionMedicines((prev) => [
      ...prev,
      { medicineName: '', dosage: '1 tablet', frequency: '1-0-1 (Twice daily)', duration: '5 days', instructions: 'After food' }
    ]);
  };

  const removeMedicineRow = (index: number) => {
    setPrescriptionMedicines((prev) => prev.filter((_, i) => i !== index));
  };

  const updateMedicineRow = (index: number, field: keyof PrescriptionItem, value: string) => {
    setPrescriptionMedicines((prev) =>
      prev.map((med, i) => (i === index ? { ...med, [field]: value } : med))
    );
  };

  const handleDoctorRoomCameraScan = async (decodedText: string) => {
    try {
      const verify = await api.verifyBooking(decodedText);
      const res = await api.roomCheckIn(verify.id);
      alert(res.message || `Patient ${verify.patientName} (Token #${verify.tokenNumber}) admitted into consultation room!`);
      setDoctorScanModalOpen(false);
      await fetchQueues();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Error admitting patient via QR.');
    }
  };

  const fetchQueues = async () => {
    try {
      const data = await api.getQueues();
      setQueues(data);
      if (data.length > 0) {
        const current = selectedQueue ? data.find((q) => q.id === selectedQueue.id) || data[0] : data[0];
        setSelectedQueue(current);
        setActiveServingBooking(current.currentServingBooking || null);
      }
    } catch (err) {
      console.error('Failed to load queues:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueues();

    let conn: any;
    const handleLiveUpdate = () => {
      fetchQueues();
    };

    startSignalR().then((c) => {
      conn = c;
      conn.on('QueueUpdated', handleLiveUpdate);
      conn.on('TokenCalled', handleLiveUpdate);
      conn.on('ConsultationStarted', handleLiveUpdate);
      conn.on('ConsultationCompleted', handleLiveUpdate);
      conn.on('PrescriptionIssued', handleLiveUpdate);
      if (selectedQueue?.id) {
        conn.invoke('JoinQueueSession', selectedQueue.id).catch(() => {});
      }
    });

    // 5-second auto-heartbeat so the UI is continuously synchronized in real-time
    const heartbeat = setInterval(() => {
      fetchQueues();
    }, 5000);

    return () => {
      clearInterval(heartbeat);
      if (conn) {
        conn.off('QueueUpdated', handleLiveUpdate);
        conn.off('TokenCalled', handleLiveUpdate);
        conn.off('ConsultationStarted', handleLiveUpdate);
        conn.off('ConsultationCompleted', handleLiveUpdate);
        conn.off('PrescriptionIssued', handleLiveUpdate);
      }
    };
  }, []);

  // When doctor selects or switches active queue session, dynamically join that session's SignalR channel
  useEffect(() => {
    if (!selectedQueue?.id) return;
    let active = true;
    startSignalR().then((conn) => {
      if (!active) return;
      conn.invoke('JoinQueueSession', selectedQueue.id).catch(() => {});
    });
    return () => {
      active = false;
      const conn = getSignalRConnection();
      if (conn && conn.state === 'Connected') {
        conn.invoke('LeaveQueueSession', selectedQueue.id).catch(() => {});
      }
    };
  }, [selectedQueue?.id]);

  const handleCallNext = async () => {
    if (!selectedQueue) return;
    setActionLoading(true);
    try {
      const res = await api.callNext(selectedQueue.id);
      if (!res.success) {
        alert(res.message);
      }
      await fetchQueues();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Error calling next patient.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStartConsultation = async (bookingId: string) => {
    setActionLoading(true);
    try {
      await api.startConsultation(bookingId);
      await fetchQueues();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Error starting consultation.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenCompleteModal = (booking: Booking) => {
    if (booking.status === 'COMPLETED' || booking.status === 'NO_SHOW' || booking.status === 'CANCELLED') {
      alert(`Cannot prescribe: Token #${booking.tokenNumber} is marked as ${booking.status}. Prescriptions cannot be issued for completed or no-show tokens.`);
      return;
    }
    setActiveServingBooking(booking);
    setConsultationNotes('');
    setDiagnosis('');
    setPrescriptionMedicines([
      { medicineName: '', dosage: '1 tablet', frequency: '1-0-1 (Twice daily)', duration: '5 days', instructions: 'After food' }
    ]);
    setCompleteModalOpen(true);
  };

  const handleConfirmComplete = async () => {
    if (!activeServingBooking) return;
    const completedToken = activeServingBooking.tokenNumber;
    setActionLoading(true);
    try {
      // 1. Complete consultation timing in queue service
      await api.completeConsultation(activeServingBooking.id, consultationNotes || diagnosis || 'Consultation completed');

      // 2. If prescription or diagnosis is entered, generate the formal digital prescription
      const validMedicines = prescriptionMedicines.filter((m) => m.medicineName.trim().length > 0);
      if (diagnosis.trim() || validMedicines.length > 0) {
        await api.createPrescription({
          bookingId: activeServingBooking.id,
          diagnosis: diagnosis.trim() || 'General Consultation',
          clinicalNotes: consultationNotes.trim(),
          medicines: validMedicines,
        });
      }

      setCompleteModalOpen(false);
      setActiveServingBooking(null);
      await fetchQueues();
      alert(`Consultation for Token #${completedToken} completed and prescription issued successfully!`);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Error completing consultation.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkNoShow = async (bookingId: string) => {
    if (!confirm('Mark this patient as NO_SHOW?')) return;
    setActionLoading(true);
    try {
      await api.markNoShow(bookingId);
      await fetchQueues();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Error marking no-show.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRoomCheckIn = async (bookingId: string) => {
    setActionLoading(true);
    try {
      const res = await api.roomCheckIn(bookingId);
      alert(res.message || 'Patient successfully admitted into consultation room!');
      await fetchQueues();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Error admitting patient.');
      await fetchQueues();
    } finally {
      setActionLoading(false);
    }
  };

  const handleForfeitExpired = async () => {
    if (!selectedQueue) return;
    try {
      await api.forfeitExpiredTokens(selectedQueue.id);
      await fetchQueues();
    } catch (err) {
      console.error('Failed to auto-forfeit expired tokens:', err);
    }
  };

  const handleTogglePause = async () => {
    if (!selectedQueue) return;
    setActionLoading(true);
    try {
      if (selectedQueue.status === 'PAUSED') {
        await api.resumeQueue(selectedQueue.id);
      } else {
        await api.pauseQueue(selectedQueue.id);
      }
      await fetchQueues();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Error updating queue status.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <div className="w-10 h-10 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm text-slate-500">Loading doctor console...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Doctor Queue Console
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Doctor: <span className="font-semibold text-slate-700">{user?.fullName}</span> | All consultations are recorded to train the hospital ML prediction model.
          </p>
        </div>

        {selectedQueue && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setDoctorScanModalOpen(true)}
              className="flex-1 sm:flex-initial px-3.5 sm:px-4 py-2 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white flex items-center justify-center space-x-1.5 transition shadow-sm cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>Scan Door QR</span>
            </button>

            <button
              onClick={handleTogglePause}
              disabled={actionLoading}
              className={`flex-1 sm:flex-initial px-3.5 sm:px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1.5 transition cursor-pointer ${
                selectedQueue.status === 'PAUSED'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200'
              }`}
            >
              {selectedQueue.status === 'PAUSED' ? (
                <>
                  <PlayCircle className="w-4 h-4" />
                  <span>Resume Queue</span>
                </>
              ) : (
                <>
                  <Pause className="w-4 h-4" />
                  <span>Pause Queue</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {queues.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center">
          <Stethoscope className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">No Queue Sessions Found</h3>
          <p className="text-xs text-slate-500 mt-1">Hospital administrator can open a queue session from the management dashboard.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Active Serving Banner & Operations (Left 2 cols) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Live Serving Banner */}
            {(() => {
              const activeConsultation = selectedQueue?.currentServingBooking;
              const activeCalledPatient = selectedQueue?.waitingBookings?.find(b => b.status === 'CALLED');
              const isQueuePaused = selectedQueue?.status === 'PAUSED';

              return (
                <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(15,23,42,0.35)] border border-slate-700/60 relative overflow-hidden transition-all duration-300 hover:shadow-[0_25px_60px_rgba(13,148,136,0.2)]">
                  {/* Top 3D accent glow */}
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-teal-400 via-emerald-300 to-teal-500" />
                  <div className="flex items-center justify-between pb-4 sm:pb-6 border-b border-slate-700">
                    <div className="flex items-center space-x-2">
                      <span className={`w-3 h-3 rounded-full ${isQueuePaused ? 'bg-amber-400' : 'bg-teal-400 animate-ping'}`} />
                      <span className="text-xs font-bold text-teal-400 uppercase tracking-wider">
                        {isQueuePaused
                          ? 'Queue Paused'
                          : activeConsultation
                          ? 'Currently Serving'
                          : activeCalledPatient
                          ? 'Active Called Token (Awaiting Entry)'
                          : 'Queue Active'}
                      </span>
                    </div>
                    <Badge status={selectedQueue?.status || 'OPEN'} />
                  </div>

                  <div className="mt-5 sm:mt-6 grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6 items-center">
                    <div>
                      <span className="text-xs font-medium text-slate-400 uppercase">
                        {activeConsultation
                          ? 'Serving Token'
                          : activeCalledPatient
                          ? 'Called Token (Awaiting Entry)'
                          : selectedQueue?.currentTokenNumber && selectedQueue.currentTokenNumber > 0
                          ? 'Active Token Number'
                          : selectedQueue?.waitingBookings?.length
                          ? 'Next Token in Line'
                          : 'Active Token'}
                      </span>
                      <div className="text-4xl sm:text-6xl font-black text-teal-400 tracking-tight mt-1">
                        {activeConsultation
                          ? `#${activeConsultation.tokenNumber}`
                          : activeCalledPatient
                          ? `#${activeCalledPatient.tokenNumber}`
                          : selectedQueue?.currentTokenNumber && selectedQueue.currentTokenNumber > 0
                          ? `#${selectedQueue.currentTokenNumber}`
                          : selectedQueue?.waitingBookings?.length
                          ? `#${selectedQueue.waitingBookings[0].tokenNumber}`
                          : 'None'}
                      </div>
                      <div className="text-sm font-semibold text-slate-200 mt-2">
                        {activeConsultation
                          ? activeConsultation.patientName
                          : activeCalledPatient
                          ? `${activeCalledPatient.patientName} (Awaiting Room Entry)`
                          : selectedQueue?.currentTokenNumber && selectedQueue.currentTokenNumber > 0
                          ? `Token #${selectedQueue.currentTokenNumber} • Ready for Next Patient`
                          : selectedQueue?.waitingBookings?.length
                          ? `Next: ${selectedQueue.waitingBookings[0].patientName}`
                          : 'No active consultation'}
                      </div>
                      {activeCalledPatient && (
                        <div className="mt-3">
                          <CountdownBadge
                            callTime={activeCalledPatient.actualCallTime}
                            isPaused={isQueuePaused}
                            pausedAt={selectedQueue?.updatedAt}
                            onExpire={handleForfeitExpired}
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-3">
                      {activeConsultation ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleViewPatientHistory(activeConsultation.patientUserId)}
                            className="w-full py-2.5 px-4 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-teal-300 font-bold text-xs border border-teal-500/30 transition flex items-center justify-center space-x-2 cursor-pointer shadow-sm"
                          >
                            <History className="w-4 h-4 text-teal-400" />
                            <span>View Patient Medical History & Scans</span>
                          </button>
                          <button
                            onClick={() => handleOpenCompleteModal(activeConsultation)}
                            disabled={actionLoading}
                            className="w-full py-3.5 px-4 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-900 font-bold text-xs shadow-lg shadow-teal-500/20 transition flex items-center justify-center space-x-2 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Complete & Issue Prescription</span>
                          </button>
                        </>
                      ) : activeCalledPatient ? (
                        <div className="flex flex-col gap-2">
                          <button
                            type="button"
                            onClick={() => handleViewPatientHistory(activeCalledPatient.patientUserId)}
                            className="w-full py-2 px-3 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 font-medium text-xs border border-slate-700 transition flex items-center justify-center space-x-1.5"
                          >
                            <History className="w-3.5 h-3.5 text-teal-400" />
                            <span>Pre-View Medical History</span>
                          </button>
                          <button
                            onClick={() => handleRoomCheckIn(activeCalledPatient.id)}
                            disabled={actionLoading}
                            className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-900 font-bold text-xs shadow-lg shadow-emerald-500/20 transition flex items-center justify-center space-x-2"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Admit Patient #{activeCalledPatient.tokenNumber} & Start</span>
                          </button>
                          <button
                            onClick={() => handleMarkNoShow(activeCalledPatient.id)}
                            disabled={actionLoading}
                            className="w-full py-2 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-semibold text-xs transition"
                          >
                            Forfeit / Mark No-Show
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={handleCallNext}
                          disabled={actionLoading || isQueuePaused}
                          className="w-full py-3.5 px-4 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-900 font-bold text-xs shadow-lg shadow-teal-500/20 transition flex items-center justify-center space-x-2 disabled:opacity-50"
                        >
                          <PhoneCall className="w-4 h-4" />
                          <span>CALL NEXT PATIENT</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Waiting Queue Table */}
            <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Waiting & Called Queue</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Patients queued for this session in token order</p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 bg-teal-50 text-teal-800 rounded-lg">
                  {selectedQueue?.waitingBookings.length || 0} waiting
                </span>
              </div>

              {!selectedQueue || selectedQueue.waitingBookings.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">No patients currently waiting in queue.</div>
              ) : (
                <>
                  {/* Mobile Card List View (Phones) */}
                  <div className="block sm:hidden divide-y divide-slate-100">
                    {selectedQueue.waitingBookings.map((b) => (
                      <div key={b.id} className="p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <span className="text-base font-black text-teal-700 bg-teal-50 px-2 py-0.5 rounded-lg border border-teal-200">
                              #{b.tokenNumber}
                            </span>
                            <span className="font-bold text-slate-900 text-sm">{b.patientName}</span>
                          </div>
                          <Badge status={b.status} />
                        </div>

                        {b.status === 'CALLED' && (
                          <div className="pt-1">
                            <CountdownBadge
                              callTime={b.actualCallTime}
                              isPaused={selectedQueue?.status === 'PAUSED'}
                              pausedAt={selectedQueue?.updatedAt}
                              onExpire={handleForfeitExpired}
                            />
                          </div>
                        )}

                        <div className="flex flex-wrap gap-2 text-[11px] pt-1">
                          <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md font-semibold ${
                            b.isBuildingCheckedIn ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${b.isBuildingCheckedIn ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                            <span>{b.isBuildingCheckedIn ? 'Building In' : 'Building Pending'}</span>
                          </span>
                          <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md font-semibold ${
                            b.isDoctorRoomCheckedIn ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-500'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${b.isDoctorRoomCheckedIn ? 'bg-teal-500' : 'bg-slate-300'}`} />
                            <span>{b.isDoctorRoomCheckedIn ? 'In Room' : 'Room Pending'}</span>
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleViewPatientHistory(b.patientUserId)}
                            className="py-2 px-3 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-700 font-bold text-xs transition flex items-center justify-center space-x-1"
                          >
                            <History className="w-3.5 h-3.5" />
                            <span>History</span>
                          </button>

                          {b.status === 'CALLED' ? (
                            <button
                              onClick={() => handleRoomCheckIn(b.id)}
                              disabled={actionLoading}
                              className="py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition shadow-xs flex items-center justify-center"
                            >
                              Admit & Start
                            </button>
                          ) : (
                            <button
                              onClick={handleCallNext}
                              disabled={actionLoading}
                              className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition flex items-center justify-center"
                            >
                              Call Patient
                            </button>
                          )}

                          <button
                            onClick={() => handleMarkNoShow(b.id)}
                            disabled={actionLoading}
                            className="col-span-2 py-1.5 px-3 rounded-xl text-rose-600 hover:bg-rose-50 font-semibold text-xs transition border border-rose-200"
                          >
                            Forfeit / Mark No-Show
                          </button>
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
                          <th className="py-3 px-4">Patient Name</th>
                          <th className="py-3 px-4">Status & 2-Min Timer</th>
                          <th className="py-3 px-4">Check-In Stages</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedQueue.waitingBookings.map((b) => (
                          <tr key={b.id} className="hover:bg-slate-50 transition">
                            <td className="py-3 px-4 font-bold text-teal-700">#{b.tokenNumber}</td>
                            <td className="py-3 px-4 font-semibold text-slate-800">{b.patientName}</td>
                            <td className="py-3 px-4 space-y-1">
                              <div><Badge status={b.status} /></div>
                              {b.status === 'CALLED' && (
                                <div>
                                  <CountdownBadge
                                    callTime={b.actualCallTime}
                                    isPaused={selectedQueue?.status === 'PAUSED'}
                                    pausedAt={selectedQueue?.updatedAt}
                                    onExpire={handleForfeitExpired}
                                  />
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 space-y-1">
                              <div className="flex items-center space-x-1.5 text-[11px]">
                                <span className={`w-2 h-2 rounded-full ${b.isBuildingCheckedIn ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                                <span className={b.isBuildingCheckedIn ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                                  {b.isBuildingCheckedIn ? '1. Building In' : '1. Building Pending'}
                                </span>
                              </div>
                              <div className="flex items-center space-x-1.5 text-[11px]">
                                <span className={`w-2 h-2 rounded-full ${b.isDoctorRoomCheckedIn ? 'bg-teal-500' : 'bg-slate-300'}`} />
                                <span className={b.isDoctorRoomCheckedIn ? 'text-teal-700 font-semibold' : 'text-slate-400'}>
                                  {b.isDoctorRoomCheckedIn ? '2. In Room' : '2. Room Pending'}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right space-x-1.5">
                              <button
                                type="button"
                                onClick={() => handleViewPatientHistory(b.patientUserId)}
                                className="px-2 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 font-semibold text-[11px] transition inline-flex items-center space-x-1"
                                title="View Patient Medical History & Past Prescriptions across all hospitals"
                              >
                                <History className="w-3 h-3" />
                                <span>History</span>
                              </button>
                              {b.status === 'CALLED' ? (
                                <button
                                  onClick={() => handleRoomCheckIn(b.id)}
                                  disabled={actionLoading}
                                  className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold text-[11px] transition shadow-xs"
                                  title="Verify patient is entering room and start consultation"
                                >
                                  Admit & Start
                                </button>
                              ) : (
                                <button
                                  onClick={handleCallNext}
                                  disabled={actionLoading}
                                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] transition"
                                >
                                  Call Patient
                                </button>
                              )}

                              <button
                                onClick={() => handleMarkNoShow(b.id)}
                                disabled={actionLoading}
                                className="px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 font-semibold text-[11px] transition"
                              >
                                Forfeit / No-Show
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Sessions & Stats Sidebar */}
          <div className="space-y-6">
            <h3 className="font-bold text-slate-900 text-base">Select Session</h3>
            <div className="space-y-2">
              {queues.map((q) => (
                <div
                  key={q.id}
                  onClick={() => {
                    setSelectedQueue(q);
                    setActiveServingBooking(q.currentServingBooking || null);
                  }}
                  className={`p-4 rounded-2xl border cursor-pointer transition ${
                    selectedQueue?.id === q.id
                      ? 'bg-teal-50/60 border-teal-500 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs">{q.departmentName}</span>
                    <Badge status={q.status} />
                  </div>
                  <div className="text-xs text-slate-500 mt-1">{q.doctorName}</div>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{q.waitingCount} waiting</span>
                    <span>{q.completedCount} completed</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Complete Consultation & Prescription Modal */}
      <Modal
        isOpen={completeModalOpen}
        onClose={() => setCompleteModalOpen(false)}
        title={`Complete Consultation & Issue E-Prescription – Token #${activeServingBooking?.tokenNumber}`}
      >
        <div className="space-y-5 max-h-[78vh] overflow-y-auto pr-1">
          {/* Patient Quick Info */}
          <div className="p-3.5 bg-gradient-to-r from-teal-50 to-emerald-50 border border-teal-200 rounded-2xl flex items-center justify-between text-xs">
            <div>
              <span className="text-[11px] font-bold text-teal-800 uppercase tracking-wide">Patient</span>
              <div className="font-extrabold text-slate-900 text-sm">
                Token #{activeServingBooking?.tokenNumber} – {activeServingBooking?.patientName}
              </div>
            </div>
            <span className="px-2.5 py-1 bg-teal-100 text-teal-900 font-bold rounded-lg text-xs">
              {activeServingBooking?.departmentName}
            </span>
          </div>

          {/* Diagnosis */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Diagnosis / Clinical Condition</label>
            <input
              type="text"
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              placeholder="e.g., Acute Upper Respiratory Infection, Type 2 Diabetes, Migraine..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-teal-500 font-medium"
            />
            {/* Quick Diagnosis Pills */}
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {['Fever & Viral URI', 'Acute Bronchitis', 'Hypertension Follow-up', 'Gastritis / Dyspepsia', 'Allergic Rhinitis'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setDiagnosis(tag)}
                  className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-[10px] text-slate-600 transition"
                >
                  +{tag}
                </button>
              ))}
            </div>
          </div>

          {/* Clinical Advice / Notes */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Clinical Advice / Notes (Optional)</label>
            <textarea
              rows={2}
              value={consultationNotes}
              onChange={(e) => setConsultationNotes(e.target.value)}
              placeholder="Dietary instructions, lifestyle advice, precautions, follow-up after 5 days..."
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
            />
          </div>

          {/* Medicines Prescription Builder */}
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Pill className="w-4 h-4 text-teal-600" />
                <span className="font-bold text-xs text-slate-900 uppercase tracking-wide">
                  Prescription Medicines ({prescriptionMedicines.filter((m) => m.medicineName.trim()).length} added)
                </span>
              </div>
              <button
                type="button"
                onClick={addMedicineRow}
                className="px-2.5 py-1 text-[11px] font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition flex items-center space-x-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Medicine</span>
              </button>
            </div>

            {/* Quick Preset Buttons */}
            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
              <span className="text-slate-400 font-semibold">Quick Add:</span>
              {[
                { name: 'Paracetamol 650mg', dose: '1 tab', freq: '1-0-1 (SOS)', dur: '3 days', inst: 'After meals' },
                { name: 'Amoxicillin 500mg', dose: '1 cap', freq: '1-0-1 (Twice daily)', dur: '5 days', inst: 'After meals' },
                { name: 'Pantoprazole 40mg', dose: '1 tab', freq: '1-0-0 (Morning)', dur: '7 days', inst: 'Before breakfast' },
                { name: 'Cetirizine 10mg', dose: '1 tab', freq: '0-0-1 (Night)', dur: '5 days', inst: 'At bedtime' },
              ].map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    setPrescriptionMedicines((prev) => [
                      ...prev.filter((m) => m.medicineName.trim().length > 0),
                      { medicineName: preset.name, dosage: preset.dose, frequency: preset.freq, duration: preset.dur, instructions: preset.inst }
                    ]);
                  }}
                  className="px-2 py-0.5 rounded bg-slate-100 hover:bg-teal-100 hover:text-teal-800 text-slate-700 font-medium transition cursor-pointer"
                >
                  +{preset.name}
                </button>
              ))}
            </div>

            {/* Medicine Rows */}
            <div className="space-y-2.5">
              {prescriptionMedicines.map((med, idx) => (
                <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 relative">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500 uppercase">Item #{idx + 1}</span>
                    {prescriptionMedicines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeMedicineRow(idx)}
                        className="text-rose-500 hover:text-rose-700 p-1 rounded transition cursor-pointer"
                        title="Remove medicine"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Medicine Name</label>
                      <input
                        type="text"
                        value={med.medicineName}
                        onChange={(e) => updateMedicineRow(idx, 'medicineName', e.target.value)}
                        placeholder="e.g. Paracetamol 650mg"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-teal-500 font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Dosage</label>
                      <input
                        type="text"
                        value={med.dosage}
                        onChange={(e) => updateMedicineRow(idx, 'dosage', e.target.value)}
                        placeholder="e.g. 1 tablet / 5ml"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-teal-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Frequency</label>
                      <input
                        type="text"
                        value={med.frequency}
                        onChange={(e) => updateMedicineRow(idx, 'frequency', e.target.value)}
                        placeholder="e.g. 1-0-1"
                        className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-teal-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Duration</label>
                      <input
                        type="text"
                        value={med.duration}
                        onChange={(e) => updateMedicineRow(idx, 'duration', e.target.value)}
                        placeholder="e.g. 5 days"
                        className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-teal-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Instructions</label>
                      <input
                        type="text"
                        value={med.instructions}
                        onChange={(e) => updateMedicineRow(idx, 'instructions', e.target.value)}
                        placeholder="e.g. After food"
                        className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-teal-500"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Modal Actions */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">
              Prescription will be instantly synced to patient history & pharmacy scanner.
            </span>
            <div className="flex space-x-2">
              <button
                type="button"
                onClick={() => setCompleteModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleConfirmComplete}
                className="px-5 py-2 text-xs font-bold text-slate-900 bg-teal-400 hover:bg-teal-300 rounded-xl shadow-md shadow-teal-500/20 transition disabled:opacity-50 flex items-center space-x-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-slate-900" />
                <span>{actionLoading ? 'Saving...' : 'Complete & Issue E-Prescription'}</span>
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Unified Cross-Hospital Medical History Modal */}
      <Modal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        title={
          viewingHistory
            ? `Medical History – ${viewingHistory.patientName}`
            : 'Loading Patient Medical History...'
        }
      >
        <div className="space-y-4 max-h-[78vh] overflow-y-auto pr-1">
          {historyLoading ? (
            <div className="p-8 text-center text-xs text-slate-500">
              <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              Loading cross-hospital unified medical history...
            </div>
          ) : !viewingHistory ? (
            <div className="p-6 text-center text-xs text-slate-400">No medical records found.</div>
          ) : (
            <div className="space-y-5">
              {/* Patient Banner */}
              <div className="p-3 bg-slate-900 text-white rounded-2xl flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-teal-300 text-sm">{viewingHistory.patientName}</div>
                  <div className="text-slate-400 text-[11px]">{viewingHistory.patientEmail} {viewingHistory.patientPhone && `• ${viewingHistory.patientPhone}`}</div>
                </div>
                <span className="px-2.5 py-1 bg-teal-500/20 text-teal-300 border border-teal-500/30 rounded-lg text-[11px] font-bold">
                  QueueLess Unified Health Network
                </span>
              </div>

              {/* Prescriptions from All Hospitals */}
              <div className="space-y-3">
                <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
                  <Pill className="w-4 h-4 text-teal-600" />
                  <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wide">
                    Prescriptions ({viewingHistory.prescriptions.length})
                  </h4>
                </div>

                {viewingHistory.prescriptions.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No past prescriptions recorded.</p>
                ) : (
                  <div className="space-y-3">
                    {viewingHistory.prescriptions.map((p) => (
                      <div key={p.id} className="p-3.5 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-2.5">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="font-bold text-xs text-slate-900">{p.hospitalName}</span>
                              {p.hospitalCity && <span className="text-[10px] text-slate-400">({p.hospitalCity})</span>}
                              <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">
                                {p.departmentName}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              Prescribed by <span className="font-semibold text-slate-700">{p.doctorName}</span>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-[11px] font-bold text-slate-600 block">
                              📅 {new Date(p.prescribedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                            </span>
                            <span className={`inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-bold ${
                              p.status === 'DISPENSED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}>
                              {p.status}
                            </span>
                          </div>
                        </div>

                        {p.diagnosis && (
                          <div className="text-xs bg-slate-50 p-2 rounded-xl text-slate-700">
                            <span className="font-bold text-slate-900">Diagnosis: </span>
                            {p.diagnosis}
                          </div>
                        )}

                        {p.medicines && p.medicines.length > 0 && (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-[11px] border border-slate-100 rounded-lg overflow-hidden">
                              <thead className="bg-slate-100 text-slate-600 font-semibold">
                                <tr>
                                  <th className="py-1.5 px-2.5">Medicine</th>
                                  <th className="py-1.5 px-2.5">Dosage</th>
                                  <th className="py-1.5 px-2.5">Frequency</th>
                                  <th className="py-1.5 px-2.5">Duration</th>
                                  <th className="py-1.5 px-2.5">Instructions</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {p.medicines.map((m, mi) => (
                                  <tr key={mi} className="hover:bg-slate-50">
                                    <td className="py-1.5 px-2.5 font-bold text-slate-800">{m.medicineName}</td>
                                    <td className="py-1.5 px-2.5 text-slate-600">{m.dosage || '-'}</td>
                                    <td className="py-1.5 px-2.5 text-slate-600 font-medium">{m.frequency || '-'}</td>
                                    <td className="py-1.5 px-2.5 text-slate-600">{m.duration || '-'}</td>
                                    <td className="py-1.5 px-2.5 text-slate-500 italic">{m.instructions || '-'}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Diagnostic Scans & Lab Reports from All Hospitals */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wide">
                    Diagnostic Scans & Lab Reports ({viewingHistory.medicalReports.length})
                  </h4>
                </div>

                {viewingHistory.medicalReports.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No diagnostic scan reports uploaded for this patient.</p>
                ) : (
                  <div className="space-y-2.5">
                    {viewingHistory.medicalReports.map((r) => (
                      <div key={r.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-100 text-teal-800">
                              {r.reportType}
                            </span>
                            <span className="font-bold text-xs text-slate-900">{r.reportTitle}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1">
                            {r.hospitalName} {r.hospitalCity && `(${r.hospitalCity})`} • Uploaded on {new Date(r.reportDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                          </div>
                          {r.clinicalFindings && (
                            <p className="text-xs text-slate-700 mt-1.5 bg-white p-2 rounded-lg border border-slate-200">
                              <span className="font-semibold text-slate-900">Findings: </span>{r.clinicalFindings}
                            </p>
                          )}
                        </div>

                        {r.fileBase64 && (
                          <button
                            type="button"
                            onClick={() => {
                              const win = window.open();
                              if (win) {
                                win.document.write(`<html><head><title>${r.reportTitle}</title></head><body style="margin:0;display:flex;justify-content:center;align-items:center;background:#1e293b;"><img src="${r.fileBase64}" style="max-width:95vw;max-height:95vh;object-fit:contain;border-radius:8px;box-shadow:0 10px 25px rgba(0,0,0,0.5);" /></body></html>`);
                              }
                            }}
                            className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-bold text-xs rounded-xl shadow-xs transition flex items-center space-x-1.5 shrink-0 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-teal-600" />
                            <span>View Scan Report</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Doctor Door Live QR Camera Scanner Modal */}
      <Modal
        isOpen={doctorScanModalOpen}
        onClose={() => setDoctorScanModalOpen(false)}
        title="Doctor Consultation Door – Patient Admission"
      >
        <div className="space-y-4">
          {(() => {
            const calledPatient = selectedQueue?.waitingBookings?.find((b) => b.status === 'CALLED');
            if (!calledPatient) return null;
            return (
              <div className="p-4 bg-teal-50 border border-teal-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
                <div>
                  <div className="flex items-center space-x-1.5 text-teal-700 font-bold text-xs uppercase tracking-wide">
                    <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
                    <span>Called Patient at Door</span>
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                    Token #{calledPatient.tokenNumber} – {calledPatient.patientName}
                  </div>
                  <p className="text-[11px] text-slate-500">Patient has been called and is entering consultation chamber.</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await handleRoomCheckIn(calledPatient.id);
                    setDoctorScanModalOpen(false);
                  }}
                  disabled={actionLoading}
                  className="w-full sm:w-auto px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl shadow-md shadow-teal-600/20 transition shrink-0 cursor-pointer"
                >
                  1-Click Admit & Start
                </button>
              </div>
            );
          })()}

          <p className="text-xs text-slate-500">
            Scan the patient's E-Token pass at the consultation door, take a photo with your mobile camera, or enter the Token #. When admitted, the patient enters the consultation room and the timer begins.
          </p>

          <QRCameraScanner
            defaultStage="ROOM"
            allowedStages={['ROOM']}
            onScan={handleDoctorRoomCameraScan}
            onClose={() => setDoctorScanModalOpen(false)}
          />
        </div>
      </Modal>
    </div>
  );
};
