import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { startSignalR, getSignalRConnection } from '../../services/signalr';
import {
  Hospital,
  Department,
  Doctor,
  DoctorSchedule,
  QueueSession,
  HospitalAnalytics,
  AIModelMetrics,
  Prescription,
  MedicalReport,
  PatientSearchResult,
  HospitalStaff,
} from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { Badge } from '../../components/Badge';
import { StatCard } from '../../components/StatCard';
import { Modal } from '../../components/Modal';
import { QRCameraScanner } from '../../components/QRCameraScanner';
import { HospitalAiFloatingChat } from '../../components/HospitalAiFloatingChat';
import {
  Building2, Users, Stethoscope, Clock, BrainCircuit, Calendar, BarChart3,
  Plus, Sparkles, CheckCircle2, AlertCircle, PlayCircle, Layers, QrCode, Search, UserCheck, Camera, Keyboard, X,
  Pill, FileText, Upload, Check, Eye, Trash2, Printer, CheckSquare, Activity, FlaskConical, KeyRound, UserPlus, ShieldCheck
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, Legend } from 'recharts';

export const HospitalDashboard: React.FC = () => {
  const { user } = useAuth();
  const [tab, setTab] = useState<'overview' | 'departments' | 'doctors' | 'schedules' | 'staff' | 'ai'>('overview');

  const [hospital, setHospital] = useState<Hospital | null>(null);
  const [analytics, setAnalytics] = useState<HospitalAnalytics | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);
  const [queues, setQueues] = useState<QueueSession[]>([]);
  const [aiMetrics, setAiMetrics] = useState<AIModelMetrics | null>(null);

  const [loading, setLoading] = useState(true);

  // Modals
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptDesc, setNewDeptDesc] = useState('');
  const [newDeptDuration, setNewDeptDuration] = useState(10);

  const [doctorModalOpen, setDoctorModalOpen] = useState(false);
  const [newDocName, setNewDocName] = useState('');
  const [newDocSpec, setNewDocSpec] = useState('');
  const [newDocLicense, setNewDocLicense] = useState('');
  const [newDocDeptIds, setNewDocDeptIds] = useState<string[]>([]);
  const [newDocEmail, setNewDocEmail] = useState('');
  const [newDocPassword, setNewDocPassword] = useState('');

  const [queueModalOpen, setQueueModalOpen] = useState(false);
  const [newQueueDocId, setNewQueueDocId] = useState('');
  const [newQueueDeptId, setNewQueueDeptId] = useState('');
  const [newQueueCapacity, setNewQueueCapacity] = useState(30);

  // Staff Credentials & Roles state (Pharmacy, Lab Techs)
  const [staffList, setStaffList] = useState<HospitalStaff[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffPhone, setNewStaffPhone] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'Pharmacy' | 'LabTechnician'>('Pharmacy');
  const [staffMessage, setStaffMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [staffSearchQuery, setStaffSearchQuery] = useState('');

  // Scan / Check-In Modal state
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [scanTab, setScanTab] = useState<'camera' | 'manual'>('camera');
  const [scanInput, setScanInput] = useState('');
  const [scanResult, setScanResult] = useState<any>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [checkInLoading, setCheckInLoading] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanSuccess, setScanSuccess] = useState('');

  // AI Actions state
  const [seedingLoading, setSeedingLoading] = useState(false);
  const [trainingLoading, setTrainingLoading] = useState(false);
  const [aiMessage, setAiMessage] = useState('');

  const handleLiveCameraScan = async (decodedText: string, stage: 'AUTO' | 'BUILDING' | 'ROOM') => {
    setScanLoading(true);
    setScanError('');
    setScanSuccess('');
    try {
      const res = await api.verifyBooking(decodedText);
      setScanResult(res);

      // Perform automatic action based on selected stage
      if (stage === 'BUILDING' || (stage === 'AUTO' && !res.isBuildingCheckedIn)) {
        const checkInRes = await api.buildingCheckIn(res.id);
        setScanSuccess(`Stage 1 Complete: Patient ${res.patientName} (Token #${res.tokenNumber}) checked in at Building Entrance!`);
        setScanResult((prev: any) => ({ ...prev, isBuildingCheckedIn: true }));
        await loadAll();
      } else if (stage === 'ROOM' || (stage === 'AUTO' && res.isBuildingCheckedIn && res.status === 'CALLED')) {
        const roomRes = await api.roomCheckIn(res.id);
        setScanSuccess(`Stage 2 Complete: Patient ${res.patientName} (Token #${res.tokenNumber}) admitted to Doctor Room!`);
        setScanResult((prev: any) => ({ ...prev, isDoctorRoomCheckedIn: true, status: 'SERVING' }));
        await loadAll();
      } else {
        setScanSuccess(`Token #${res.tokenNumber} verified for ${res.patientName}. Ready for check-in.`);
      }
    } catch (err: any) {
      setScanError(err.response?.data?.message || 'Token not found or does not belong to this hospital.');
    } finally {
      setScanLoading(false);
    }
  };

  const handleVerifyScan = async (queryToVerify?: string) => {
    const q = queryToVerify || scanInput;
    if (!q || !q.trim()) return;
    setScanLoading(true);
    setScanError('');
    setScanSuccess('');
    setScanResult(null);
    try {
      const res = await api.verifyBooking(q.trim());
      setScanResult(res);
    } catch (err: any) {
      setScanError(err.response?.data?.message || 'Token not found or does not belong to this hospital.');
    } finally {
      setScanLoading(false);
    }
  };

  const handleConfirmCheckIn = async () => {
    if (!scanResult) return;
    setCheckInLoading(true);
    setScanError('');
    try {
      const res = await api.checkInBooking(scanResult.id);
      setScanSuccess(res.message || 'Patient successfully checked in!');
      setScanResult((prev: any) => ({ ...prev, isBuildingCheckedIn: true }));
      await loadAll();
    } catch (err: any) {
      setScanError(err.response?.data?.message || 'Failed to check in patient.');
    } finally {
      setCheckInLoading(false);
    }
  };

  const handleBuildingCheckIn = async () => {
    if (!scanResult) return;
    setCheckInLoading(true);
    setScanError('');
    try {
      const res = await api.buildingCheckIn(scanResult.id);
      setScanSuccess(res.message || 'Building entry verified!');
      setScanResult((prev: any) => ({ ...prev, isBuildingCheckedIn: true }));
      await loadAll();
    } catch (err: any) {
      setScanError(err.response?.data?.message || 'Failed to check in patient at building.');
    } finally {
      setCheckInLoading(false);
    }
  };

  const handleRoomCheckIn = async () => {
    if (!scanResult) return;
    setCheckInLoading(true);
    setScanError('');
    try {
      const res = await api.roomCheckIn(scanResult.id);
      setScanSuccess(res.message || 'Doctor room entry verified!');
      setScanResult((prev: any) => ({ ...prev, isDoctorRoomCheckedIn: true, status: 'SERVING' }));
      await loadAll();
    } catch (err: any) {
      setScanError(err.response?.data?.message || 'Failed to admit patient into doctor room.');
    } finally {
      setCheckInLoading(false);
    }
  };

  const loadAll = async () => {
    try {
      const [h, a, depts, docs, scheds, q, ai, staff] = await Promise.all([
        api.getMyHospital(),
        api.getHospitalAnalytics().catch(() => null),
        api.getDepartments(),
        api.getDoctors(),
        api.getSchedules(),
        api.getQueues(),
        api.getHospitalAIMetrics().catch(() => null),
        api.getHospitalStaff().catch(() => []),
      ]);
      setHospital(h);
      setAnalytics(a);
      setDepartments(depts);
      setDoctors(docs);
      setSchedules(scheds);
      setQueues(q);
      setAiMetrics(ai);
      setStaffList(staff);
    } catch (err) {
      console.error('Failed to load hospital dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim() || !newStaffEmail.trim() || !newStaffPassword.trim()) {
      setStaffMessage({ type: 'error', text: 'Please fill in all required credentials fields.' });
      return;
    }
    setStaffLoading(true);
    setStaffMessage(null);
    try {
      const created = await api.createHospitalStaff({
        fullName: newStaffName.trim(),
        email: newStaffEmail.trim(),
        password: newStaffPassword.trim(),
        phoneNumber: newStaffPhone.trim() || undefined,
        role: newStaffRole,
      });
      setStaffList((prev) => [created, ...prev]);
      setStaffModalOpen(false);
      setNewStaffName('');
      setNewStaffEmail('');
      setNewStaffPassword('');
      setNewStaffPhone('');
      setStaffMessage({ type: 'success', text: `Access credentials created successfully for ${created.fullName} (${created.role})!` });
    } catch (err: any) {
      setStaffMessage({ type: 'error', text: err.response?.data?.message || 'Failed to create staff credentials.' });
    } finally {
      setStaffLoading(false);
    }
  };

  const handleDeleteStaff = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to revoke credentials and portal access for ${name}?`)) return;
    try {
      await api.deleteHospitalStaff(id);
      setStaffList((prev) => prev.filter((s) => s.id !== id));
      setStaffMessage({ type: 'success', text: `Access revoked for ${name}.` });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to revoke staff credentials.');
    }
  };

  useEffect(() => {
    loadAll();

    let conn: any;
    const handleHospitalUpdate = () => {
      loadAll();
    };

    startSignalR().then((c) => {
      conn = c;
      if (hospital?.id) {
        conn.invoke('JoinHospitalChannel', hospital.id).catch(() => {});
      }
      conn.on('QueueUpdated', handleHospitalUpdate);
      conn.on('TokenCalled', handleHospitalUpdate);
      conn.on('ConsultationStarted', handleHospitalUpdate);
      conn.on('ConsultationCompleted', handleHospitalUpdate);
    });

    const heartbeat = setInterval(() => {
      loadAll();
    }, 6000);

    return () => {
      clearInterval(heartbeat);
      if (conn) {
        conn.off('QueueUpdated', handleHospitalUpdate);
        conn.off('TokenCalled', handleHospitalUpdate);
        conn.off('ConsultationStarted', handleHospitalUpdate);
        conn.off('ConsultationCompleted', handleHospitalUpdate);
      }
    };
  }, [hospital?.id]);

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createDepartment({
        name: newDeptName,
        description: newDeptDesc,
        defaultConsultationMinutes: newDeptDuration,
      });
      setDeptModalOpen(false);
      setNewDeptName('');
      setNewDeptDesc('');
      await loadAll();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create department');
    }
  };

  const handleCreateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createDoctor({
        fullName: newDocName,
        specialization: newDocSpec,
        licenseNumber: newDocLicense,
        departmentIds: newDocDeptIds,
        doctorEmail: newDocEmail || undefined,
        doctorPassword: newDocPassword || undefined,
      });
      setDoctorModalOpen(false);
      setNewDocName('');
      setNewDocSpec('');
      setNewDocLicense('');
      setNewDocEmail('');
      setNewDocPassword('');
      await loadAll();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create doctor');
    }
  };

  const handleOpenQueue = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.openQueueSession({
        doctorId: newQueueDocId,
        departmentId: newQueueDeptId,
        maxCapacity: newQueueCapacity,
      });
      setQueueModalOpen(false);
      await loadAll();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to open queue session');
    }
  };

  const handleSeedSyntheticData = async () => {
    setSeedingLoading(true);
    setAiMessage('');
    try {
      const res = await api.seedSyntheticData(60, hospital?.id);
      setAiMessage(`Success: ${res.message}`);
      await loadAll();
    } catch (err: any) {
      setAiMessage(`Error: ${err.response?.data?.message || 'Seeding failed'}`);
    } finally {
      setSeedingLoading(false);
    }
  };

  const handleTrainModel = async () => {
    setTrainingLoading(true);
    setAiMessage('');
    try {
      const res = await api.trainHospitalModel();
      setAiMessage(`Model trained successfully! Version: ${res.versionTag}, MAE: ${res.meanAbsoluteError} mins (Baseline MAE: ${res.baselineMAE} mins). Status: ${res.status}`);
      await loadAll();
    } catch (err: any) {
      setAiMessage(`Training error: ${err.response?.data?.message || 'Model training failed'}`);
    } finally {
      setTrainingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <div className="w-10 h-10 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm text-slate-500">Loading hospital administration...</p>
      </div>
    );
  }

  if (!hospital) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <h2 className="text-xl font-bold text-slate-800">No Hospital Profile Found</h2>
        <p className="text-xs text-slate-500 mt-2">Submit hospital registration to gain access.</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Hospital Banner with 3D Depth, Glass Reflection & Zero Overlap */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-[0_10px_35px_-5px_rgba(15,23,42,0.06)] hover:shadow-[0_16px_45px_-5px_rgba(13,148,136,0.12)] transition-all duration-300 relative overflow-hidden space-y-6">
        {/* Top 3D accent gradient strip */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-teal-500 via-emerald-400 to-teal-600" />

        {/* Row 1: Hospital Info (Left) & Actions (Right) */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center space-x-4">
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-teal-600 via-teal-700 to-emerald-600 text-white flex items-center justify-center shadow-lg shadow-teal-600/25 shrink-0 transform hover:scale-105 transition-transform duration-200">
              <Building2 className="w-7 h-7 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">{hospital.name}</h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${
                    hospital.status === 'APPROVED'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs'
                      : 'bg-amber-50 text-amber-900 border border-amber-300 shadow-2xs'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      hospital.status === 'APPROVED' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500 animate-ping'
                    }`}
                  />
                  <span>{hospital.status}</span>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1.5">
                <span className="font-bold text-slate-700">Reg: {hospital.registrationNumber}</span>
                <span className="text-slate-300">•</span>
                <span>{hospital.address}, {hospital.city}</span>
                <span className="text-slate-300">•</span>
                <span className="font-mono text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-lg border border-slate-200">
                  Tenant: {hospital.id.substring(0, 8)}...
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => {
                setScanModalOpen(true);
                setScanResult(null);
                setScanError('');
                setScanSuccess('');
                setScanInput('');
              }}
              className="flex items-center space-x-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-bold text-xs shadow-lg shadow-teal-600/25 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>Scan & Check-In Patient QR</span>
            </button>
          </div>
        </div>

        {/* Row 2: Status Alert (Full width, placed cleanly beneath row 1) */}
        {hospital.status !== 'APPROVED' && (
          <div className="p-4 bg-gradient-to-r from-amber-50 via-amber-50/80 to-amber-100/60 border border-amber-300 rounded-2xl text-xs text-amber-950 flex items-start sm:items-center space-x-3 shadow-2xs">
            <div className="p-1.5 rounded-xl bg-amber-200/80 text-amber-800 shrink-0">
              <AlertCircle className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div className="flex-1 leading-relaxed">
              <strong className="font-bold text-amber-900">Hospital is {hospital.status}: </strong>
              <span>Operational queues and patient bookings require platform administrator verification of medical credentials.</span>
            </div>
          </div>
        )}
      </div>

      {/* Modern 3D Tabs Navigation */}
      <div className="flex overflow-x-auto items-center gap-2.5 border-b border-slate-200/80 pb-3 sm:flex-wrap">
        <button
          onClick={() => setTab('overview')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all duration-200 flex items-center gap-2 cursor-pointer ${
            tab === 'overview'
              ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-600/25 -translate-y-0.5'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 hover:-translate-y-0.5'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Analytics & Overview</span>
        </button>
        <button
          onClick={() => setTab('departments')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all duration-200 flex items-center gap-2 cursor-pointer ${
            tab === 'departments'
              ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-600/25 -translate-y-0.5'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 hover:-translate-y-0.5'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Departments ({departments.length})</span>
        </button>
        <button
          onClick={() => setTab('doctors')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all duration-200 flex items-center gap-2 cursor-pointer ${
            tab === 'doctors'
              ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-600/25 -translate-y-0.5'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 hover:-translate-y-0.5'
          }`}
        >
          <Stethoscope className="w-4 h-4" />
          <span>Doctors ({doctors.length})</span>
        </button>
        <button
          onClick={() => setTab('schedules')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all duration-200 flex items-center gap-2 cursor-pointer ${
            tab === 'schedules'
              ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-600/25 -translate-y-0.5'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 hover:-translate-y-0.5'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Queues & Schedules ({queues.length})</span>
        </button>
        <button
          onClick={() => setTab('staff')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all duration-200 flex items-center gap-2 cursor-pointer ${
            tab === 'staff'
              ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-600/25 -translate-y-0.5'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 hover:-translate-y-0.5'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Staff & Credentials ({staffList.length})</span>
        </button>
        <button
          onClick={() => setTab('ai')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all duration-200 flex items-center gap-2 cursor-pointer ${
            tab === 'ai'
              ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-600/25 -translate-y-0.5'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 hover:-translate-y-0.5'
          }`}
        >
          <BrainCircuit className="w-4 h-4" />
          <span>AI Prediction Engine</span>
        </button>
      </div>

      {/* Tab: Overview */}
      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatCard title="Total Bookings" value={analytics?.totalBookingsToday || 0} icon={<Users className="w-4 h-4" />} color="teal" />
            <StatCard title="Waiting Patients" value={analytics?.waitingPatients || 0} icon={<Clock className="w-4 h-4" />} color="amber" />
            <StatCard title="Consultations Done" value={analytics?.completedConsultations || 0} icon={<CheckCircle2 className="w-4 h-4" />} color="emerald" />
            <StatCard title="Avg. Consultation" value={`${analytics?.averageActualConsultationMinutes || 10}m`} icon={<Stethoscope className="w-4 h-4" />} color="blue" />
          </div>

          {/* Department Breakdown & Hourly Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
              <h3 className="text-base font-bold text-slate-900 mb-4">Department Queue Load</h3>
              {analytics?.departmentStats && analytics.departmentStats.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.departmentStats}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="departmentName" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip />
                      <Bar dataKey="totalBookings" fill="#0d9488" radius={[6, 6, 0, 0]} name="Total Bookings" />
                      <Bar dataKey="completedCount" fill="#10b981" radius={[6, 6, 0, 0]} name="Completed" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400">No queue activity yet</div>
              )}
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
              <h3 className="text-base font-bold text-slate-900 mb-4">Predicted vs. Actual Wait Times (Minutes)</h3>
              {analytics?.hourlyStats && analytics.hourlyStats.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.hourlyStats}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="hour" stroke="#94a3b8" fontSize={11} tickFormatter={(h) => `${h}:00`} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="avgPredictedWait" stroke="#0d9488" strokeWidth={2} name="Predicted Wait" />
                      <Line type="monotone" dataKey="avgActualWait" stroke="#6366f1" strokeWidth={2} name="Actual Wait" strokeDasharray="4 4" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400">No consultation records recorded yet</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Departments */}
      {tab === 'departments' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Hospital Departments</h2>
              <p className="text-xs text-slate-500 mt-0.5">Configure consultation durations and clinical units</p>
            </div>
            <button
              onClick={() => setDeptModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs flex items-center space-x-1.5 shadow-md shadow-teal-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add Department</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {departments.map((d) => (
              <div key={d.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-base">{d.name}</h3>
                  <Badge status={d.isActive ? 'ACTIVE' : 'INACTIVE'} />
                </div>
                <div className="mt-3 flex items-center space-x-2 text-xs">
                  <span className="font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-lg">
                    {d.defaultConsultationMinutes} mins baseline
                  </span>
                  <span className="text-slate-500">{d.doctorCount} doctors</span>
                </div>
                {d.description && <p className="mt-2 text-xs text-slate-500">{d.description}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Doctors */}
      {tab === 'doctors' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Doctor Roster</h2>
              <p className="text-xs text-slate-500 mt-0.5">Assign doctors to departments and manage clinical licenses</p>
            </div>
            <button
              onClick={() => {
                setNewDocDeptIds([]);
                setDoctorModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs flex items-center space-x-1.5 shadow-md shadow-teal-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add Doctor</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {doctors.map((doc) => (
              <div key={doc.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-start justify-between">
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="font-bold text-slate-900 text-base">{doc.fullName}</h3>
                    <Badge status={doc.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </div>
                  <div className="text-xs font-semibold text-teal-700 mt-1">{doc.specialization}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">License: {doc.licenseNumber}</div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {doc.departments.map((d) => (
                      <span key={d.id} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium">
                        {d.name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Queues & Schedules */}
      {tab === 'schedules' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Queue Sessions</h2>
              <p className="text-xs text-slate-500 mt-0.5">Active daily queue sessions and patient capacities</p>
            </div>
            <button
              onClick={() => {
                if (doctors.length > 0) setNewQueueDocId(doctors[0].id);
                if (departments.length > 0) setNewQueueDeptId(departments[0].id);
                setQueueModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs flex items-center space-x-1.5 shadow-md shadow-teal-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Open Queue Session</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {queues.map((q) => (
              <div key={q.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-base">{q.departmentName}</h3>
                  <Badge status={q.status} />
                </div>
                <div className="text-xs font-semibold text-slate-700 mt-1">{q.doctorName}</div>
                <div className="text-xs text-slate-500 mt-0.5">{q.startTime} - {q.endTime}</div>

                <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="bg-slate-50 p-2 rounded-xl">
                    <span className="block font-bold text-slate-900">{q.currentTokenNumber}</span>
                    <span className="text-[10px] text-slate-500">Current #</span>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-xl">
                    <span className="block font-bold text-slate-900">{q.waitingCount}</span>
                    <span className="text-[10px] text-slate-500">Waiting</span>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-xl">
                    <span className="block font-bold text-slate-900">{q.completedCount}</span>
                    <span className="text-[10px] text-slate-500">Done</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Staff Credentials & Roles */}
      {tab === 'staff' && (() => {
        const query = staffSearchQuery.toLowerCase().trim();
        const filteredStaff = staffList.filter(
          (s) =>
            s.fullName.toLowerCase().includes(query) ||
            s.email.toLowerCase().includes(query) ||
            s.role.toLowerCase().includes(query)
        );
        const pharmacyCount = staffList.filter((s) => s.role === 'Pharmacy').length;
        const labCount = staffList.filter((s) => s.role === 'LabTechnician').length;

        return (
          <div className="space-y-6">
            {staffMessage && (
              <div
                className={`p-4 rounded-2xl flex items-center gap-3 text-xs font-semibold shadow-sm animate-in fade-in duration-200 ${
                  staffMessage.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {staffMessage.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                )}
                <span>{staffMessage.text}</span>
              </div>
            )}

            {/* Top Stat Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-600">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-2xl font-black text-slate-900">{staffList.length}</div>
                  <div className="text-xs text-slate-500 font-medium">Total Staff Credentials</div>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                  <Pill className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-2xl font-black text-slate-900">{pharmacyCount}</div>
                  <div className="text-xs text-slate-500 font-medium">Pharmacy Dispensers</div>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-cyan-50 border border-cyan-100 flex items-center justify-center text-cyan-600">
                  <FlaskConical className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-2xl font-black text-slate-900">{labCount}</div>
                  <div className="text-xs text-slate-500 font-medium">Diagnostic Lab Techs</div>
                </div>
              </div>
            </div>

            {/* Section Header Banner with Quick Console Links */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-teal-600" />
                  Staff Access & Portal Credentials
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Authorize pharmacy dispensing personnel and lab technicians. Staff log into dedicated, role-isolated portals.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    setStaffMessage(null);
                    setStaffModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs flex items-center space-x-1.5 shadow-md shadow-teal-600/20 transition cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>+ Create Credentials</span>
                </button>
              </div>
            </div>

            {/* Staff Credentials Table with Live Filter */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900 text-sm">Active Staff Accounts</h3>
                  <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                    {filteredStaff.length}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Filter by name, email, or role..."
                      value={staffSearchQuery}
                      onChange={(e) => setStaffSearchQuery(e.target.value)}
                      className="pl-8 pr-3 py-1.5 text-xs bg-white rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500 w-48 sm:w-64"
                    />
                  </div>
                  <button
                    onClick={loadAll}
                    className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 rounded-lg text-xs font-semibold transition"
                    title="Refresh staff"
                  >
                    Refresh
                  </button>
                </div>
              </div>

              {filteredStaff.length === 0 ? (
                <div className="p-12 text-center text-slate-400 space-y-2">
                  <Users className="w-10 h-10 mx-auto text-slate-300" />
                  <p className="text-xs font-medium">
                    {staffSearchQuery ? 'No staff matching filter.' : 'No staff credentials registered yet.'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Click "+ Create Credentials" to add Pharmacy or Lab Technician staff.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/80 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Staff Member</th>
                        <th className="py-3 px-4">Role & Access Level</th>
                        <th className="py-3 px-4">Login Email</th>
                        <th className="py-3 px-4">Phone Number</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStaff.map((st) => {
                        const initials = st.fullName
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase();
                        const isPharmacy = st.role === 'Pharmacy';

                        return (
                          <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <div
                                  className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs text-white shadow-xs ${
                                    isPharmacy
                                      ? 'bg-gradient-to-br from-emerald-500 to-teal-600'
                                      : 'bg-gradient-to-br from-cyan-500 to-blue-600'
                                  }`}
                                >
                                  {initials || 'ST'}
                                </div>
                                <div>
                                  <div className="font-bold text-slate-900">{st.fullName}</div>
                                  <div className="text-[10px] text-slate-400 font-mono">
                                    Added {new Date(st.createdAt).toLocaleDateString()}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              {isPharmacy ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[11px]">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                  <Pill className="h-3 w-3 text-emerald-600" />
                                  Pharmacy Staff
                                </span>
                              ) : st.role === 'LabTechnician' ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-50 text-cyan-800 border border-cyan-200 font-bold text-[11px]">
                                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                                  <FlaskConical className="h-3 w-3 text-cyan-600" />
                                  Lab Technician
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-semibold text-[11px]">
                                  {st.role}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-slate-700">{st.email}</td>
                            <td className="py-3.5 px-4 text-slate-600">{st.phoneNumber || 'N/A'}</td>
                            <td className="py-3.5 px-4">
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                Active
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                onClick={() => handleDeleteStaff(st.id, st.fullName)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                title="Revoke access"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Tab: AI Prediction Engine */}
      {tab === 'ai' && (
        <div className="space-y-6">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center space-x-2 text-teal-600 text-xs font-bold uppercase tracking-wider mb-1.5">
                  <BrainCircuit className="w-4 h-4" />
                  <span>AI Waiting-Time Engine</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">Queue Time Calibration & Analytics</h2>
                <p className="text-xs text-slate-500 mt-1 max-w-xl">
                  Automatically calibrates patient waiting-time estimates based on actual consultation durations and department pacing.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  disabled={trainingLoading}
                  onClick={handleTrainModel}
                  className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-md shadow-teal-600/20 transition disabled:opacity-50 flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{trainingLoading ? 'Calibrating...' : 'Recalibrate Model'}</span>
                </button>
              </div>
            </div>

            {aiMessage && (
              <div className="mt-4 p-4 bg-teal-50 border border-teal-200 rounded-2xl text-xs text-teal-900 font-medium">
                {aiMessage}
              </div>
            )}

            {/* Model Metrics Display */}
            <div className="mt-8 pt-8 border-t border-slate-100 grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="text-[11px] font-semibold text-slate-500 uppercase">Active Status</span>
                <div className="mt-1">
                  <Badge status={aiMetrics?.isActive ? 'ACTIVE' : 'BASELINE'} />
                </div>
                <div className="text-[11px] text-slate-500 mt-1">{aiMetrics?.status || 'Baseline Active'}</div>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="text-[11px] font-semibold text-slate-500 uppercase">Model Version</span>
                <div className="mt-1 text-sm font-bold text-slate-900 font-mono">
                  {aiMetrics?.versionTag || 'None (Mode 1 Baseline)'}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">{aiMetrics?.trainingRecordCount || 0} training samples</div>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="text-[11px] font-semibold text-slate-500 uppercase">Model MAE</span>
                <div className="mt-1 text-xl font-bold text-teal-700">
                  {aiMetrics?.meanAbsoluteError ? `${aiMetrics.meanAbsoluteError} mins` : 'N/A'}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Mean Absolute Error</div>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="text-[11px] font-semibold text-slate-500 uppercase">Baseline MAE</span>
                <div className="mt-1 text-xl font-bold text-slate-700">
                  {aiMetrics?.baselineMAE ? `${aiMetrics.baselineMAE} mins` : 'N/A'}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Acceptance Benchmark</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Staff Credentials Modal (Pharmacy / Lab Technician) */}
      <Modal isOpen={staffModalOpen} onClose={() => setStaffModalOpen(false)} title="Create Hospital Staff Credentials">
        <form onSubmit={handleCreateStaff} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Select Staff Role & Access Portal <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setNewStaffRole('Pharmacy')}
                className={`p-3 rounded-xl border text-left transition ${
                  newStaffRole === 'Pharmacy'
                    ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Pill className={`h-4 w-4 ${newStaffRole === 'Pharmacy' ? 'text-emerald-600' : 'text-slate-400'}`} />
                  <span className="text-xs font-bold text-slate-800">Pharmacy</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Access to /pharmacy console to verify tokens and dispense doctor prescriptions.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setNewStaffRole('LabTechnician')}
                className={`p-3 rounded-xl border text-left transition ${
                  newStaffRole === 'LabTechnician'
                    ? 'border-cyan-500 bg-cyan-50 ring-2 ring-cyan-500/20'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <FlaskConical className={`h-4 w-4 ${newStaffRole === 'LabTechnician' ? 'text-cyan-600' : 'text-slate-400'}`} />
                  <span className="text-xs font-bold text-slate-800">Lab Technician</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Access to /lab console to search patients and upload scan / diagnostic reports.
                </p>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Staff Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Sarah Jenkins"
              value={newStaffName}
              onChange={(e) => setNewStaffName(e.target.value)}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Login Email Address <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              required
              placeholder="e.g. sarah.pharmacy@hospital.com"
              value={newStaffEmail}
              onChange={(e) => setNewStaffEmail(e.target.value)}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Initial Password <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              required
              minLength={6}
              placeholder="Minimum 6 characters"
              value={newStaffPassword}
              onChange={(e) => setNewStaffPassword(e.target.value)}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number (Optional)</label>
            <input
              type="tel"
              placeholder="+91 98765 43210"
              value={newStaffPhone}
              onChange={(e) => setNewStaffPhone(e.target.value)}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={() => setStaffModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={staffLoading || !newStaffName.trim() || !newStaffEmail.trim() || !newStaffPassword.trim()}
              className="px-5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-xl shadow-md shadow-teal-600/20"
            >
              {staffLoading ? 'Creating Credentials...' : 'Create Credentials'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Department Modal */}
      <Modal isOpen={deptModalOpen} onClose={() => setDeptModalOpen(false)} title="Create New Department">
        <form onSubmit={handleCreateDepartment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department Name</label>
            <input
              type="text"
              required
              value={newDeptName}
              onChange={(e) => setNewDeptName(e.target.value)}
              placeholder="e.g. Ophthalmology"
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Default Consultation Minutes</label>
            <input
              type="number"
              min={1}
              max={180}
              value={newDeptDuration}
              onChange={(e) => setNewDeptDuration(Number(e.target.value))}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={newDeptDesc}
              onChange={(e) => setNewDeptDesc(e.target.value)}
              placeholder="Brief description of department scope..."
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
            />
          </div>
          <div className="pt-2 flex justify-end space-x-3">
            <button
              type="button"
              onClick={() => setDeptModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-md shadow-teal-600/20"
            >
              Save Department
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Doctor Modal */}
      <Modal isOpen={doctorModalOpen} onClose={() => setDoctorModalOpen(false)} title="Add Doctor to Roster">
        <form onSubmit={handleCreateDoctor} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Doctor Full Name</label>
            <input
              type="text"
              required
              value={newDocName}
              onChange={(e) => setNewDocName(e.target.value)}
              placeholder="Dr. Sunita Rao"
              className="w-full p-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Specialization</label>
              <input
                type="text"
                required
                value={newDocSpec}
                onChange={(e) => setNewDocSpec(e.target.value)}
                placeholder="Cardiologist"
                className="w-full p-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Medical License #</label>
              <input
                type="text"
                required
                value={newDocLicense}
                onChange={(e) => setNewDocLicense(e.target.value)}
                placeholder="MCI-12345"
                className="w-full p-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Assign Departments</label>
            <div className="max-h-28 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1">
              {departments.map((d) => (
                <label key={d.id} className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newDocDeptIds.includes(d.id)}
                    onChange={(e) => {
                      if (e.target.checked) setNewDocDeptIds([...newDocDeptIds, d.id]);
                      else setNewDocDeptIds(newDocDeptIds.filter((id) => id !== d.id));
                    }}
                    className="rounded text-teal-600 focus:ring-teal-500"
                  />
                  <span>{d.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <span className="text-[11px] font-bold text-slate-700 block mb-1.5">Doctor Portal Account (Optional)</span>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="email"
                placeholder="doctor@hospital.com"
                value={newDocEmail}
                onChange={(e) => setNewDocEmail(e.target.value)}
                className="w-full p-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
              />
              <input
                type="password"
                placeholder="Password"
                value={newDocPassword}
                onChange={(e) => setNewDocPassword(e.target.value)}
                className="w-full p-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
              />
            </div>
          </div>

          <div className="pt-3 flex justify-end space-x-3">
            <button
              type="button"
              onClick={() => setDoctorModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-md shadow-teal-600/20"
            >
              Save Doctor
            </button>
          </div>
        </form>
      </Modal>

      {/* Open Queue Session Modal */}
      <Modal isOpen={queueModalOpen} onClose={() => setQueueModalOpen(false)} title="Open Live Queue Session">
        <form onSubmit={handleOpenQueue} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Doctor</label>
            <select
              value={newQueueDocId}
              onChange={(e) => setNewQueueDocId(e.target.value)}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
            >
              {doctors.map((doc) => (
                <option key={doc.id} value={doc.id}>{doc.fullName} ({doc.specialization})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Department</label>
            <select
              value={newQueueDeptId}
              onChange={(e) => setNewQueueDeptId(e.target.value)}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Max Patient Capacity</label>
            <input
              type="number"
              min={1}
              max={200}
              value={newQueueCapacity}
              onChange={(e) => setNewQueueCapacity(Number(e.target.value))}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
            />
          </div>

          <div className="pt-2 flex justify-end space-x-3">
            <button
              type="button"
              onClick={() => setQueueModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-md shadow-teal-600/20"
            >
              Open Session
            </button>
          </div>
        </form>
      </Modal>

      {/* Scan & Check-In Patient QR Modal */}
      <Modal isOpen={scanModalOpen} onClose={() => setScanModalOpen(false)} title="Scan & Check-In Patient QR Token">
        <div className="space-y-4">
          {/* Scanner Mode Tabs */}
          <div className="flex border-b border-slate-200 space-x-6 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setScanTab('camera')}
              className={`pb-2.5 transition flex items-center space-x-1.5 ${
                scanTab === 'camera' ? 'border-b-2 border-teal-600 text-teal-600' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Live Camera Scanner</span>
            </button>
            <button
              type="button"
              onClick={() => setScanTab('manual')}
              className={`pb-2.5 transition flex items-center space-x-1.5 ${
                scanTab === 'manual' ? 'border-b-2 border-teal-600 text-teal-600' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>Manual / USB Scanner</span>
            </button>
          </div>

          {scanTab === 'camera' ? (
            <QRCameraScanner
              onScan={handleLiveCameraScan}
              defaultStage="AUTO"
              allowedStages={['BUILDING', 'ROOM']}
              onClose={() => setScanModalOpen(false)}
            />
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Type the Token # (e.g. 2), Booking ID, or use an external USB handheld barcode scanner.
              </p>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter Token # (e.g. 2, #2) or paste QR payload..."
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleVerifyScan(); }}
                  className="flex-1 p-3 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
                />
                <button
                  type="button"
                  disabled={scanLoading || !scanInput.trim()}
                  onClick={() => handleVerifyScan()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition shadow-md shadow-teal-600/20 disabled:opacity-50 flex items-center space-x-1"
                >
                  <Search className="w-4 h-4" />
                  <span>{scanLoading ? 'Checking...' : 'Verify'}</span>
                </button>
              </div>

              {/* Quick Shortcuts */}
              <div className="flex items-center space-x-2 text-[11px] text-slate-500">
                <span>Quick Test:</span>
                <button
                  type="button"
                  onClick={() => { setScanInput('2'); handleVerifyScan('2'); }}
                  className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-teal-50 hover:text-teal-700 font-medium transition"
                >
                  Verify Token #2 (Arun)
                </button>
                <button
                  type="button"
                  onClick={() => { setScanInput('1'); handleVerifyScan('1'); }}
                  className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-teal-50 hover:text-teal-700 font-medium transition"
                >
                  Verify Token #1
                </button>
              </div>
            </div>
          )}

          {scanError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{scanError}</span>
            </div>
          )}

          {scanSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span className="font-semibold">{scanSuccess}</span>
            </div>
          )}

          {scanResult && (
            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Valid Hospital Token</span>
                </div>
                <Badge status={scanResult.status} />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-400">Token Number:</span>
                  <div className="text-2xl font-black text-teal-600">#{scanResult.tokenNumber}</div>
                </div>
                <div>
                  <span className="text-slate-400">Patient Name:</span>
                  <div className="font-bold text-slate-800">{scanResult.patientName}</div>
                  <div className="text-[11px] text-slate-500">{scanResult.patientEmail}</div>
                </div>
                <div>
                  <span className="text-slate-400">Consulting Doctor:</span>
                  <div className="font-semibold text-slate-800">{scanResult.doctorName}</div>
                </div>
                <div>
                  <span className="text-slate-400">Department:</span>
                  <div className="font-semibold text-slate-800">{scanResult.departmentName}</div>
                </div>
              </div>

              {/* Two-Stage Check-in Progress */}
              <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2 text-xs">
                <span className="font-bold text-slate-700 block">Two-Stage Check-In Status</span>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Stage 1: Building Entrance</span>
                  <span className={`font-bold px-2 py-0.5 rounded-md text-[11px] ${scanResult.isBuildingCheckedIn ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {scanResult.isBuildingCheckedIn ? 'Checked In' : 'Pending'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Stage 2: Doctor Consultation Room</span>
                  <span className={`font-bold px-2 py-0.5 rounded-md text-[11px] ${
                    scanResult.status === 'COMPLETED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : scanResult.isDoctorRoomCheckedIn
                      ? 'bg-teal-100 text-teal-800'
                      : 'bg-slate-100 text-slate-600'
                  }`}>
                    {scanResult.status === 'COMPLETED'
                      ? 'Consultation Completed'
                      : scanResult.isDoctorRoomCheckedIn
                      ? 'Admitted / Serving'
                      : 'Pending Entry'}
                  </span>
                </div>
              </div>

              <div className="pt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={checkInLoading || scanResult.isBuildingCheckedIn || scanResult.status === 'COMPLETED'}
                  onClick={handleBuildingCheckIn}
                  className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition flex items-center justify-center space-x-1.5 disabled:opacity-50"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>{scanResult.isBuildingCheckedIn ? '1. Building Checked In' : '1. Check-In Building'}</span>
                </button>
                <button
                  type="button"
                  disabled={checkInLoading || scanResult.isDoctorRoomCheckedIn || scanResult.status === 'COMPLETED'}
                  onClick={handleRoomCheckIn}
                  className="py-2.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-md shadow-teal-600/20 transition flex items-center justify-center space-x-1.5 disabled:opacity-50"
                >
                  <Stethoscope className="w-4 h-4" />
                  <span>
                    {scanResult.status === 'COMPLETED'
                      ? 'Completed'
                      : scanResult.isDoctorRoomCheckedIn
                      ? '2. Room Admitted'
                      : '2. Admit to Room'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Bottom Close Button for Manual Mode or Done State */}
          {scanTab === 'manual' && (
            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setScanModalOpen(false)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs flex items-center justify-center space-x-2 transition shadow-sm cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
                <span>Done / Close</span>
              </button>
            </div>
          )}
        </div>
      </Modal>

      {/* Floating AI & Database Chatbot Widget */}
      <HospitalAiFloatingChat />
    </div>
  );
};
