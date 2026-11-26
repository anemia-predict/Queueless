import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { Prescription } from '../../types';
import { Modal } from '../../components/Modal';
import { QRCameraScanner } from '../../components/QRCameraScanner';
import { startSignalR, getSignalRConnection } from '../../services/signalr';
import {
  Pill,
  Search,
  Camera,
  CheckCircle2,
  AlertCircle,
  Clock,
  Calendar,
  Check,
  Building,
  User,
  FileText,
  Printer,
  Sparkles,
} from 'lucide-react';

export const PharmacyDashboard: React.FC = () => {
  const { user } = useAuth();
  const [tokenInput, setTokenInput] = useState('');
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [activePrescription, setActivePrescription] = useState<Prescription | null>(null);
  const [loading, setLoading] = useState(false);
  const [dispenseNotes, setDispenseNotes] = useState('');
  const [dispenseLoading, setDispenseLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [recentDispensations, setRecentDispensations] = useState<Prescription[]>([]);

  useEffect(() => {
    let conn: any;
    startSignalR().then((c) => {
      conn = c;
      if (user?.hospitalId) {
        conn.invoke('JoinHospitalChannel', user.hospitalId).catch(() => {});
      }
      conn.on('PrescriptionIssued', (data: any) => {
        if (data.tokenNumber && String(data.tokenNumber) === tokenInput.trim()) {
          handleSearch(data.tokenNumber);
        }
      });
      conn.on('QueueUpdated', () => {
        if (tokenInput.trim() && !isNaN(parseInt(tokenInput, 10))) {
          handleSearch();
        }
      });
    });

    return () => {
      if (conn) {
        conn.off('PrescriptionIssued');
        conn.off('QueueUpdated');
      }
    };
  }, [user?.hospitalId, tokenInput]);

  const handleSearch = async (tokenNum?: number) => {
    const num = tokenNum ?? parseInt(tokenInput, 10);
    if (!user?.hospitalId || isNaN(num) || num <= 0) {
      setMessage({ type: 'error', text: 'Please enter a valid patient token number.' });
      return;
    }

    setLoading(true);
    setMessage(null);
    try {
      const rx = await api.getPrescriptionByToken(user.hospitalId, num);
      setActivePrescription(rx);
      setDispenseNotes('');
      setMessage({ type: 'success', text: `Prescription loaded for Token #${rx.tokenNumber} (${rx.patientName})` });
    } catch (err: any) {
      setActivePrescription(null);
      setMessage({ type: 'error', text: err.response?.data?.message || `No prescription found for Token #${num} at this hospital.` });
    } finally {
      setLoading(false);
    }
  };

  const handleCameraScan = async (decodedText: string) => {
    setLoading(true);
    setMessage(null);
    setCameraModalOpen(false);
    try {
      let rx: Prescription | null = null;
      try {
        const parsed = JSON.parse(decodedText);
        if (parsed.tokenNumber && user?.hospitalId) {
          rx = await api.getPrescriptionByToken(user.hospitalId, Number(parsed.tokenNumber));
        } else if (parsed.bookingId) {
          rx = await api.getPrescriptionByBooking(parsed.bookingId);
        }
      } catch {
        const num = parseInt(decodedText.trim().replace('#', ''), 10);
        if (!isNaN(num) && user?.hospitalId) {
          rx = await api.getPrescriptionByToken(user.hospitalId, num);
        } else {
          rx = await api.getPrescriptionByBooking(decodedText.trim());
        }
      }

      if (rx) {
        setActivePrescription(rx);
        setTokenInput(String(rx.tokenNumber));
        setDispenseNotes('');
        setMessage({ type: 'success', text: `Scanned: Token #${rx.tokenNumber} – ${rx.patientName}` });
      } else {
        throw new Error('Prescription not found.');
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Could not find prescription for the scanned QR code.' });
    } finally {
      setLoading(false);
    }
  };

  const handleDispense = async () => {
    if (!activePrescription) return;
    setDispenseLoading(true);
    try {
      const updated = await api.dispensePrescription(activePrescription.id, dispenseNotes);
      setActivePrescription(updated);
      setRecentDispensations((prev) => [updated, ...prev.filter((p) => p.id !== updated.id)]);
      setMessage({ type: 'success', text: `Medicines for Token #${updated.tokenNumber} (${updated.patientName}) marked as DISPENSED successfully!` });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to dispense prescription.' });
    } finally {
      setDispenseLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 text-white p-8 rounded-3xl shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="space-y-2 z-10">
          <div className="inline-flex items-center space-x-2 text-emerald-400 text-xs font-bold uppercase tracking-wider bg-emerald-950/60 px-3 py-1 rounded-full border border-emerald-500/30">
            <Pill className="w-4 h-4" />
            <span>Hospital Pharmacy Dispensing Console</span>
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">Pharmacy & Medication Dispensing</h1>
          <p className="text-xs text-slate-300 max-w-xl">
            Logged in as <strong className="text-emerald-300">{user?.fullName}</strong> ({user?.hospitalName || 'Hospital Pharmacy'})
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCameraModalOpen(true)}
          className="px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-xl shadow-emerald-500/20 transition flex items-center space-x-2 shrink-0 cursor-pointer"
        >
          <Camera className="w-4 h-4 text-slate-950" />
          <span>Scan Token QR via Camera</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">Lookup Patient Token</h2>
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <span className="absolute left-4 top-3 text-slate-400 font-black text-sm">#</span>
            <input
              type="number"
              min="1"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Enter patient token number e.g. 104"
              className="w-full pl-9 pr-4 py-3 text-sm font-bold rounded-2xl border border-slate-300 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <button
            type="button"
            onClick={() => handleSearch()}
            disabled={loading}
            className="w-full sm:w-auto px-8 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-2xl shadow-md shadow-emerald-600/20 transition cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-2"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? 'Searching...' : 'Search Prescription'}</span>
          </button>
        </div>

        {message && (
          <div
            className={`p-3.5 rounded-2xl text-xs font-semibold flex items-center space-x-2 ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}
      </div>

      {/* Active Prescription Card */}
      {activePrescription && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm p-6 sm:p-8 space-y-6">
          {/* Prescription Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
            <div>
              <div className="flex items-center space-x-3">
                <span className="text-3xl sm:text-4xl font-black text-emerald-600">Token #{activePrescription.tokenNumber}</span>
                <span
                  className={`px-3 py-1 rounded-xl text-xs font-bold ${
                    activePrescription.status === 'DISPENSED'
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-amber-100 text-amber-800 border border-amber-200 animate-pulse'
                  }`}
                >
                  {activePrescription.status}
                </span>
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-1">
                Patient: {activePrescription.patientName}
                {activePrescription.patientPhone && ` (${activePrescription.patientPhone})`}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Prescribed by <strong className="text-slate-800">{activePrescription.doctorName}</strong> ({activePrescription.doctorSpecialization}) • {activePrescription.departmentName}
              </div>
            </div>

            <div className="text-right">
              <div className="text-xs font-bold text-slate-700 bg-slate-100 px-3.5 py-1.5 rounded-xl border border-slate-200 inline-flex items-center space-x-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  Date: {new Date(activePrescription.prescribedAt).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1 font-medium">
                Time: {new Date(activePrescription.prescribedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>

          {/* Diagnosis & Advice */}
          {activePrescription.diagnosis && (
            <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-xs">
              <span className="font-extrabold text-emerald-950 block mb-0.5">Clinical Diagnosis:</span>
              <span className="text-emerald-900 font-medium">{activePrescription.diagnosis}</span>
              {activePrescription.clinicalNotes && (
                <div className="mt-1 text-slate-600">
                  <span className="font-semibold text-slate-800">Doctor Advice: </span>
                  {activePrescription.clinicalNotes}
                </div>
              )}
            </div>
          )}

          {/* Medicines List */}
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <Pill className="w-4 h-4 text-emerald-600" />
              <h3 className="font-extrabold text-xs text-slate-900 uppercase tracking-wide">
                Prescribed Medications ({activePrescription.medicines.length} items)
              </h3>
            </div>

            {/* Mobile Card View for Medications */}
            <div className="block sm:hidden space-y-2.5">
              {activePrescription.medicines.map((item, idx) => (
                <div key={idx} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm text-slate-900">{item.medicineName}</span>
                    <span className="text-[10px] font-black text-slate-400 bg-white px-2 py-0.5 rounded border border-slate-200">
                      #{idx + 1}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 pt-1 border-t border-slate-200/60">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Dosage</span>
                      <span className="font-semibold text-slate-800">{item.dosage || '-'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Schedule</span>
                      <span className="font-bold text-emerald-700">{item.frequency || '-'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Duration</span>
                      <span className="font-semibold text-slate-800">{item.duration || '-'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Instructions</span>
                      <span className="italic text-slate-600">{item.instructions || '-'}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table View */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-200 rounded-2xl overflow-hidden">
                <thead className="bg-slate-100 text-slate-700 font-semibold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">Medicine & Strength</th>
                    <th className="py-3 px-4">Dosage</th>
                    <th className="py-3 px-4">Schedule / Frequency</th>
                    <th className="py-3 px-4">Duration</th>
                    <th className="py-3 px-4">Instructions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {activePrescription.medicines.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-bold text-slate-400">{idx + 1}</td>
                      <td className="py-3 px-4 font-extrabold text-slate-900">{item.medicineName}</td>
                      <td className="py-3 px-4 text-slate-700">{item.dosage || '-'}</td>
                      <td className="py-3 px-4 font-bold text-emerald-700">{item.frequency || '-'}</td>
                      <td className="py-3 px-4 text-slate-700">{item.duration || '-'}</td>
                      <td className="py-3 px-4 text-slate-600 italic">{item.instructions || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Fulfillment Box */}
          <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl space-y-4">
            <h4 className="font-extrabold text-xs text-slate-900 uppercase tracking-wider">Pharmacy Fulfillment</h4>

            {activePrescription.status === 'PRESCRIBED' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Pharmacist Dispensing Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={dispenseNotes}
                    onChange={(e) => setDispenseNotes(e.target.value)}
                    placeholder="e.g. All 3 medicines given. Advised patient on meal timings."
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleDispense}
                  disabled={dispenseLoading}
                  className="w-full sm:w-auto px-8 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md shadow-emerald-600/20 transition flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{dispenseLoading ? 'Updating Status...' : 'Confirm & Mark as Dispensed'}</span>
                </button>
              </div>
            ) : (
              <div className="p-4 bg-emerald-100/70 border border-emerald-300 text-emerald-950 rounded-xl text-xs font-semibold flex items-center justify-between">
                <div>
                  ✅ Dispensed on {new Date(activePrescription.dispensedAt || activePrescription.prescribedAt).toLocaleString()}
                  {activePrescription.dispensedByName && ` by Pharmacist ${activePrescription.dispensedByName}`}
                </div>
                {activePrescription.pharmacistNotes && (
                  <span className="italic">"{activePrescription.pharmacistNotes}"</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Dispensations Table */}
      {recentDispensations.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 uppercase tracking-wide">
                Recent Dispensations Completed Today
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Audit log of fulfilled prescriptions during this shift</p>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-lg">
              {recentDispensations.length} Dispensed
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-200 rounded-2xl overflow-hidden">
              <thead className="bg-slate-100 text-slate-700 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Token</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Doctor</th>
                  <th className="py-3 px-4">Medicines</th>
                  <th className="py-3 px-4">Dispensed Time</th>
                  <th className="py-3 px-4">Pharmacist Notes</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {recentDispensations.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-black text-emerald-700">#{item.tokenNumber}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">{item.patientName}</td>
                    <td className="py-3 px-4 text-slate-600">{item.doctorName}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.medicines?.map((m) => m.medicineName).join(', ') || '-'}
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {item.dispensedAt ? new Date(item.dispensedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                    </td>
                    <td className="py-3 px-4 text-slate-500 italic">{item.pharmacistNotes || '-'}</td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                        <Check className="w-3 h-3 text-emerald-700" />
                        <span>Dispensed</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Live Camera Scanner Modal */}
      <Modal
        isOpen={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        title="Scan Patient Token QR Code"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Hold the patient's Token pass in front of your camera to instantly load their prescription.
          </p>
          <QRCameraScanner
            defaultStage="AUTO"
            allowedStages={['BUILDING', 'ROOM']}
            onScan={(text) => handleCameraScan(text)}
            onClose={() => setCameraModalOpen(false)}
          />
        </div>
      </Modal>
    </div>
  );
};
