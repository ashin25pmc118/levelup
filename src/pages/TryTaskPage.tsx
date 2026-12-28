import React, { useEffect, useRef, useState } from 'react';
import { Brain, Calculator, CheckCircle2, RotateCcw } from 'lucide-react';

interface MathQuestion {
  prompt: string;
  answer: number;
}

function generateMathQuestions(): MathQuestion[] {
  const r = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
  const a1 = r(14, 48);
  const b1 = r(12, 39);
  const a2 = r(42, 85);
  const b2 = r(13, 34);
  const a3 = r(4, 12);
  const b3 = r(3, 9);
  const c3 = r(4, 15);
  return [
    { prompt: `${a1} + ${b1}`, answer: a1 + b1 },
    { prompt: `${a2} - ${b2}`, answer: a2 - b2 },
    { prompt: `${a3} × ${b3} + ${c3}`, answer: a3 * b3 + c3 }
  ];
}

function generateMemorySequence(length = 4): number[] {
  const seq: number[] = [];
  for (let i = 0; i < length; i++) {
    let next = Math.floor(Math.random() * 9);
    if (i > 0 && next === seq[i - 1]) {
      next = (next + 1 + Math.floor(Math.random() * 8)) % 9;
    }
    seq.push(next);
  }
  return seq;
}

export const TryTaskPage: React.FC = () => {
  const [game, setGame] = useState<'math' | 'memory'>('math');

  // Math state
  const [questions, setQuestions] = useState<MathQuestion[]>(() => generateMathQuestions());
  const [qIndex, setQIndex] = useState(0);
  const [mathInput, setMathInput] = useState('');
  const [mathFeedback, setMathFeedback] = useState<string | null>(null);
  const [mathDone, setMathDone] = useState(false);

  // Memory state
  const [memPhase, setMemPhase] = useState<'ready' | 'showing' | 'input' | 'won' | 'lost'>('ready');
  const [sequence, setSequence] = useState<number[]>([]);
  const [litTile, setLitTile] = useState<number | null>(null);
  const [userStep, setUserStep] = useState(0);
  const timersRef = useRef<number[]>([]);

  const clearMemoryTimers = () => {
    timersRef.current.forEach(id => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearMemoryTimers();
  }, []);

  const resetMath = () => {
    setQuestions(generateMathQuestions());
    setQIndex(0);
    setMathInput('');
    setMathFeedback(null);
    setMathDone(false);
  };

  const handleMathSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(mathInput.trim());
    if (mathInput.trim() === '' || Number.isNaN(parsed)) {
      setMathFeedback('Type a number first.');
      return;
    }
    const current = questions[qIndex];
    if (parsed === current.answer) {
      setMathFeedback(null);
      setMathInput('');
      if (qIndex + 1 >= questions.length) {
        setMathDone(true);
      } else {
        setQIndex(qIndex + 1);
      }
    } else {
      setMathFeedback('Not quite — check your math and try again.');
    }
  };

  const startMemory = () => {
    clearMemoryTimers();
    const nextSeq = generateMemorySequence(4);
    setSequence(nextSeq);
    setUserStep(0);
    setLitTile(null);
    setMemPhase('showing');

    nextSeq.forEach((tile, idx) => {
      const showAt = 350 + idx * 650;
      const hideAt = showAt + 420;
      timersRef.current.push(
        window.setTimeout(() => setLitTile(tile), showAt),
        window.setTimeout(() => setLitTile(null), hideAt)
      );
    });

    const endAt = 350 + nextSeq.length * 650 + 120;
    timersRef.current.push(
      window.setTimeout(() => {
        setLitTile(null);
        setMemPhase('input');
      }, endAt)
    );
  };

  const handleTileTap = (index: number) => {
    if (memPhase !== 'input') return;
    setLitTile(index);
    timersRef.current.push(window.setTimeout(() => setLitTile(null), 180));

    if (sequence[userStep] === index) {
      const nextStep = userStep + 1;
      if (nextStep >= sequence.length) {
        setMemPhase('won');
      } else {
        setUserStep(nextStep);
      }
    } else {
      setMemPhase('lost');
    }
  };

  return (
    <div className="space-y-5">
      <section className="space-y-1">
        <h1 className="text-xl font-extrabold text-white">Try a task</h1>
        <p className="text-sm text-slate-300">
          Practice the quick wake-up tasks used after 30 steps in the Android app.
        </p>
      </section>

      {/* Switch between Math and Memory */}
      <div
        role="tablist"
        aria-label="Choose task"
        className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0f1d3a] border border-[#253d70]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={game === 'math'}
          onClick={() => setGame('math')}
          className={`min-h-[44px] rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
            game === 'math'
              ? 'bg-[#16284d] text-orange-400 border border-[#253d70]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Calculator className="w-4 h-4" />
          <span>Math</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={game === 'memory'}
          onClick={() => setGame('memory')}
          className={`min-h-[44px] rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
            game === 'memory'
              ? 'bg-[#16284d] text-orange-400 border border-[#253d70]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Brain className="w-4 h-4" />
          <span>Memory</span>
        </button>
      </div>

      {/* Math Game */}
      {game === 'math' && (
        <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-5 space-y-5">
          {!mathDone ? (
            <form onSubmit={handleMathSubmit} className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                <span>Question {qIndex + 1} of {questions.length}</span>
                <span>Solve to wake up</span>
              </div>

              <div className="py-6 rounded-xl bg-[#081226] border border-[#253d70] text-center">
                <p className="text-3xl font-extrabold tracking-wide text-white">
                  {questions[qIndex].prompt} = ?
                </p>
              </div>

              <input
                type="number"
                inputMode="numeric"
                aria-label="Your answer"
                placeholder="Type answer"
                value={mathInput}
                onChange={e => setMathInput(e.target.value)}
                className="w-full min-h-[50px] px-4 rounded-xl bg-[#081226] border border-[#253d70] text-center text-xl font-bold text-white placeholder:text-slate-400 focus:outline-none focus:border-orange-400"
              />

              {mathFeedback && (
                <p className="text-sm text-orange-300 text-center font-medium">{mathFeedback}</p>
              )}

              <button
                type="submit"
                className="w-full min-h-[52px] px-5 py-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-[#081226] font-bold text-base transition-colors"
              >
                Check answer
              </button>
            </form>
          ) : (
            <div className="text-center space-y-4 py-2">
              <CheckCircle2 className="w-12 h-12 text-orange-400 mx-auto" />
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-white">Math task complete</h2>
                <p className="text-sm text-slate-300">
                  Your brain is awake and ready for the day.
                </p>
              </div>
              <button
                type="button"
                onClick={resetMath}
                className="w-full min-h-[52px] px-5 py-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-[#081226] font-bold text-base flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw className="w-5 h-5" />
                <span>Play again</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* Memory Game */}
      {game === 'memory' && (
        <section className="rounded-2xl bg-[#0f1d3a] border border-[#253d70] p-5 space-y-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-white">
              {memPhase === 'ready' && 'Watch 4 tiles light up'}
              {memPhase === 'showing' && 'Watch carefully...'}
              {memPhase === 'input' && `Tap in order (${userStep} of ${sequence.length})`}
              {memPhase === 'won' && 'Memory task complete'}
              {memPhase === 'lost' && 'Wrong tile — try once more'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-[280px] mx-auto">
            {Array.from({ length: 9 }, (_, i) => {
              const isLit = litTile === i;
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`Tile ${i + 1}`}
                  disabled={memPhase !== 'input'}
                  onClick={() => handleTileTap(i)}
                  className={`aspect-square rounded-xl border transition-all ${
                    isLit
                      ? 'bg-orange-500 border-orange-300 scale-95 shadow-lg shadow-orange-500/40'
                      : memPhase === 'input'
                      ? 'bg-[#16284d] border-[#35528c] hover:border-orange-400 active:scale-95'
                      : 'bg-[#081226] border-[#253d70]'
                  }`}
                />
              );
            })}
          </div>

          {memPhase === 'won' && (
            <p className="text-sm text-slate-200 text-center">
              Great focus. You matched all {sequence.length} tiles in order.
            </p>
          )}

          {memPhase !== 'showing' && memPhase !== 'input' && (
            <button
              type="button"
              onClick={startMemory}
              className="w-full min-h-[52px] px-5 py-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-[#081226] font-bold text-base transition-colors"
            >
              {memPhase === 'ready'
                ? 'Start memory'
                : memPhase === 'won'
                ? 'Play again'
                : 'Try again'}
            </button>
          )}
        </section>
      )}
    </div>
  );
};
