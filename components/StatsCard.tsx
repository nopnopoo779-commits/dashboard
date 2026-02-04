import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: string;
  colorClass?: string;
}

export const StatsCard: React.FC<StatsCardProps> = ({ title, value, icon: Icon, trend, colorClass = "bg-emerald-500 text-white" }) => {
  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 relative overflow-hidden">
      <div className="flex justify-between items-start z-10 relative">
        <div>
          <p className="text-sm font-medium text-gray-500 mb-2 uppercase tracking-wide">{title}</p>
          <h3 className="text-4xl font-bold text-gray-800 tracking-tight">{value}</h3>
          {trend && <div className="flex items-center gap-1 mt-3">
             <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
             <p className="text-xs text-gray-500 font-medium">{trend}</p>
          </div>}
        </div>
        <div className={`p-4 rounded-xl shadow-lg ${colorClass}`}>
          <Icon size={24} strokeWidth={2.5} />
        </div>
      </div>
    </div>
  );
};