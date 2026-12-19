import React from 'react';
import { RefreshCw } from 'lucide-react';
import { translate } from '../../lib/i18n';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('Sapne Sach UI error:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let lang = 'en';
    try {
      const saved = localStorage.getItem('sapne_sach_state_v1');
      if (saved) lang = JSON.parse(saved).lang || 'en';
    } catch {
      // ignore storage errors
    }

    return (
      <div className="app-desktop-shell">
        <main className="app-phone-frame">
          <div className="page-pad" style={{ justifyContent: 'center', minHeight: '80vh', textAlign: 'center', alignItems: 'center' }}>
            <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center', padding: 24 }}>
              <h1>{translate(lang, 'errorBoundary.title')}</h1>
              <p>{translate(lang, 'errorBoundary.body')}</p>
              <button
                type="button"
                className="ss-btn ss-btn-primary"
                onClick={() => window.location.reload()}
              >
                <RefreshCw size={20} />
                <span>{translate(lang, 'errorBoundary.reload')}</span>
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }
}
