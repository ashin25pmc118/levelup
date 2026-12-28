import React, { useEffect, useRef, useState } from 'react';
import { AlarmClock, AlertTriangle, Download, HardDrive, Trash2, Upload } from 'lucide-react';
import {
  clearDayData,
  commitImportedData,
  DayData,
  exportBackupJson,
  formatLastBackupLabel,
  formatTime12h,
  getBackupFilename,
  markBackupExported,
  parseBackupJson,
  updateWakeTime
} from '../services/dayStorage';

interface SettingsPageProps {
  dayData: DayData;
  todayKey: string;
  onUpdateData: (next: DayData) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  dayData,
  todayKey,
  onUpdateData
}) => {
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [pendingImport, setPendingImport] = useState<DayData | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  const showStatus = (type: 'ok' | 'err', text: string) => {
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    setStatusMessage({ type, text });
    statusTimerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
      statusTimerRef.current = null;
    }, 3500);
  };

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  const handleWakeChange = (val: string) => {
    const next = updateWakeTime(dayData, val);
    onUpdateData(next);
    showStatus('ok', `Wake time saved: ${formatTime12h(next.wakeTime)}.`);
  };

  const handleExport = () => {
    const now = new Date();
    const json = exportBackupJson(dayData, now);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = getBackupFilename(now);
    a.click();
    URL.revokeObjectURL(url);
    onUpdateData(markBackupExported(dayData, now));
    showStatus('ok', 'Backup downloaded.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = evt => {
      const content = typeof evt.target?.result === 'string' ? evt.target.result : '';
      const result = parseBackupJson(content);
      if (result.ok && result.data) {
        setPendingImport(result.data);
      } else {
        setPendingImport(null);
        showStatus('err', result.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    if (!pendingImport) return;
    const saved = commitImportedData(pendingImport);
    onUpdateData(saved);
    setPendingImport(null);
    showStatus(
      'ok',
      `Restored ${saved.tasks.length} task${saved.tasks.length === 1 ? '' : 's'}.`
    );
  };

  const handleClearAll = () => {
    const cleared = clearDayData();
    onUpdateData(cleared);
    setConfirmClear(false);
    setPendingImport(null);
    showStatus('ok', 'All saved data cleared.');
  };

  return (
    <div className="space-y-5">
      <section className="space-y-1">
        <h1 className="text-xl font-extrabold text-white">Settings</h1>
        <p className="text-sm text-slate-300">
          Wake time, backup, and browser storage.
        </p>
      </section>

      {statusMessage && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${
            statusMessage.type === 'ok'
              ? 'bg-[#16284d] border-[#253d70] text-slate-100'
              : 'bg-red-950/60 border-red-500/40 text-red-200'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Wake Time + Short Alarm Note */}
      <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlarmClock className="w-5 h-5 text-orange-400 shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-white">Target wake time</h2>
              <p className="text-xs text-slate-300">For your morning plan</p>
            </div>
          </div>

          <input
            type="time"
            aria-label="Wake time"
            value={dayData.wakeTime}
            onChange={e => handleWakeChange(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl bg-[#081226] border border-[#253d70] text-white text-sm font-semibold focus:outline-none focus:border-orange-400"
          />
        </div>

        <p className="text-xs text-slate-300 leading-relaxed rounded-xl bg-[#081226] border border-[#1f3461] px-3 py-2.5">
          This site saves your target wake time, but a browser tab cannot ring when your phone is locked. Set your phone&apos;s alarm app tonight.
        </p>
      </section>

      {/* Export & Import Backup */}
      <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">Backup</h2>
            <p className="text-xs text-slate-300">
              Save a JSON copy of your tasks, wake time, and morning check, or restore from a file.
            </p>
          </div>
          <span className="shrink-0 px-2.5 py-1 rounded-lg bg-[#081226] border border-[#1f3461] text-[11px] font-medium text-slate-300">
            {formatLastBackupLabel(dayData.lastBackupDate, todayKey)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-[#16284d] hover:bg-[#1d3566] border border-[#253d70] text-white text-sm font-medium flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4 text-orange-400" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-[#16284d] hover:bg-[#1d3566] border border-[#253d70] text-white text-sm font-medium flex items-center justify-center gap-2"
          >
            <Upload className="w-4 h-4 text-orange-400" />
            <span>Import</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>

        {pendingImport && (
          <div
            role="alertdialog"
            aria-label="Confirm backup import"
            className="rounded-xl bg-[#081226] border border-orange-400/60 p-3.5 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-200 leading-relaxed">
                Replace your current{' '}
                <strong className="text-white">
                  {dayData.tasks.length} task{dayData.tasks.length === 1 ? '' : 's'}
                </strong>{' '}
                with{' '}
                <strong className="text-white">
                  {pendingImport.tasks.length} task{pendingImport.tasks.length === 1 ? '' : 's'}
                </strong>{' '}
                from this backup?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleConfirmImport}
                className="min-h-[42px] px-3 rounded-xl bg-orange-500 hover:bg-orange-400 text-[#081226] font-bold text-sm"
              >
                Replace list
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="min-h-[42px] px-3 rounded-xl bg-[#16284d] border border-[#253d70] text-slate-200 text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Clear Data */}
      <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-4 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-white">Clear data</h2>
          <p className="text-xs text-slate-300">
            Erase all tasks, wake time, and morning check history from this browser.
          </p>
        </div>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#16284d] hover:bg-[#1d3566] border border-[#253d70] text-slate-100 text-sm font-medium inline-flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4 text-orange-400" />
            <span>Clear saved data</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClearAll}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-red-950/70 border border-red-500/50 text-red-200 text-sm font-semibold"
            >
              Confirm clear
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#16284d] border border-[#253d70] text-slate-200 text-sm"
            >
              Cancel
            </button>
          </div>
        )}
      </section>

      {/* Privacy Note */}
      <section className="rounded-2xl bg-[#0f1d3a]/70 border border-[#1f3461] p-4 flex items-start gap-3">
        <HardDrive className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-300 leading-relaxed">
          Saved only in your browser&apos;s local storage on this device. No account, no login, and nothing is sent to a server.
        </p>
      </section>
    </div>
  );
};
