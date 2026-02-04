export interface PaperUsageRecord {
  date: string;
  userType: string;
  department: string;
  pagesPerSheet: string; // "1" or "2"
  totalPages: number;
  copies: number;
  sheetUsed: number;
}

export interface DashboardStats {
  totalSheets: number;
  totalRequests: number;
  sheetsSaved: number; // Estimated saving from 2-up printing
}

export interface ChartDataPoint {
  name: string;
  value: number;
  color?: string;
}

export interface TrendDataPoint {
  date: string;
  sheets: number;
}

export interface DayOfWeekDataPoint {
  day: string;
  sheets: number;
}