import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#fbfbf9] text-[#17191e] flex items-center justify-center px-6">
          <div className="max-w-md w-full bg-white border border-[#e4e4de] rounded-xl p-8 text-center">
            <h1 className="font-display text-2xl font-semibold mb-3">Une erreur est survenue</h1>
            <p className="text-sm text-[#5c6068] mb-6 leading-relaxed">
              Rechargez la page pour reprendre votre commande.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#1b3b5a] text-white text-sm font-medium rounded-lg hover:bg-[#132a41] transition-colors"
            >
              Recharger
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
