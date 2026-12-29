import { Component } from 'react';

/* Every deploy renames the page files. A tab opened before it still asks for the
   old names, so its next page fails to load; the wording differs per browser. */
const MISSING_FILE = /dynamically imported module|importing a module script failed|unable to preload css/i;
const REFRESH_KEY = 'hp-refreshed-at';

/* True when a refresh has been started. At most one a minute, so a file that is
   really gone ends on the error screen instead of refreshing for ever. */
function refreshOnce(error) {
  if (!MISSING_FILE.test(error?.message) || !navigator.onLine) return false;
  try {
    if (Date.now() - Number(sessionStorage.getItem(REFRESH_KEY)) < 60_000) return false;
    sessionStorage.setItem(REFRESH_KEY, String(Date.now()));
  } catch {
    return false; // Without storage there is no way to know it already happened.
  }
  window.location.reload();
  return true;
}

/* Route-level error boundary — a crash in one page never takes down the shell. */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, refreshing: false };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack);
    if (refreshOnce(error)) this.setState({ refreshing: true });
  }

  render() {
    if (!this.state.error) return this.props.children;
    if (this.state.refreshing) return <div className="min-h-screen" />;
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
        <div className="mono-label mb-5">Runtime error</div>
        <h1 className="m-0 font-bold text-text-bright mb-4" style={{ fontSize: 'clamp(32px,5vw,64px)', letterSpacing: '-0.04em' }}>
          Something broke.
        </h1>
        <p className="text-[14px] text-text-muted max-w-md mb-9">
          Not the kind of exception handling I like to demo. A refresh usually fixes it.
        </p>
        <button
          onClick={() => { this.setState({ error: null }); window.location.href = '/'; }}
          className="inline-flex items-center gap-3 font-mono uppercase tracking-widest text-[13px] px-[26px] py-3.5 rounded-[4px] bg-text text-bg border-none cursor-pointer hover:bg-white transition-colors"
        >
          ← Back to safety
        </button>
      </div>
    );
  }
}
