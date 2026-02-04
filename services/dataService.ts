import { PaperUsageRecord } from '../types';

const DATA_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDG7j4K_cQFE7fQJ3OqMytRaaUIGnAP44d3L7FIRVMJqJBYnVa1TO8bR1bfh-UYFI8Fm4AeGEH4DkV/pub?gid=0&single=true&output=csv';

/**
 * Splits a CSV line correctly handling quotes
 * Example: 'a, "b, c", d' -> ['a', 'b, c', 'd']
 */
const splitCSVLine = (line: string): string[] => {
  // Regex to match CSV fields: quoted strings OR non-comma sequences
  const matches = line.match(/(".*?"|[^",]+)(?=\s*,|\s*$)/g);
  if (!matches) return [];
  
  return matches.map(val => {
    // Remove surrounding quotes and trim
    let clean = val.trim();
    if (clean.startsWith('"') && clean.endsWith('"')) {
      clean = clean.slice(1, -1);
    }
    return clean.trim();
  });
};

/**
 * Safely parses a number string that might contain commas (e.g. "1,000")
 */
const parseNumber = (val: string | undefined): number => {
  if (!val) return 0;
  // Remove commas and convert
  const cleanVal = val.replace(/,/g, '');
  const num = parseInt(cleanVal, 10);
  return isNaN(num) ? 0 : num;
};

const parseCSVLine = (line: string): PaperUsageRecord | null => {
  // Use robust splitter
  const parts = splitCSVLine(line);
  
  // Relaxed check: need at least basic fields. 
  // Allow for potentially fewer columns if data is messy, but safer to check strict length if structure is guaranteed.
  if (parts.length < 5) return null;

  // Mapping columns:
  // 0: date, 1: user_type, 2: department, 3: pages_per_sheet, 4: total_pages, 5: copies, 6: sheet_used
  
  return {
    date: parts[0] || '',
    userType: parts[1] || 'Unknown',
    department: parts[2] || 'General',
    pagesPerSheet: parts[3] || '1',
    totalPages: parseNumber(parts[4]),
    copies: parseNumber(parts[5]),
    sheetUsed: parseNumber(parts[6]), // If column 6 is missing, tries parsing undefined -> 0
  };
};

export const fetchPaperUsageData = async (): Promise<PaperUsageRecord[]> => {
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) {
      throw new Error(`Failed to fetch data: ${response.statusText}`);
    }
    
    const text = await response.text();
    // Split by newline, handle CR/LF
    const lines = text.split(/\r?\n/);
    
    // Remove header row
    const dataLines = lines.slice(1);
    
    const records: PaperUsageRecord[] = dataLines
      .filter(line => line.trim() !== '') // Filter empty lines
      .map(parseCSVLine)
      .filter((record): record is PaperUsageRecord => record !== null && record.date !== '');
      
    return records;
  } catch (error) {
    console.error("Error loading paper usage data:", error);
    return [];
  }
};