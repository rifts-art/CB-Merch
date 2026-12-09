import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#111111] bg-texture-mesh text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#29231F] bg-texture-surface p-8 text-center space-y-4">
            <h1 className="font-display text-2xl font-bold text-white">Something went wrong</h1>
            <p className="text-sm text-[#E8DDCE]/75 leading-relaxed">
              An unexpected error interrupted this page. Reload to restore CBMerch.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center rounded-lg bg-[#795B45] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#8C6B52] transition-colors min-h-[42px]"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
