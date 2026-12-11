import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error) {
        readable = `${parsed.error} (${parsed.operationType} sur ${parsed.path || 'inconnu'})`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('Onde ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0D11] text-[#F4F5F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#12151C] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 className="font-display text-lg font-semibold">Une erreur est survenue</h2>
            </div>
            <p className="text-sm text-[#9CA3AF] leading-relaxed break-words">
              {this.state.message || 'Impossible de charger cet espace pour le moment.'}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F97316] text-black font-semibold text-sm hover:bg-[#FB923C] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Recharger Onde
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
