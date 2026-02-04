import React, { useEffect, useState, useMemo } from 'react';
import { fetchPaperUsageData } from './services/dataService';
import { PaperUsageRecord, ChartDataPoint, TrendDataPoint, DayOfWeekDataPoint } from './types';
import { StatsCard } from './components/StatsCard';
import { UsagePieChart, DepartmentBarChart, DailyTrendChart, DayOfWeekChart } from './components/Charts';
import { InsightModal } from './components/InsightModal';
import { Leaf, FileText, Copy, BarChart3, Loader2, Filter, Calendar, Users, Building2, X, RefreshCw, Coins, CalendarDays, Download, Sparkles } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

const App: React.FC = () => {
  const [data, setData] = useState<PaperUsageRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Filter States
  const [selectedYear, setSelectedYear] = useState<string>('All');
  const [selectedDept, setSelectedDept] = useState<string>('All');
  const [selectedUserType, setSelectedUserType] = useState<string>('All');
  
  // Cost Config
  const [costPerSheet, setCostPerSheet] = useState<number>(0.50);

  // AI Modal States
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState("");

  // Load Data
  useEffect(() => {
    const loadData = async () => {
      try {
        const records = await fetchPaperUsageData();
        setData(records);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  // Helper: Extract Year
  const getYearFromDate = (dateStr: string): string | null => {
    if (!dateStr) return null;
    let d = new Date(dateStr);
    if (isNaN(d.getTime())) {
      const parts = dateStr.split(/[/-]/);
      if (parts.length >= 3) {
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10);
        let yearStr = parts[2].trim();
        if (yearStr.includes(' ')) yearStr = yearStr.split(' ')[0];
        const year = parseInt(yearStr, 10);
        if (year > 1900 && year < 2100 && month >= 1 && month <= 12) return year.toString();
      }
    } else {
        return d.getFullYear().toString();
    }
    return null;
  };

  // Helper: Extract Day Index (0=Sun, 6=Sat)
  const getDayIndex = (dateStr: string): number => {
    let d = new Date(dateStr);
    if (isNaN(d.getTime())) {
      const parts = dateStr.split(/[/-]/);
      if (parts.length >= 3) {
        // Assume DD/MM/YYYY
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10);
        let yearStr = parts[2].trim();
        if (yearStr.includes(' ')) yearStr = yearStr.split(' ')[0];
        const year = parseInt(yearStr, 10);
        d = new Date(year, month - 1, day);
      }
    }
    return isNaN(d.getTime()) ? -1 : d.getDay();
  };

  // Derive Filter Options
  const { years, departments, userTypes } = useMemo(() => {
    const yearsSet = new Set<string>();
    const deptSet = new Set<string>();
    const userTypeSet = new Set<string>();

    data.forEach(item => {
      const y = getYearFromDate(item.date);
      if (y) yearsSet.add(y);
      if (item.department) deptSet.add(item.department.replace(/^"|"$/g, '').trim());
      if (item.userType) userTypeSet.add(item.userType.trim());
    });

    return {
      years: Array.from(yearsSet).sort().reverse(),
      departments: Array.from(deptSet).sort(),
      userTypes: Array.from(userTypeSet).sort()
    };
  }, [data]);

  // Filter Data & Calculate Stats
  const { 
    filteredData,
    totalSheets, 
    totalRequests, 
    pieData, 
    deptData, 
    trendData,
    dayOfWeekData
  } = useMemo(() => {
    // 1. Filter
    const filtered = data.filter(item => {
      const itemYear = getYearFromDate(item.date);
      const itemDept = item.department ? item.department.replace(/^"|"$/g, '').trim() : 'Unknown';
      const itemUserType = item.userType ? item.userType.trim() : 'Unknown';

      const matchYear = selectedYear === 'All' || itemYear === selectedYear;
      const matchDept = selectedDept === 'All' || itemDept === selectedDept;
      const matchUser = selectedUserType === 'All' || itemUserType === selectedUserType;

      return matchYear && matchDept && matchUser;
    });

    if (filtered.length === 0) {
      return { 
        filteredData: [],
        totalSheets: 0, 
        totalRequests: 0, 
        pieData: [], 
        deptData: [], 
        trendData: [],
        dayOfWeekData: []
      };
    }

    // 2. Stats
    const totalSheets = filtered.reduce((sum, item) => sum + item.sheetUsed, 0);
    const totalRequests = filtered.length;

    // 3. Pie Chart
    const pageTypeCount: Record<string, number> = {};
    filtered.forEach(item => {
      const type = item.pagesPerSheet === '2' ? '2 Pages/Sheet' : '1 Page/Sheet';
      pageTypeCount[type] = (pageTypeCount[type] || 0) + item.sheetUsed;
    });
    const pieData: ChartDataPoint[] = Object.keys(pageTypeCount).map(key => ({
      name: key,
      value: pageTypeCount[key]
    }));

    // 4. Bar Chart (Department)
    const deptCount: Record<string, number> = {};
    filtered.forEach(item => {
      let dept = item.department ? item.department.trim() : 'Unknown';
      dept = dept.replace(/^"|"$/g, '');
      if (dept === '') dept = 'Unknown';
      deptCount[dept] = (deptCount[dept] || 0) + item.sheetUsed;
    });
    const deptData: ChartDataPoint[] = Object.keys(deptCount)
      .map(key => ({ name: key, value: deptCount[key] }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);

    // 5. Trend Chart (Time)
    const trendMap: Record<string, number> = {};
    const isSingleYearSelected = selectedYear !== 'All';

    filtered.forEach(item => {
      const year = getYearFromDate(item.date);
      if (year) {
         let key = year;
         if (isSingleYearSelected) {
            let d = new Date(item.date);
            if (isNaN(d.getTime())) {
               // Fallback manual parse
               const parts = item.date.split(/[/-]/);
               if(parts.length >= 2) {
                 const m = parseInt(parts[1], 10);
                 const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                 if(m >=1 && m<=12) key = monthNames[m-1];
               }
            } else {
               const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
               key = monthNames[d.getMonth()];
            }
         }
         trendMap[key] = (trendMap[key] || 0) + item.sheetUsed;
      }
    });

    const trendData: TrendDataPoint[] = Object.keys(trendMap)
      .map(k => ({ date: k, sheets: trendMap[k] }));
    
    if (isSingleYearSelected) {
        const monthOrder = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        trendData.sort((a, b) => monthOrder.indexOf(a.date) - monthOrder.indexOf(b.date));
    } else {
        trendData.sort((a, b) => parseInt(a.date) - parseInt(b.date));
    }

    // 6. Day of Week Analysis
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const dayCounts = new Array(7).fill(0);
    
    filtered.forEach(item => {
       const idx = getDayIndex(item.date);
       if (idx !== -1) {
         dayCounts[idx] += item.sheetUsed;
       }
    });

    // Reorder to start from Monday for business logic (Mon-Sun)
    const reorderedDays: DayOfWeekDataPoint[] = [
       { day: 'Mon', sheets: dayCounts[1] },
       { day: 'Tue', sheets: dayCounts[2] },
       { day: 'Wed', sheets: dayCounts[3] },
       { day: 'Thu', sheets: dayCounts[4] },
       { day: 'Fri', sheets: dayCounts[5] },
       { day: 'Sat', sheets: dayCounts[6] },
       { day: 'Sun', sheets: dayCounts[0] },
    ];
    
    return { filteredData: filtered, totalSheets, totalRequests, pieData, deptData, trendData, dayOfWeekData: reorderedDays };
  }, [data, selectedYear, selectedDept, selectedUserType]);

  const clearFilters = () => {
    setSelectedYear('All');
    setSelectedDept('All');
    setSelectedUserType('All');
  };

  const exportToCSV = () => {
    if (!filteredData.length) return;
    const headers = ['Date', 'User Type', 'Department', 'Pages/Sheet', 'Total Pages', 'Copies', 'Sheet Used'];
    const rows = filteredData.map(item => [
      `"${item.date}"`,
      `"${item.userType}"`,
      `"${item.department}"`,
      `"${item.pagesPerSheet}"`,
      item.totalPages,
      item.copies,
      item.sheetUsed
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `eco_print_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // --- AI Insights Logic ---
  const handleAiInsights = async () => {
    setIsAiModalOpen(true);
    setAiResult(""); // Clear previous result
    setAiLoading(true);

    try {
      if (!filteredData.length) {
        setAiResult("No data available to analyze for the current selection.");
        setAiLoading(false);
        return;
      }

      // 1. Prepare Data Summary for Prompt
      // Prevent token limit by summarizing instead of sending all rows
      const topDept = deptData.length > 0 ? `${deptData[0].name} (${deptData[0].value} sheets)` : 'N/A';
      const duplex = pieData.find(p => p.name === '2 Pages/Sheet')?.value || 0;
      const simplex = pieData.find(p => p.name === '1 Page/Sheet')?.value || 0;
      const duplexRatio = (duplex + simplex) > 0 ? Math.round((duplex / (duplex + simplex)) * 100) : 0;
      const totalCost = totalSheets * costPerSheet;

      const summaryPrompt = `
        Context: You are an environmental data analyst for an organization's "EcoPrint" dashboard.
        
        Analyze the following print usage summary:
        - Total Sheets Used: ${totalSheets.toLocaleString()}
        - Estimated Cost: ${totalCost.toLocaleString()} THB (at ${costPerSheet} THB/sheet)
        - Total Print Requests: ${totalRequests.toLocaleString()}
        - Top Department: ${topDept}
        - Paper Saving Efficiency (Duplex Printing): ${duplexRatio}% of usage is 2-sided.
        - Filter Context: Year=${selectedYear}, Dept=${selectedDept}, User=${selectedUserType}.

        Task: Provide a concise executive summary in plain text (no markdown symbols like # or *). Use the following structure:
        
        1. 🌿 Eco-Score (0-10): Rate the organization's eco-friendliness based on the duplex ratio and volume.
        2. 📊 Key Observation: What stands out in the data? (e.g. high volume in specific dept or low duplex usage).
        3. 💡 Cost Saving Tip: One specific actionable advice to reduce cost/paper.
        4. 🌳 Environmental Impact: Translate the sheet usage into a relatable impact (e.g., trees, water).

        Tone: Professional, encouraging, and eco-conscious. Keep it under 150 words.
      `;

      // 2. Call Gemini API
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: summaryPrompt,
      });
      
      setAiResult(response.text || "Could not generate insights at this time.");

    } catch (error) {
      console.error("AI Generation Error:", error);
      setAiResult("Sorry, I encountered an error while analyzing the data. Please try again later.");
    } finally {
      setAiLoading(false);
    }
  };

  const hasFilters = selectedYear !== 'All' || selectedDept !== 'All' || selectedUserType !== 'All';

  if (loading) {
    return (
      <div className="min-h-screen bg-emerald-50 flex flex-col items-center justify-center">
        <Loader2 className="h-12 w-12 text-emerald-600 animate-spin mb-4" />
        <h2 className="text-xl font-medium text-emerald-800">Loading Eco Data...</h2>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-emerald-50/60 font-sans text-gray-800 pb-12">
      
      {/* 1. Navbar */}
      <nav className="bg-white/90 backdrop-blur-md sticky top-0 z-50 border-b border-emerald-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-3">
              <div className="bg-emerald-500 p-2 rounded-xl shadow-lg shadow-emerald-500/20">
                <Leaf className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-emerald-950 leading-none">
                  EcoPrint
                </h1>
                <span className="text-xs font-medium text-emerald-600 tracking-wider uppercase">Analytics Dashboard</span>
              </div>
            </div>
            
            <div className="hidden md:flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-100">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Live Data
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* 2. Filter Bar */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-emerald-100/50 flex flex-col md:flex-row items-start md:items-center gap-6 justify-between">
          <div className="flex items-center gap-3">
             <div className="bg-emerald-50 p-2.5 rounded-xl">
                <Filter size={20} className="text-emerald-600" />
             </div>
             <div>
               <h2 className="font-semibold text-gray-800">Filters</h2>
               <p className="text-xs text-gray-500">Refine dashboard data</p>
             </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto overflow-x-auto pb-2 sm:pb-0 items-center">
            {/* Year Select */}
            <div className="relative group w-full sm:w-auto min-w-[140px]">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4 group-focus-within:text-emerald-500 transition-colors" />
              <select 
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full pl-9 pr-8 py-2.5 bg-gray-50 hover:bg-white border border-gray-200 focus:border-emerald-500 rounded-xl focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all text-sm appearance-none font-medium text-gray-700 cursor-pointer"
              >
                <option value="All">All Years</option>
                {years.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>

            {/* Department Select */}
            <div className="relative group w-full sm:w-auto min-w-[180px]">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4 group-focus-within:text-emerald-500 transition-colors" />
              <select 
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="w-full pl-9 pr-8 py-2.5 bg-gray-50 hover:bg-white border border-gray-200 focus:border-emerald-500 rounded-xl focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all text-sm appearance-none font-medium text-gray-700 cursor-pointer text-ellipsis"
              >
                <option value="All">All Departments</option>
                {departments.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>

            {/* User Type Select */}
            <div className="relative group w-full sm:w-auto min-w-[140px]">
              <Users className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4 group-focus-within:text-emerald-500 transition-colors" />
              <select 
                 value={selectedUserType}
                 onChange={(e) => setSelectedUserType(e.target.value)}
                 className="w-full pl-9 pr-8 py-2.5 bg-gray-50 hover:bg-white border border-gray-200 focus:border-emerald-500 rounded-xl focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all text-sm appearance-none font-medium text-gray-700 cursor-pointer"
              >
                <option value="All">All Users</option>
                {userTypes.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>

            <div className="h-8 w-px bg-gray-200 hidden sm:block mx-1"></div>

            {/* Action Buttons */}
            <div className="flex gap-2 w-full sm:w-auto">
              <button 
                onClick={clearFilters}
                disabled={!hasFilters}
                className={`flex-1 sm:flex-none flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all justify-center
                  ${hasFilters 
                    ? 'bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 shadow-sm cursor-pointer' 
                    : 'bg-gray-50 text-gray-400 border border-gray-100 cursor-not-allowed opacity-60'
                  }`}
              >
                <RefreshCw size={16} />
              </button>

              <button 
                onClick={exportToCSV}
                className="flex-1 sm:flex-none flex items-center gap-2 px-3 py-2.5 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-sm font-medium shadow-sm transition-all justify-center"
                title="Export CSV"
              >
                <Download size={16} />
                <span className="hidden lg:inline">Export</span>
              </button>

              <button 
                onClick={handleAiInsights}
                className="flex-1 sm:flex-none flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-sm font-medium shadow-md shadow-emerald-200 transition-all justify-center group"
              >
                <Sparkles size={16} className="text-amber-300 group-hover:rotate-12 transition-transform" />
                <span className="hidden sm:inline">AI Insights</span>
                <span className="sm:hidden">Insights</span>
              </button>
            </div>

          </div>
        </div>

        {/* 3. Stats Row */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <StatsCard 
            title="Total Sheets Used" 
            value={totalSheets.toLocaleString()} 
            icon={FileText} 
            trend="Current Filtered View"
            colorClass="bg-emerald-600 text-white shadow-emerald-200"
          />
          <StatsCard 
            title="Est. Total Cost" 
            value={`฿${(totalSheets * costPerSheet).toLocaleString()}`} 
            icon={Coins}
            trend={`@ ฿${costPerSheet}/sheet`}
            colorClass="bg-amber-500 text-white shadow-amber-200"
          />
           <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col justify-center">
             <label className="text-sm font-medium text-gray-500 mb-2">Set Cost Per Sheet (THB)</label>
             <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">฿</span>
                <input 
                  type="number" 
                  step="0.01"
                  min="0"
                  value={costPerSheet} 
                  onChange={(e) => setCostPerSheet(parseFloat(e.target.value) || 0)}
                  className="w-full pl-8 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none font-semibold text-gray-700"
                />
             </div>
           </div>
          <StatsCard 
            title="Print Requests" 
            value={totalRequests.toLocaleString()} 
            icon={Copy}
            trend="Jobs processed"
            colorClass="bg-teal-500 text-white shadow-teal-200"
          />
        </div>

        {/* 4. Main Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Trend Chart (Spans 2 cols) */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-emerald-50 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                  <span className="w-1 h-5 bg-emerald-500 rounded-full"></span>
                  Usage Trends
                </h3>
                <p className="text-sm text-gray-500 ml-3">
                  {selectedYear === 'All' ? 'Yearly Overview' : `Monthly Breakdown for ${selectedYear}`}
                </p>
              </div>
            </div>
            <DailyTrendChart data={trendData} />
          </div>

          {/* Pie Chart (1 col) */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-emerald-50 hover:shadow-md transition-shadow">
            <h3 className="text-lg font-bold text-gray-800 mb-1 flex items-center gap-2">
              <span className="w-1 h-5 bg-teal-500 rounded-full"></span>
              Efficiency Ratio
            </h3>
            <p className="text-sm text-gray-500 mb-6 ml-3">Duplex (2-sided) vs Simplex</p>
            <UsagePieChart data={pieData} />
          </div>
        </div>

        {/* 5. Secondary Charts & Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
           
           {/* Peak Usage Day (New) */}
           <div className="bg-white p-6 rounded-2xl shadow-sm border border-emerald-50 hover:shadow-md transition-shadow">
             <div className="flex items-center justify-between mb-6">
               <div>
                  <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                    <span className="w-1 h-5 bg-amber-500 rounded-full"></span>
                    Peak Usage Days
                  </h3>
                  <p className="text-sm text-gray-500 ml-3">Weekly consumption pattern</p>
               </div>
               <CalendarDays className="text-amber-400 h-5 w-5" />
             </div>
             <DayOfWeekChart data={dayOfWeekData} />
           </div>

           {/* Department Bar Chart (2 cols) */}
           <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-emerald-50 hover:shadow-md transition-shadow">
             <div className="flex items-center justify-between mb-6">
               <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                  <span className="w-1 h-5 bg-lime-500 rounded-full"></span>
                  Top Consumers by Department
               </h3>
             </div>
             <DepartmentBarChart data={deptData} />
           </div>
        </div>
        
        {/* Eco Impact Footer */}
        <div className="bg-gradient-to-r from-emerald-700 to-teal-800 p-8 rounded-2xl shadow-xl text-white flex flex-col md:flex-row items-center justify-between relative overflow-hidden group">
            {/* Decorative background circle */}
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
            
            <div className="flex items-center gap-4 mb-6 md:mb-0">
               <div className="p-4 bg-white/20 backdrop-blur-md rounded-2xl shadow-inner">
                  <Leaf className="h-8 w-8 text-emerald-50" />
               </div>
               <div>
                  <h3 className="text-2xl font-bold">Eco Impact Summary</h3>
                  <p className="text-emerald-100 opacity-90 max-w-lg">
                    By tracking usage, you are taking the first step towards a greener future.
                  </p>
               </div>
            </div>

            <div className="flex gap-6">
              <div className="text-center">
                <span className="block text-4xl font-bold mb-1">{Math.round(totalSheets * 0.005)}</span>
                <span className="text-xs text-emerald-200 uppercase tracking-wider font-semibold">Trees Consumed</span>
              </div>
              <div className="w-px bg-white/20 h-12"></div>
              <div className="text-center">
                <span className="block text-4xl font-bold mb-1">{Math.round(totalSheets * 0.05)}</span>
                <span className="text-xs text-emerald-200 uppercase tracking-wider font-semibold">Kg CO₂ Emitted</span>
              </div>
            </div>
          </div>
      </main>

      {/* AI Modal Component */}
      <InsightModal 
         isOpen={isAiModalOpen} 
         onClose={() => setIsAiModalOpen(false)} 
         isLoading={aiLoading}
         content={aiResult}
      />
    </div>
  );
};

export default App;