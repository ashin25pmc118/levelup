import React from 'react';
import { ArrowRight, CalendarCheck2, Smartphone } from 'lucide-react';
import { PageRoute } from '../components/Layout';

interface HelpPageProps {
  onNavigate: (route: PageRoute) => void;
}

export const HelpPage: React.FC<HelpPageProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-5">
      <section className="space-y-1">
        <h1 className="text-xl font-extrabold text-white">Help</h1>
        <p className="text-sm text-slate-300">
          Simple guide for using the site now and what to expect from the Android app later.
        </p>
      </section>

      {/* How to use the site */}
      <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <CalendarCheck2 className="w-5 h-5 text-orange-400" />
          <h2 className="text-base font-bold text-white">How to use this website</h2>
        </div>

        <ol className="space-y-2.5 text-sm text-slate-200 list-decimal list-inside">
          <li>
            Open <strong className="text-white">My Day</strong> and set your wake time at the top.
          </li>
          <li>
            Tap <strong className="text-white">Add task</strong>, type what you need to do, pick a time if needed, and save.
          </li>
          <li>
            Your tasks automatically sort by time and stay saved even after closing your browser.
          </li>
          <li>
            Use <strong className="text-white">Export</strong> in My Day to save a JSON backup file, or <strong className="text-white">Import</strong> to restore it on another device.
          </li>
          <li>
            Use <strong className="text-white">Try a task</strong> to test the Math and Memory wake-up puzzles.
          </li>
        </ol>
      </section>

      {/* Later: how to set up the Android app */}
      <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Smartphone className="w-5 h-5 text-orange-400" />
          <h2 className="text-base font-bold text-white">Android app setup (coming soon)</h2>
        </div>

        <p className="text-sm text-slate-300">
          The actual ringing alarm lives in the Android app (not yet released). Once it is ready and tested, setup will be:
        </p>

        <ol className="space-y-2 text-sm text-slate-200 list-decimal list-inside">
          <li>Pick an alarm song directly from your phone.</li>
          <li>Set your sharp wake time and allow alarm &amp; step permissions.</li>
          <li>When it rings, walk 30 steps and complete one math or memory task.</li>
          <li>Answer the short &ldquo;Still up?&rdquo; check, then view your tasks for the day.</li>
        </ol>
      </section>

      {/* One main orange button */}
      <button
        type="button"
        onClick={() => onNavigate('/day')}
        className="w-full min-h-[52px] px-5 py-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-[#081226] font-bold text-base flex items-center justify-center gap-2 transition-colors shadow-lg shadow-orange-500/20"
      >
        <span>Open My Day</span>
        <ArrowRight className="w-5 h-5" />
      </button>
    </div>
  );
};
