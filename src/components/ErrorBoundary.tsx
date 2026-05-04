import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

function ErrorFallback({ error, onReload }: { error: Error | null; onReload: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 text-center px-4">
      <h1 className="text-2xl font-semibold text-red-500">{t('errorBoundary.title')}</h1>
      <p className="text-panel-muted max-w-md">{t('errorBoundary.body')}</p>
      {error && (
        <pre className="text-xs text-left bg-gray-900 text-gray-300 rounded p-3 max-w-lg overflow-auto">{error.message}</pre>
      )}
      <button
        className="mt-2 px-4 py-2 rounded bg-accent text-white hover:bg-accent/80 transition"
        type="button"
        onClick={onReload}
      >
        {t('errorBoundary.reload')}
      </button>
    </div>
  );
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return <ErrorFallback error={this.state.error} onReload={() => window.location.reload()} />;
    }
    return this.props.children;
  }
}
