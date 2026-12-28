import React from 'react';
import { ArrowRight, CheckCircle2, Clock, Footprints, Music, Smartphone } from 'lucide-react';
import { PageRoute } from '../components/Layout';

interface HomePageProps {
  onNavigate: (route: PageRoute) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-6">
      {/* The Promise */}
      <section className="space-y-3 pt-1">
        <span className="inline-block px-3 py-1 rounded-full bg-[#16284d] border border-[#253d70] text-orange-300 text-xs font-semibold">
          App coming soon
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
          Wake up sharp. Keep your day simple.
        </h1>
        <p className="text-base text-slate-200 leading-relaxed">
          Plan today&apos;s tasks and wake time right here in your browser. When the Android alarm app launches, it makes sure you stay out of bed before your day begins.
        </p>
      </section>

      {/* One Main Orange Button */}
      <div>
        <button
          type="button"
          onClick={() => onNavigate('/try')}
          className="w-full min-h-[52px] px-5 py-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 active:bg-orange-600 text-[#081226] font-bold text-base flex items-center justify-center gap-2 transition-colors shadow-lg shadow-orange-500/20"
        >
          <span>Try a task</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>

      {/* How It Works */}
      <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-5 space-y-4">
        <h2 className="text-lg font-bold text-white">How it works</h2>

        <div className="space-y-3.5">
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-white text-sm">1. Set your day here</h3>
              <p className="text-sm text-slate-300">
                Open My Day to add tasks by time and set your wake time. Everything saves in your browser.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Music className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-white text-sm">2. Alarm rings in the Android app</h3>
              <p className="text-sm text-slate-300">
                Plays a song from your phone so it wakes you reliably.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Footprints className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-white text-sm">3. 30 steps + one task</h3>
              <p className="text-sm text-slate-300">
                Walk 30 steps and solve one quick math or memory task to clear the alarm.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-white text-sm">4. &ldquo;Still up?&rdquo; check</h3>
              <p className="text-sm text-slate-300">
                A short check confirms you didn&apos;t go back to sleep, then shows your tasks for the day.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Honest App Coming Soon Note */}
      <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-5 flex items-start gap-3">
        <Smartphone className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-white">Android app coming soon</h2>
          <p className="text-sm text-slate-300">
            The alarm lives in the Android app (currently in progress). Right now, this website lets you manage your tasks in{' '}
            <button
              type="button"
              onClick={() => onNavigate('/day')}
              className="text-orange-300 underline underline-offset-2 font-medium"
            >
              My Day
            </button>{' '}
            and test the wake tasks.
          </p>
        </div>
      </section>
    </div>
  );
};
