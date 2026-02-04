import React from 'react';
import { X, Sparkles, Loader2, Bot } from 'lucide-react';

interface InsightModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLoading: boolean;
  content: string;
}

export const InsightModal: React.FC<InsightModalProps> = ({ isOpen, onClose, isLoading, content }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-emerald-950/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-emerald-100 overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-emerald-50 bg-gradient-to-r from-emerald-50 to-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="bg-gradient-to-br from-emerald-400 to-teal-600 p-2 rounded-lg text-white shadow-md shadow-emerald-200">
              <Bot size={20} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                AI Data Insights
                <Sparkles size={14} className="text-amber-400 animate-pulse" />
              </h3>
              <p className="text-xs text-gray-500 font-medium">Powered by Gemini 3 Flash</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto custom-scrollbar">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 text-center space-y-4">
              <div className="relative">
                <div className="absolute inset-0 bg-emerald-200 rounded-full blur-xl opacity-50 animate-pulse"></div>
                <Loader2 size={48} className="text-emerald-600 animate-spin relative z-10" />
              </div>
              <div>
                <h4 className="text-lg font-semibold text-gray-700">Analyzing Usage Patterns...</h4>
                <p className="text-sm text-gray-500">Calculating efficiency scores and cost-saving opportunities.</p>
              </div>
            </div>
          ) : (
            <div className="prose prose-emerald max-w-none">
              <div className="bg-emerald-50/50 rounded-xl p-5 border border-emerald-100 mb-6">
                <p className="text-sm text-emerald-800 leading-relaxed font-medium whitespace-pre-wrap">
                  {content}
                </p>
              </div>
              <div className="flex gap-2 text-xs text-gray-400 justify-end items-center">
                 <span>Analysis generated based on current filtered view.</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end">
          <button 
            onClick={onClose}
            className="px-5 py-2 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-sm font-medium rounded-xl transition-colors shadow-sm"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};