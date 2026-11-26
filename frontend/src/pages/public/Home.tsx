import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  Activity,
  ShieldCheck,
  Clock,
  Users,
  ArrowRight,
  BrainCircuit,
  Building2,
  CheckCircle2,
  QrCode,
  Pill,
  FlaskConical,
  Stethoscope,
  Sparkles,
} from 'lucide-react';

export const Home: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-teal-50/70 via-white to-slate-50 py-16 sm:py-24 border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-teal-100/80 text-teal-900 text-xs font-bold mb-6 border border-teal-200 shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-teal-600" />
            <span>Next-Generation Healthcare Flow Management</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-black text-slate-900 tracking-tight leading-tight max-w-4xl mx-auto">
            Say goodbye to waiting rooms with <span className="text-teal-600">QueueLess</span>.
          </h1>

          <p className="mt-6 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Book digital consultation tokens across leading hospitals, monitor your live queue position in real time,
            and arrive right when your doctor is ready.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/hospitals"
              className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-teal-600 text-white font-bold text-sm shadow-lg shadow-teal-600/25 hover:bg-teal-700 transition flex items-center justify-center space-x-2"
            >
              <span>Find Hospitals & Doctors</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            {user ? (
              <Link
                to={
                  user.role === 'Patient'
                    ? '/patient'
                    : user.role === 'Doctor'
                    ? '/doctor'
                    : user.role === 'Pharmacy'
                    ? '/pharmacy'
                    : user.role === 'LabTechnician'
                    ? '/lab'
                    : user.role === 'HospitalAdmin'
                    ? '/hospital'
                    : '/platform'
                }
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-white border border-slate-300 text-slate-800 font-bold text-sm hover:bg-slate-50 transition flex items-center justify-center space-x-2 shadow-xs"
              >
                <Activity className="w-4 h-4 text-teal-600" />
                <span>Go to Your Console</span>
              </Link>
            ) : (
              <Link
                to="/login"
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-white border border-slate-300 text-slate-800 font-bold text-sm hover:bg-slate-50 transition flex items-center justify-center space-x-2 shadow-xs"
              >
                <Users className="w-4 h-4 text-slate-500" />
                <span>Staff & Patient Sign In</span>
              </Link>
            )}
          </div>

          {/* Quick Metrics Bar */}
          <div className="mt-14 max-w-4xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="text-center p-2">
              <div className="text-2xl sm:text-3xl font-black text-slate-900">0 min</div>
              <div className="text-xs text-slate-500 font-medium mt-0.5">Corridor Wait Times</div>
            </div>
            <div className="text-center p-2 border-l border-slate-100">
              <div className="text-2xl sm:text-3xl font-black text-teal-600">100%</div>
              <div className="text-xs text-slate-500 font-medium mt-0.5">Paperless Medical Care</div>
            </div>
            <div className="text-center p-2 border-l border-slate-100">
              <div className="text-2xl sm:text-3xl font-black text-slate-900">2-Stage</div>
              <div className="text-xs text-slate-500 font-medium mt-0.5">Digital QR Verification</div>
            </div>
            <div className="text-center p-2 border-l border-slate-100">
              <div className="text-2xl sm:text-3xl font-black text-emerald-600">Live</div>
              <div className="text-xs text-slate-500 font-medium mt-0.5">Instant Push Updates</div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works 3-Step Journey */}
      <section className="py-16 bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">Simple, Effortless Healthcare Flow</h2>
            <p className="mt-2 text-sm text-slate-500">From appointment booking to pharmacy pickup in three seamless steps.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-6 rounded-3xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 transition relative">
              <div className="w-12 h-12 rounded-2xl bg-teal-100 text-teal-700 font-black text-lg flex items-center justify-center mb-4">
                1
              </div>
              <h3 className="text-lg font-bold text-slate-900">Book Token Online</h3>
              <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                Choose your hospital, specialty, and consulting doctor. Receive your secure two-stage digital QR pass with an accurate arrival window.
              </p>
            </div>

            <div className="p-6 rounded-3xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 transition relative">
              <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-700 font-black text-lg flex items-center justify-center mb-4">
                2
              </div>
              <h3 className="text-lg font-bold text-slate-900">Track Live Queue Position</h3>
              <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                Watch your turn update in real time. Arrive at the hospital, scan at the building entrance kiosk, and head straight to the doctor's room when called.
              </p>
            </div>

            <div className="p-6 rounded-3xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 transition relative">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 font-black text-lg flex items-center justify-center mb-4">
                3
              </div>
              <h3 className="text-lg font-bold text-slate-900">Paperless Care & Pickup</h3>
              <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                Receive electronic prescriptions and diagnostic scan reports directly on your phone. Pick up medications at the pharmacy with a quick QR scan.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Role Consoles Grid */}
      <section className="py-16 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">Dedicated Portals for Every Role</h2>
            <p className="mt-2 text-sm text-slate-500">Secure, role-isolated interfaces designed for hospital staff and patients.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mb-3">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-slate-900 text-base">Doctor Console</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Sequential patient calling, medical history view, and electronic prescription authoring.
                </p>
              </div>
              <Link to="/doctor" className="mt-4 text-xs font-bold text-teal-600 hover:text-teal-700 flex items-center gap-1">
                <span>Doctor Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                  <Pill className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-slate-900 text-base">Pharmacy Dispensary</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Token QR lookup, doctor prescription verification, and recorded dispensation.
                </p>
              </div>
              <Link to="/pharmacy" className="mt-4 text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1">
                <span>Pharmacy Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-2xl bg-cyan-50 text-cyan-600 flex items-center justify-center mb-3">
                  <FlaskConical className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-slate-900 text-base">Diagnostic Lab</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Patient search, MRI / CT / Blood report uploads, and digital record synchronization.
                </p>
              </div>
              <Link to="/lab" className="mt-4 text-xs font-bold text-cyan-600 hover:text-cyan-700 flex items-center gap-1">
                <span>Lab Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                  <Building2 className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-slate-900 text-base">Hospital Admin</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Department & doctor schedules, staff credentials management, and lobby kiosk check-in.
                </p>
              </div>
              <Link to="/hospital" className="mt-4 text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1">
                <span>Hospital Admin</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
