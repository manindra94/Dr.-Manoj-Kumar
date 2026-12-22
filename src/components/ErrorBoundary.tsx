import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  declare props: Readonly<Props>;
  declare setState: (state: Partial<State>) => void;

  public state: State = {
    hasError: false,
    errorMessage: ''
  };

  public static getDerivedStateFromError(error: unknown): State {
    let displayMessage =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'An unexpected application error occurred.';
    try {
      const parsed = JSON.parse(displayMessage);
      if (parsed?.error) {
        displayMessage = `${String(parsed.operationType || 'DATA').toUpperCase()} (${parsed.path || 'root'}): ${parsed.error}`;
      }
    } catch {
      // plain error string
    }
    return {
      hasError: true,
      errorMessage: displayMessage
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#051424] text-[#d4e4fa] flex items-center justify-center p-6 font-sans">
          <div className="max-w-lg w-full bg-[#122131] border border-[#273647] rounded-2xl p-8 space-y-5 shadow-2xl">
            <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-bold text-[#d4e4fa]">Portal Recovery Notice</h1>
              <p className="text-sm text-[#c6c6cd] leading-relaxed">
                A data synchronization or rendering error interrupted the current view. Local SQLite storage remains intact.
              </p>
            </div>
            <div className="bg-[#051424] border border-[#273647] rounded-xl p-3 text-xs font-mono text-red-300 break-words">
              {this.state.errorMessage}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#ffc640] text-[#051424] font-semibold text-sm hover:brightness-110 transition-all cursor-pointer"
              >
                Try Again
              </button>
              <button
                onClick={this.handleReload}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#051424] border border-[#273647] text-[#d4e4fa] font-semibold text-sm hover:border-[#2fd9f4]/50 transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reload Application
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
