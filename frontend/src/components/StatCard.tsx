import React from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  trend?: string;
  color?: 'teal' | 'blue' | 'amber' | 'emerald' | 'rose' | 'slate';
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  color = 'teal',
}) => {
  const colorMap = {
    teal: 'bg-teal-50 text-teal-600 border-teal-200 shadow-teal-600/10',
    blue: 'bg-blue-50 text-blue-600 border-blue-200 shadow-blue-600/10',
    amber: 'bg-amber-50 text-amber-600 border-amber-200 shadow-amber-600/10',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-200 shadow-emerald-600/10',
    rose: 'bg-rose-50 text-rose-600 border-rose-200 shadow-rose-600/10',
    slate: 'bg-slate-50 text-slate-600 border-slate-200 shadow-slate-600/10',
  };

  const gradientBgMap = {
    teal: 'from-teal-500/5 to-transparent',
    blue: 'from-blue-500/5 to-transparent',
    amber: 'from-amber-500/5 to-transparent',
    emerald: 'from-emerald-500/5 to-transparent',
    rose: 'from-rose-500/5 to-transparent',
    slate: 'from-slate-500/5 to-transparent',
  };

  return (
    <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/90 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_32px_-6px_rgba(13,148,136,0.14)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group">
      {/* 3D background subtle glow */}
      <div className={`absolute inset-0 bg-gradient-to-br ${gradientBgMap[color]} opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none`} />

      <div className="flex items-center justify-between relative z-10">
        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">{title}</span>
        {icon && (
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center border shadow-sm ${colorMap[color]} transition-transform duration-300 group-hover:scale-110`}>
            {icon}
          </div>
        )}
      </div>
      <div className="mt-3 text-2xl sm:text-3xl font-black text-slate-900 tracking-tight relative z-10">{value}</div>
      {subtitle && <div className="mt-1 text-xs text-slate-500 font-medium relative z-10">{subtitle}</div>}
    </div>
  );
};
