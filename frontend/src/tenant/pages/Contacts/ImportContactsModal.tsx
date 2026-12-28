import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { tenantWebApi } from '@/shared/utils/api';
import { sanitizePhone, isValidPhone } from '@/shared/utils/validators';

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface ParsedContact {
  id: string;
  name: string;
  phone: string;
  rawPhone: string;
  email: string;
  isValid: boolean;
  selected: boolean;
}

export const ImportContactsModal: React.FC<Props> = ({ open, onClose, onSuccess }) => {
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [columnMapping, setColumnMapping] = useState<{ nameIdx: number; phoneIdx: number; emailIdx: number }>({
    nameIdx: -1,
    phoneIdx: -1,
    emailIdx: -1,
  });
  const [parsedRows, setParsedRows] = useState<string[][]>([]);
  const [extractedContacts, setExtractedContacts] = useState<ParsedContact[]>([]);
  const [filterValidOnly, setFilterValidOnly] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [importProgress, setImportProgress] = useState<{
    current: number;
    total: number;
    percent: number;
    batch: number;
    totalBatches: number;
  } | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleModalClose = () => {
    if (uploading) return;
    setFile(null);
    setFileName('');
    setHeaders([]);
    setColumnMapping({ nameIdx: -1, phoneIdx: -1, emailIdx: -1 });
    setParsedRows([]);
    setExtractedContacts([]);
    setResult(null);
    setErrorMsg('');
    setImportProgress(null);
    onClose();
  };

  if (!open) return null;

  // Simple CSV line parser that respects quotes
  const parseCSVLine = (text: string): string[] => {
    const result: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '"') {
        if (inQuotes && text[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if ((c === ',' || c === '\t' || c === ';' || c === '|') && !inQuotes) {
        result.push(cur.trim());
        cur = '';
      } else {
        cur += c;
      }
    }
    result.push(cur.trim());
    return result;
  };

  const handleParsedRows = (allRows: string[][]) => {
    if (allRows.length === 0) {
      setErrorMsg('The uploaded file has no data rows.');
      return;
    }

    const firstLineCols = allRows[0].map((h) => h.replace(/^["']|["']$/g, '').trim());

    // Check if first line contains actual data (e.g. valid phone numbers) rather than headers
    const isFirstLineData = firstLineCols.some((col) => isValidPhone(sanitizePhone(col)));

    let rawHeaders: string[] = [];
    let dataRows: string[][] = [];

    if (isFirstLineData) {
      // First line is already contact data
      rawHeaders = firstLineCols.map((_, i) => `Column ${i + 1}`);
      dataRows = allRows;
    } else {
      rawHeaders = firstLineCols;
      dataRows = allRows.slice(1);
    }

    setHeaders(rawHeaders);

    // Guess column mapping
    let nameIdx = -1;
    let phoneIdx = -1;
    let emailIdx = -1;

    rawHeaders.forEach((h, idx) => {
      const lower = h.toLowerCase();
      if (phoneIdx === -1 && (lower.includes('phone') || lower.includes('mobile') || lower.includes('whatsapp') || lower.includes('number') || lower.includes('contact') || lower.includes('cell') || lower.includes('ph'))) {
        phoneIdx = idx;
      } else if (nameIdx === -1 && (lower.includes('name') || lower.includes('customer') || lower.includes('user') || lower.includes('client') || lower.includes('lead') || lower.includes('person'))) {
        nameIdx = idx;
      } else if (emailIdx === -1 && (lower.includes('email') || lower.includes('mail'))) {
        emailIdx = idx;
      }
    });

    // If headers weren't obvious, inspect data values in first row
    if (dataRows.length > 0) {
      const sampleRow = dataRows[0];
      if (phoneIdx === -1) {
        sampleRow.forEach((val, idx) => {
          if (phoneIdx === -1 && isValidPhone(sanitizePhone(val))) {
            phoneIdx = idx;
          }
        });
      }
      if (nameIdx === -1) {
        sampleRow.forEach((val, idx) => {
          if (idx !== phoneIdx && idx !== emailIdx && val.length > 1 && !isValidPhone(sanitizePhone(val)) && !val.includes('@')) {
            nameIdx = idx;
          }
        });
      }
      if (emailIdx === -1) {
        sampleRow.forEach((val, idx) => {
          if (val.includes('@') && val.includes('.')) {
            emailIdx = idx;
          }
        });
      }
    }

    // Fallbacks
    if (nameIdx === -1 && rawHeaders.length > 0) nameIdx = 0;
    if (phoneIdx === -1 && rawHeaders.length > 1) phoneIdx = 1;
    if (phoneIdx === -1 && rawHeaders.length === 1) phoneIdx = 0;

    const mapping = { nameIdx, phoneIdx, emailIdx };
    setColumnMapping(mapping);
    setParsedRows(dataRows);
    buildExtractedContacts(dataRows, mapping);
  };

  const processFile = (selected: File) => {
    if (!selected) return;

    const lowerName = selected.name.toLowerCase();
    const isExcel = lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls');

    setFile(selected);
    setFileName(selected.name);
    setResult(null);
    setErrorMsg('');

    // Direct Excel (.xlsx / .xls) parsing via SheetJS
    if (isExcel) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const data = new Uint8Array(evt.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          if (!firstSheetName) {
            setErrorMsg('The Excel workbook contains no sheets.');
            return;
          }
          const worksheet = workbook.Sheets[firstSheetName];
          const rows: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
          if (!rows || rows.length === 0) {
            setErrorMsg('The Excel sheet is empty.');
            return;
          }
          const stringRows = rows
            .map((r) => r.map((cell) => (cell !== null && cell !== undefined ? String(cell).trim() : '')))
            .filter((r) => r.some((cell) => cell.length > 0));

          if (stringRows.length === 0) {
            setErrorMsg('No data rows found in the Excel workbook.');
            return;
          }

          handleParsedRows(stringRows);
        } catch (err: any) {
          setErrorMsg('Failed to read Excel workbook: ' + (err.message || 'Unknown error'));
        }
      };
      reader.onerror = () => {
        setErrorMsg('Failed to read file. Please check file permissions or try again.');
      };
      reader.readAsArrayBuffer(selected);
      return;
    }

    // Standard CSV / TXT / TSV parsing
    const reader = new FileReader();
    reader.onload = (evt) => {
      let text = (evt.target?.result as string) || '';
      // Strip UTF-8 BOM if present
      text = text.replace(/^\uFEFF/, '');
      const lines = text.split(/\r\n|\r|\n/).filter((l) => l.trim().length > 0);
      if (lines.length === 0) {
        setErrorMsg('The selected CSV file is empty.');
        return;
      }

      const allRows = lines.map((l) => parseCSVLine(l)).filter((r) => r.some((c) => c.length > 0));
      if (allRows.length === 0) {
        setErrorMsg('No data rows found in the CSV file.');
        return;
      }

      handleParsedRows(allRows);
    };

    reader.onerror = () => {
      setErrorMsg('Failed to read the file. Please check file permissions or try again.');
    };

    reader.readAsText(selected);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      processFile(selected);
    }
    e.target.value = '';
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const buildExtractedContacts = (
    rows: string[][],
    mapping: { nameIdx: number; phoneIdx: number; emailIdx: number }
  ) => {
    const list: ParsedContact[] = rows.map((row, idx) => {
      const nameRaw = mapping.nameIdx >= 0 ? (row[mapping.nameIdx] || '').trim() : '';
      const phoneRaw = mapping.phoneIdx >= 0 ? (row[mapping.phoneIdx] || '').trim() : '';
      const emailRaw = mapping.emailIdx >= 0 ? (row[mapping.emailIdx] || '').trim() : '';

      const sanitized = sanitizePhone(phoneRaw);
      const valid = isValidPhone(sanitized);

      return {
        id: `row-${idx}`,
        name: nameRaw || `Contact #${idx + 1}`,
        phone: sanitized,
        rawPhone: phoneRaw,
        email: emailRaw,
        isValid: valid,
        selected: valid,
      };
    });

    setExtractedContacts(list);
  };

  const handleMappingChange = (type: 'nameIdx' | 'phoneIdx' | 'emailIdx', newIdx: number) => {
    const updated = { ...columnMapping, [type]: newIdx };
    setColumnMapping(updated);
    buildExtractedContacts(parsedRows, updated);
  };

  const toggleSelectAll = (checked: boolean) => {
    setExtractedContacts((prev) =>
      prev.map((c) => (c.isValid ? { ...c, selected: checked } : c))
    );
  };

  const toggleContact = (id: string) => {
    setExtractedContacts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, selected: !c.selected } : c))
    );
  };

  const selectedCount = extractedContacts.filter((c) => c.selected).length;
  const validCount = extractedContacts.filter((c) => c.isValid).length;

  const handleDownloadSample = () => {
    const sample = "Name,Phone Number,Email\nRahul Sharma,+919876543210,rahul@example.com\nPriya Patel,9823456789,priya@example.com\nAmit Verma,+918877665544,amit@example.com";
    const blob = new Blob([sample], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sample_contacts.csv';
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const handleDownloadExcelSample = () => {
    const wsData = [
      ['Name', 'Phone Number', 'Email'],
      ['Rahul Sharma', '+919876543210', 'rahul@example.com'],
      ['Priya Patel', '9823456789', 'priya@example.com'],
      ['Amit Verma', '+918877665544', 'amit@example.com'],
    ];
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Contacts');
    XLSX.writeFile(wb, 'sample_contacts.xlsx');
  };

  const handleImport = async () => {
    const toImport = extractedContacts
      .filter((c) => c.selected && c.isValid)
      .map((c) => ({
        name: c.name,
        phone: c.phone,
        email: c.email || undefined,
      }));

    if (toImport.length === 0) {
      setErrorMsg('No valid contacts selected to import.');
      return;
    }

    setUploading(true);
    setErrorMsg('');

    const BATCH_SIZE = 300;
    const totalBatches = Math.ceil(toImport.length / BATCH_SIZE);
    let totalImported = 0;
    let totalUpdated = 0;

    setImportProgress({
      current: 0,
      total: toImport.length,
      percent: 0,
      batch: 1,
      totalBatches,
    });

    try {
      for (let i = 0; i < totalBatches; i++) {
        const chunk = toImport.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE);
        const res = await tenantWebApi.post('/contacts/import', { contacts: chunk });

        totalImported += (res.data?.imported ?? res.data?.imported_count ?? chunk.length);
        totalUpdated += (res.data?.updated ?? res.data?.skipped_count ?? 0);

        const processed = Math.min((i + 1) * BATCH_SIZE, toImport.length);
        setImportProgress({
          current: processed,
          total: toImport.length,
          percent: Math.round((processed / toImport.length) * 100),
          batch: Math.min(i + 2, totalBatches),
          totalBatches,
        });
      }

      setResult({
        success: true,
        total: toImport.length,
        total_rows: toImport.length,
        imported_count: totalImported,
        skipped_count: totalUpdated,
        errors: [],
      });
      onSuccess();
    } catch (err: any) {
      console.error('Import error:', err);
      setErrorMsg(err.response?.data?.message || 'Import failed. Please try again.');
    } finally {
      setUploading(false);
      setImportProgress(null);
    }
  };

  const displayedContacts = filterValidOnly
    ? extractedContacts.filter((c) => c.isValid)
    : extractedContacts;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 z-50 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl max-w-3xl w-full p-5 sm:p-6 space-y-5 text-slate-100 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <span>📥</span> Import Contacts from Excel or CSV
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Upload an Excel (.xlsx / .xls) or CSV file to automatically extract and preview contact names and WhatsApp numbers
            </p>
          </div>
          <button
            onClick={handleModalClose}
            disabled={uploading}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center text-sm font-bold transition disabled:opacity-30 disabled:cursor-not-allowed"
          >
            ✕
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-800/80 text-rose-200 text-xs flex items-center justify-between shrink-0">
            <span>⚠️ {errorMsg}</span>
            <button onClick={() => setErrorMsg('')} className="text-xs font-bold text-rose-400">✕</button>
          </div>
        )}

        {/* Real-time Import Progress Bar */}
        {uploading && importProgress && (
          <div className="p-4 rounded-xl bg-indigo-950/60 border border-indigo-500/40 text-indigo-100 text-xs space-y-2 shrink-0 shadow-lg">
            <div className="flex items-center justify-between">
              <span className="font-bold flex items-center gap-2 text-indigo-300">
                <svg className="animate-spin h-3.5 w-3.5 text-indigo-400" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                </svg>
                Processing batch {importProgress.batch} of {importProgress.totalBatches}...
              </span>
              <span className="font-mono text-xs font-bold text-emerald-400">
                {importProgress.current.toLocaleString()} / {importProgress.total.toLocaleString()} ({importProgress.percent}%)
              </span>
            </div>
            <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden">
              <div
                className="bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-400 h-2.5 rounded-full transition-all duration-300 ease-out"
                style={{ width: `${importProgress.percent}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400 flex items-center justify-between">
              <span>Importing in safe batches to prevent server timeouts</span>
              <span className="text-indigo-300 font-medium">Please do not close this window</span>
            </p>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {!result ? (
            <>
              {/* File Upload / Drag & Drop Zone */}
              <div
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`p-6 rounded-2xl border-2 border-dashed transition-all duration-200 cursor-pointer text-center select-none ${
                  isDragging
                    ? 'border-indigo-400 bg-indigo-500/15 scale-[1.01] shadow-lg shadow-indigo-500/10'
                    : fileName
                    ? 'border-emerald-500/60 bg-emerald-500/5 hover:border-emerald-400'
                    : 'border-slate-700 hover:border-indigo-500/80 bg-slate-950/60 hover:bg-slate-950'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  id="csv-file-input"
                  accept=".xlsx,.xls,.csv,.txt,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,text/plain"
                  onChange={handleFileInputChange}
                  className="hidden"
                />
                <div className="flex flex-col items-center justify-center gap-2 pointer-events-none">
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
                      isDragging
                        ? 'bg-indigo-500 text-white scale-110 animate-bounce'
                        : fileName
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                    }`}
                  >
                    {isDragging ? (
                      <span className="text-xl">📥</span>
                    ) : fileName ? (
                      <span className="text-xl">✓</span>
                    ) : (
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                      </svg>
                    )}
                  </div>
                  <div>
                    <span className={`text-sm font-bold block ${isDragging ? 'text-indigo-300' : fileName ? 'text-emerald-300' : 'text-slate-200'}`}>
                      {isDragging
                        ? 'Drop your Excel or CSV file here!'
                        : fileName
                        ? `Selected File: ${fileName}`
                        : 'Click to upload or drag & drop Excel / CSV file'}
                    </span>
                    <span className="text-xs text-slate-400 mt-1 block">
                      {fileName
                        ? 'Click or drop another file to replace'
                        : 'Supports Excel (.xlsx, .xls) and CSV (.csv, .txt) files with Name, Phone / WhatsApp, and optional Email'}
                    </span>
                  </div>

                  <div className="mt-1 pointer-events-auto flex items-center justify-center gap-2 flex-wrap" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={handleDownloadExcelSample}
                      className="text-xs text-emerald-400 hover:text-emerald-300 underline font-medium inline-flex items-center gap-1.5 py-1 px-2 rounded hover:bg-emerald-500/10 transition"
                    >
                      <span>📊</span> Download Excel (.xlsx) Template
                    </button>
                    <span className="text-slate-600">|</span>
                    <button
                      type="button"
                      onClick={handleDownloadSample}
                      className="text-xs text-indigo-400 hover:text-indigo-300 underline font-medium inline-flex items-center gap-1.5 py-1 px-2 rounded hover:bg-indigo-500/10 transition"
                    >
                      <span>📄</span> Download CSV Template
                    </button>
                  </div>
                </div>
              </div>

              {/* Column Mapping Selector */}
              {headers.length > 0 && (
                <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200">Detected Column Mapping</span>
                    <span className="text-[11px] text-slate-500">Auto-matched from CSV headers</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                        Contact Name Column
                      </label>
                      <select
                        value={columnMapping.nameIdx}
                        onChange={(e) => handleMappingChange('nameIdx', parseInt(e.target.value))}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                      >
                        <option value={-1}>-- Auto (Contact #) --</option>
                        {headers.map((h, i) => (
                          <option key={i} value={i}>
                            Col #{i + 1}: {h}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                        WhatsApp Number Column <span className="text-red-400">*</span>
                      </label>
                      <select
                        value={columnMapping.phoneIdx}
                        onChange={(e) => handleMappingChange('phoneIdx', parseInt(e.target.value))}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                      >
                        <option value={-1}>-- Select Phone Column --</option>
                        {headers.map((h, i) => (
                          <option key={i} value={i}>
                            Col #{i + 1}: {h}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                        Email Column (Optional)
                      </label>
                      <select
                        value={columnMapping.emailIdx}
                        onChange={(e) => handleMappingChange('emailIdx', parseInt(e.target.value))}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                      >
                        <option value={-1}>-- Skip Email --</option>
                        {headers.map((h, i) => (
                          <option key={i} value={i}>
                            Col #{i + 1}: {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Extracted Contacts Live Preview */}
              {extractedContacts.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-800/40 p-2.5 rounded-lg border border-slate-800 text-xs">
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-200">
                        <input
                          type="checkbox"
                          checked={selectedCount === validCount && validCount > 0}
                          onChange={(e) => toggleSelectAll(e.target.checked)}
                          className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500"
                        />
                        Select All Valid
                      </label>
                      <span className="text-slate-500">|</span>
                      <span className="text-slate-300">
                        Total Extracted: <strong className="text-white">{extractedContacts.length}</strong>
                      </span>
                      <span className="text-emerald-400">
                        Valid: <strong>{validCount}</strong>
                      </span>
                      {extractedContacts.length - validCount > 0 && (
                        <span className="text-rose-400">
                          Invalid: <strong>{extractedContacts.length - validCount}</strong>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={filterValidOnly}
                          onChange={(e) => setFilterValidOnly(e.target.checked)}
                          className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500"
                        />
                        Show only valid numbers
                      </label>
                    </div>
                  </div>

                  {/* Table */}
                  <div className="border border-slate-800 rounded-xl overflow-hidden max-h-64 overflow-y-auto bg-slate-950">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-900/90 text-slate-400 font-semibold sticky top-0 border-b border-slate-800 z-10">
                        <tr>
                          <th className="py-2 px-3 w-10 text-center"></th>
                          <th className="py-2 px-3">#</th>
                          <th className="py-2 px-3">Extracted Name</th>
                          <th className="py-2 px-3">WhatsApp Number</th>
                          <th className="py-2 px-3">Email</th>
                          <th className="py-2 px-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {displayedContacts.map((c, idx) => (
                          <tr
                            key={c.id}
                            className={`hover:bg-slate-900/60 transition ${
                              !c.isValid ? 'opacity-60 bg-rose-950/10' : ''
                            }`}
                          >
                            <td className="py-2 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={c.selected}
                                disabled={!c.isValid}
                                onChange={() => toggleContact(c.id)}
                                className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500"
                              />
                            </td>
                            <td className="py-2 px-3 text-slate-500 font-mono text-[11px]">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-200 truncate max-w-[150px]">
                              {c.name}
                            </td>
                            <td className="py-2 px-3 font-mono">
                              {c.isValid ? (
                                <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                                  {c.phone}
                                </span>
                              ) : (
                                <span className="text-rose-400 line-through">
                                  {c.rawPhone || 'Missing'}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-400 truncate max-w-[150px]">
                              {c.email || '—'}
                            </td>
                            <td className="py-2 px-3 text-right">
                              {c.isValid ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                                  READY
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/30">
                                  INVALID NUMBER
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Result Screen */
            <div className="space-y-4 py-3">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 text-xs space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 text-sm font-bold">
                  <span>🎉</span> Import Processed Successfully!
                </div>
                <div className="grid grid-cols-3 gap-3 pt-2 text-center">
                  <div className="p-3 bg-slate-900 rounded-lg border border-slate-800">
                    <p className="text-slate-400 text-[11px]">Total Rows</p>
                    <p className="text-lg font-bold text-white">{(result.total_rows || result.total || 0).toLocaleString()}</p>
                  </div>
                  <div className="p-3 bg-emerald-950/30 rounded-lg border border-emerald-900/40">
                    <p className="text-emerald-400 text-[11px]">Imported</p>
                    <p className="text-lg font-bold text-emerald-400">
                      {(result.imported_count ?? result.imported ?? 0).toLocaleString()}
                    </p>
                  </div>
                  <div className="p-3 bg-amber-950/30 rounded-lg border border-amber-900/40">
                    <p className="text-amber-400 text-[11px]">Updated / Existing</p>
                    <p className="text-lg font-bold text-amber-400">
                      {(result.skipped_count ?? result.updated ?? 0).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>

              {result.errors?.length > 0 && (
                <div className="max-h-40 overflow-y-auto border border-amber-900/40 rounded-xl p-3 bg-amber-950/20 text-xs text-amber-300 space-y-1">
                  <p className="font-bold text-amber-200">Notes / Skipped Rows:</p>
                  {result.errors.slice(0, 15).map((err: any, i: number) => (
                    <p key={i} className="text-[11px] text-amber-400/90 font-mono">
                      Row #{err.row}: {err.reason}
                    </p>
                  ))}
                  {result.errors.length > 15 && (
                    <p className="text-[10px] text-slate-400 italic">
                      + {result.errors.length - 15} more rows skipped
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-800 shrink-0">
          <button
            type="button"
            onClick={handleModalClose}
            disabled={uploading}
            className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white transition disabled:opacity-30 disabled:cursor-not-allowed"
          >
            {result ? 'Done' : 'Cancel'}
          </button>

          {!result && (
            <div className="flex items-center gap-3">
              {extractedContacts.length > 0 && (
                <span className="text-xs text-slate-400">
                  Selected: <strong className="text-white">{selectedCount.toLocaleString()}</strong> contacts
                </span>
              )}
              <button
                type="button"
                onClick={handleImport}
                disabled={selectedCount === 0 || uploading}
                className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-lg shadow-indigo-600/30 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {uploading ? (
                  <>
                    <svg className="animate-spin h-3.5 w-3.5 text-white" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                    </svg>
                    Importing {importProgress ? `(${importProgress.percent}%)` : '...'}
                  </>
                ) : (
                  `Import ${selectedCount > 0 ? selectedCount.toLocaleString() : ''} Contacts`
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
