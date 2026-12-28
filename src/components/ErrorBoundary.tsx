import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an unhandled error:', error, errorInfo);
  }

  public handleReset = () => {
    this.setState({ hasError: false, error: undefined });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-[#081226] text-white flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0f1d3a] border border-red-500/40 p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-red-950/80 border border-red-500/30 flex items-center justify-center mx-auto text-red-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-white">
                {this.props.fallbackTitle || 'Something went wrong'}
              </h2>
              <p className="text-xs text-slate-300">
                Your saved tasks in local storage are safe. Try reloading this view.
              </p>
              {this.state.error && (
                <pre className="text-xs text-red-300 bg-[#081226] p-2.5 rounded-lg mt-3 overflow-x-auto text-left font-mono">
                  {this.state.error.message}
                </pre>
              )}
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-[#081226] font-bold text-sm inline-flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Try again</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
