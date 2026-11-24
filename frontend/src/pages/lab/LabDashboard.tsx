import React, { useState } from 'react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { MedicalReport, PatientSearchResult, PatientUnifiedHistory } from '../../types';
import { Modal } from '../../components/Modal';
import {
  FlaskConical,
  Search,
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Calendar,
  User,
  Clock,
  Eye,
  Building,
  RefreshCw,
  FolderOpen,
} from 'lucide-react';

const TEST_CATEGORIES = [
  'X-Ray',
  'MRI',
  'CT Scan',
  'Ultrasound',
  'Blood Test',
  'Pathology',
  'ECG',
  'Urine Analysis',
  'Biopsy',
  'General Report',
];

export const LabDashboard: React.FC = () => {
  const { user } = useAuth();

  // Patient search state
  const [patientSearchQuery, setPatientSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PatientSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<PatientSearchResult | null>(null);

  // Form state
  const [reportTitle, setReportTitle] = useState('');
  const [reportType, setReportType] = useState('Blood Test');
  const [testDate, setTestDate] = useState(new Date().toISOString().split('T')[0]);
  const [findings, setFindings] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<{
    name: string;
    type: string;
    size: number;
    base64: string;
  } | null>(null);

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [recentUploads, setRecentUploads] = useState<MedicalReport[]>([]);

  // Preview modals
  const [previewReport, setPreviewReport] = useState<MedicalReport | null>(null);
  const [patientHistoryModalOpen, setPatientHistoryModalOpen] = useState(false);
  const [patientHistory, setPatientHistory] = useState<PatientUnifiedHistory | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Handle patient search
  const handleSearchPatient = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!patientSearchQuery.trim()) return;

    setIsSearching(true);
    setMessage(null);
    try {
      const results = await api.searchPatients(patientSearchQuery.trim(), user?.hospitalId);
      setSearchResults(results);
      if (results.length === 0) {
        setMessage({ type: 'error', text: 'No matching patients found. Try searching by full name, email, or token #.' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to search patients.' });
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectPatient = (patient: PatientSearchResult) => {
    setSelectedPatient(patient);
    setSearchResults([]);
    setMessage({ type: 'success', text: `Selected patient: ${patient.fullName}` });
  };

  // View selected patient's full medical history
  const handleViewPatientHistory = async () => {
    if (!selectedPatient) return;
    setLoadingHistory(true);
    setPatientHistoryModalOpen(true);
    try {
      const history = await api.getPatientUnifiedHistory(selectedPatient.id);
      setPatientHistory(history);
    } catch (err: any) {
      setMessage({ type: 'error', text: 'Failed to load patient medical history.' });
    } finally {
      setLoadingHistory(false);
    }
  };

  // File upload handler (convert to Base64 data URL)
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'File size must be under 15MB.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setAttachmentFile({
        name: file.name,
        type: file.type,
        size: file.size,
        base64: reader.result as string,
      });
      setMessage({ type: 'success', text: `Attached file: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)` });
    };
    reader.onerror = () => {
      setMessage({ type: 'error', text: 'Failed to read file.' });
    };
    reader.readAsDataURL(file);
  };

  // Submit report upload
  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) {
      setMessage({ type: 'error', text: 'Please search and select a patient first.' });
      return;
    }
    if (!user?.hospitalId) {
      setMessage({ type: 'error', text: 'Hospital context missing from your account.' });
      return;
    }
    if (!reportTitle.trim()) {
      setMessage({ type: 'error', text: 'Please enter a report title.' });
      return;
    }

    setSubmitting(true);
    setMessage(null);
    try {
      const created = await api.uploadMedicalReport({
        patientUserId: selectedPatient.id,
        hospitalId: user.hospitalId,
        reportType,
        reportTitle: reportTitle.trim(),
        clinicalFindings: findings.trim() || undefined,
        reportDate: new Date(testDate).toISOString(),
        fileBase64: attachmentFile?.base64 || undefined,
        mimeType: attachmentFile?.type || undefined,
        fileName: attachmentFile?.name || undefined,
        fileSize: attachmentFile?.size || undefined,
      });

      setMessage({ type: 'success', text: `Diagnostic report "${created.reportTitle}" successfully uploaded and linked to ${selectedPatient.fullName}'s medical history!` });
      setRecentUploads((prev) => [created, ...prev]);

      // Reset form
      setReportTitle('');
      setFindings('');
      setAttachmentFile(null);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to upload diagnostic report.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-white/10 backdrop-blur-md rounded-xl">
              <FlaskConical className="h-8 w-8 text-emerald-100" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Diagnostic & Pathology Lab Console</h1>
              <p className="text-emerald-100 text-sm mt-0.5">
                Upload diagnostic scan reports, laboratory test results, and manage patient cross-hospital diagnostics
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/20">
          <Building className="h-4 w-4 text-emerald-200" />
          <div>
            <div className="font-semibold">{user?.fullName || 'Lab Technician'}</div>
            <div className="text-emerald-200">Authorized Lab Technician</div>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {message && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 text-sm font-medium ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Main Grid: Patient Search & Upload Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Step 1: Patient Search & Selection (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Search className="h-5 w-5 text-emerald-600" />
                Step 1: Find Patient
              </h2>
              {selectedPatient && (
                <button
                  type="button"
                  onClick={() => setSelectedPatient(null)}
                  className="text-xs text-slate-500 hover:text-slate-800 underline"
                >
                  Clear
                </button>
              )}
            </div>

            <form onSubmit={handleSearchPatient} className="flex gap-2">
              <input
                type="text"
                placeholder="Name, email, phone, or token #"
                value={patientSearchQuery}
                onChange={(e) => setPatientSearchQuery(e.target.value)}
                className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSearching || !patientSearchQuery.trim()}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl flex items-center gap-1.5 transition-colors"
              >
                {isSearching ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Find
              </button>
            </form>

            {/* Search Results Dropdown/List */}
            {searchResults.length > 0 && (
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {searchResults.map((pt) => (
                  <button
                    key={pt.id}
                    onClick={() => handleSelectPatient(pt)}
                    className="w-full text-left p-3 hover:bg-emerald-50/70 transition-colors flex items-center justify-between"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 text-sm">{pt.fullName}</div>
                      <div className="text-xs text-slate-500">{pt.phoneNumber || pt.email}</div>
                      {pt.latestHospitalName && (
                        <div className="text-xs text-emerald-600 font-medium">{pt.latestHospitalName}</div>
                      )}
                    </div>
                    {pt.latestTokenNumber ? (
                      <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-lg">
                        Token #{pt.latestTokenNumber}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">Registered</span>
                    )}
                  </button>
                ))}
              </div>
            )}

            {/* Selected Patient Card */}
            {selectedPatient ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                      Active Patient Selected
                    </div>
                    <div className="text-base font-bold text-slate-900 mt-0.5">{selectedPatient.fullName}</div>
                  </div>
                  {selectedPatient.latestTokenNumber && (
                    <span className="px-3 py-1 bg-emerald-600 text-white text-xs font-bold rounded-lg shadow-sm">
                      Token #{selectedPatient.latestTokenNumber}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                  <div>
                    <span className="text-slate-400">Phone:</span> {selectedPatient.phoneNumber || 'N/A'}
                  </div>
                  <div>
                    <span className="text-slate-400">Email:</span> {selectedPatient.email || 'N/A'}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleViewPatientHistory}
                  className="w-full mt-2 py-2 px-3 bg-white hover:bg-slate-50 border border-emerald-300 text-emerald-800 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-emerald-600" />
                  View Full Medical History & Past Reports
                </button>
              </div>
            ) : (
              <div className="p-6 border border-dashed border-slate-300 rounded-xl text-center text-slate-400 space-y-2">
                <User className="h-8 w-8 mx-auto text-slate-300" />
                <p className="text-xs">Search and select a patient to attach diagnostic and lab test reports.</p>
              </div>
            )}
          </div>

          {/* Quick Lab Test Presets */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Quick Test Categories</h3>
            <div className="flex flex-wrap gap-1.5">
              {TEST_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setReportType(cat)}
                  className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-colors ${
                    reportType === cat
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Step 2: Diagnostic Report Upload Form (7 cols) */}
        <div className="lg:col-span-7">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UploadCloud className="h-5 w-5 text-emerald-600" />
                Step 2: Upload Test / Scan Report
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Reports uploaded here will instantly reflect in the patient's unified medical record and become visible to any consulting doctor across all hospitals.
              </p>
            </div>

            <form onSubmit={handleSubmitReport} className="space-y-4">
              {/* Report Title & Category */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Report Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Chest X-Ray (PA View), Full Blood Count"
                    value={reportTitle}
                    onChange={(e) => setReportTitle(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Test Category <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                  >
                    {TEST_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Test Date */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Test / Scan Date <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="date"
                    required
                    value={testDate}
                    onChange={(e) => setTestDate(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Findings & Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Clinical Findings & Technician Remarks
                </label>
                <textarea
                  rows={3}
                  placeholder="Summary of lab observations, normal/abnormal parameters, radiologist impressions..."
                  value={findings}
                  onChange={(e) => setFindings(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none resize-none"
                />
              </div>

              {/* File Upload Zone */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Scan Document / Report File (PDF or Image, max 15MB)
                </label>
                <div className="border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-2xl p-6 text-center transition-colors bg-slate-50/50">
                  {attachmentFile ? (
                    <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-emerald-100 text-emerald-700 rounded-lg">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="text-left">
                          <div className="text-xs font-bold text-slate-800">{attachmentFile.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {(attachmentFile.size / 1024 / 1024).toFixed(2)} MB • {attachmentFile.type || 'Document'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAttachmentFile(null)}
                        className="text-xs text-red-600 hover:text-red-700 font-medium px-2 py-1"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <UploadCloud className="h-8 w-8 mx-auto text-slate-400" />
                      <div className="text-xs text-slate-600">
                        <label className="font-semibold text-emerald-600 hover:underline cursor-pointer">
                          Click to browse
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            onChange={handleFileChange}
                            className="hidden"
                          />
                        </label>{' '}
                        or drag and drop diagnostic files
                      </div>
                      <p className="text-[11px] text-slate-400">Supported: JPG, PNG, DICOM exports, PDF up to 15MB</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting || !selectedPatient || !reportTitle.trim()}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold rounded-xl shadow-md shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all"
                >
                  {submitting ? (
                    <>
                      <RefreshCw className="h-5 w-5 animate-spin" />
                      Uploading & Registering Report...
                    </>
                  ) : (
                    <>
                      <UploadCloud className="h-5 w-5" />
                      Upload Official Diagnostic Report
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Recent Uploads Section */}
      {recentUploads.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Clock className="h-5 w-5 text-emerald-600" />
            Recent Session Uploads
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Test Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentUploads.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4 font-bold text-slate-900">{rep.reportTitle}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                        {rep.reportType}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{rep.patientName || selectedPatient?.fullName || 'Patient'}</td>
                    <td className="py-3 px-4 text-slate-500">
                      {new Date(rep.reportDate).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Uploaded
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setPreviewReport(rep)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold inline-flex items-center gap-1"
                      >
                        <Eye className="h-3 w-3" />
                        Preview
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Report Preview Modal */}
      {previewReport && (
        <Modal
          isOpen={!!previewReport}
          onClose={() => setPreviewReport(null)}
          title={`Report: ${previewReport.reportTitle}`}
        >
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl text-xs">
              <div>
                <span className="text-slate-400">Category:</span>{' '}
                <span className="font-semibold text-slate-800">{previewReport.reportType}</span>
              </div>
              <div>
                <span className="text-slate-400">Date:</span>{' '}
                <span className="font-semibold text-slate-800">
                  {new Date(previewReport.reportDate).toLocaleDateString()}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Patient:</span>{' '}
                <span className="font-semibold text-slate-800">{previewReport.patientName}</span>
              </div>
              <div>
                <span className="text-slate-400">Hospital:</span>{' '}
                <span className="font-semibold text-slate-800">{previewReport.hospitalName}</span>
              </div>
            </div>

            {previewReport.clinicalFindings && (
              <div>
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Findings / Observations
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 whitespace-pre-wrap text-xs">
                  {previewReport.clinicalFindings}
                </div>
              </div>
            )}

            {previewReport.fileBase64 && (
              <div>
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Attached Scan Document
                </div>
                {previewReport.mimeType?.includes('image') || previewReport.fileBase64.startsWith('data:image') ? (
                  <div className="rounded-xl overflow-hidden border border-slate-200 max-h-96 flex items-center justify-center bg-slate-900">
                    <img
                      src={previewReport.fileBase64}
                      alt={previewReport.reportTitle}
                      className="max-h-96 max-w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <FileText className="h-6 w-6 text-emerald-600" />
                      <div>
                        <div className="font-semibold text-xs text-slate-800">
                          {previewReport.fileName || 'Diagnostic Document.pdf'}
                        </div>
                        <div className="text-[11px] text-slate-400">{previewReport.mimeType || 'application/pdf'}</div>
                      </div>
                    </div>
                    <a
                      href={previewReport.fileBase64}
                      download={previewReport.fileName || 'diagnostic-report.pdf'}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
                    >
                      Download
                    </a>
                  </div>
                )}
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setPreviewReport(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl font-semibold text-xs"
              >
                Close Preview
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Patient Medical History Drawer / Modal */}
      {patientHistoryModalOpen && (
        <Modal
          isOpen={patientHistoryModalOpen}
          onClose={() => setPatientHistoryModalOpen(false)}
          title={`Medical Record: ${selectedPatient?.fullName || 'Patient'}`}
        >
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            {loadingHistory ? (
              <div className="py-12 text-center text-slate-400">
                <RefreshCw className="h-8 w-8 animate-spin mx-auto text-emerald-600 mb-2" />
                <p className="text-xs">Fetching cross-hospital unified medical history...</p>
              </div>
            ) : patientHistory ? (
              <div className="space-y-6">
                {/* Reports section */}
                <div>
                  <h3 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-2">
                    <FlaskConical className="h-4 w-4 text-emerald-600" />
                    Diagnostic & Lab Reports ({patientHistory.medicalReports.length})
                  </h3>
                  {patientHistory.medicalReports.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No previous lab or scan reports on file.</p>
                  ) : (
                    <div className="space-y-2">
                      {patientHistory.medicalReports.map((rep) => (
                        <div
                          key={rep.id}
                          className="p-3 border border-slate-200 rounded-xl flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-800">{rep.reportTitle}</div>
                            <div className="text-[11px] text-slate-500">
                              {rep.reportType} • {rep.hospitalName} • {new Date(rep.reportDate).toLocaleDateString()}
                            </div>
                          </div>
                          {rep.fileBase64 && (
                            <button
                              onClick={() => {
                                setPatientHistoryModalOpen(false);
                                setPreviewReport(rep);
                              }}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-semibold text-xs"
                            >
                              View File
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Prescriptions section */}
                <div>
                  <h3 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-emerald-600" />
                    Doctor Prescriptions ({patientHistory.prescriptions.length})
                  </h3>
                  {patientHistory.prescriptions.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No prescriptions found.</p>
                  ) : (
                    <div className="space-y-2">
                      {patientHistory.prescriptions.map((rx) => (
                        <div key={rx.id} className="p-3 border border-slate-200 rounded-xl text-xs space-y-1">
                          <div className="flex justify-between font-bold text-slate-800">
                            <span>Dr. {rx.doctorName} ({rx.hospitalName})</span>
                            <span className="text-slate-500">{new Date(rx.prescribedAt).toLocaleDateString()}</span>
                          </div>
                          <div className="text-slate-600">Diagnosis: {rx.diagnosis || 'General checkup'}</div>
                          <div className="text-[11px] text-slate-500">
                            {rx.medicines.length} item(s): {rx.medicines.map((i) => i.medicineName).join(', ')}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">No medical data available.</p>
            )}

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setPatientHistoryModalOpen(false)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl font-semibold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
export default LabDashboard;
