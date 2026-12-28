import React, { useState } from 'react';
import { ArrowRight, CameraOff, HardDrive, LockKeyhole, Trash2 } from 'lucide-react';
import { PageRoute } from '../components/Layout';
import { clearDayData } from '../services/dayStorage';

interface PrivacyPageProps {
  onNavigate: (route: PageRoute) => void;
}

export const PrivacyPage: React.FC<PrivacyPageProps> = ({ onNavigate }) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [cleared, setCleared] = useState(false);

  const handleClear = () => {
    clearDayData();
    setConfirmClear(false);
    setCleared(true);
  };

  return (
    <div className="space-y-5">
      <section className="space-y-1">
        <h1 className="text-xl font-extrabold text-white">Privacy</h1>
        <p className="text-sm text-slate-300">
          Your day belongs to you. Here is exactly how your data is handled.
        </p>
      </section>

      <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-5 space-y-4">
        <div className="flex items-start gap-3">
          <HardDrive className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-white">Stays in your browser</h2>
            <p className="text-sm text-slate-300">
              Your tasks and wake time are stored only in your browser&apos;s local storage on this device. Nothing is uploaded to a server.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <LockKeyhole className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-white">No login or account</h2>
            <p className="text-sm text-slate-300">
              You never need an email, password, or profile to use this site.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <CameraOff className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-white">No camera or photos</h2>
            <p className="text-sm text-slate-300">
              This website never asks for your camera, microphone, or photo library.
            </p>
          </div>
        </div>
      </section>

      {/* One main orange button */}
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="w-full min-h-[52px] px-5 py-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-[#081226] font-bold text-base flex items-center justify-center gap-2 transition-colors shadow-lg shadow-orange-500/20"
      >
        <span>Back to Home</span>
        <ArrowRight className="w-5 h-5" />
      </button>

      {/* Subtle secondary local reset */}
      <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-4 space-y-2.5">
        <p className="text-xs text-slate-300">
          Want to erase tasks saved in this browser?
        </p>

        {cleared ? (
          <p className="text-sm font-medium text-orange-300">
            All browser tasks and wake time cleared.
          </p>
        ) : !confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#16284d] border border-[#253d70] text-slate-200 hover:text-white text-sm font-medium inline-flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4 text-orange-400" />
            <span>Clear saved data</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClear}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-red-950/70 border border-red-500/50 text-red-200 text-sm font-semibold"
            >
              Confirm clear
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#16284d] border border-[#253d70] text-slate-200 text-sm"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
