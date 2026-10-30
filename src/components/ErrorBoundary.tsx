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
    <div className="vl flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="vl-display text-[1.8rem] font-semibold text-mist">{t('errorBoundary.title')}</h1>
      <p className="max-w-md text-sm leading-relaxed text-haze">{t('errorBoundary.body')}</p>
      {error && (
        <pre className="vl-scroll max-w-lg overflow-auto rounded-2xl bg-plum p-3 text-left font-num text-xs text-haze">
          {error.message}
        </pre>
      )}
      <button
        className="mt-2 rounded-full bg-peach px-5 py-2.5 text-sm font-semibold text-dusk transition-colors hover:bg-kick-hover"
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
