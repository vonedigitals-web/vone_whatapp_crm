// Global Error & Extension Crash Guard
if (typeof window !== 'undefined') {
  const isExtensionError = (msg: string, stack?: string) => {
    const s = `${msg || ''} ${stack || ''}`.toLowerCase();
    return (
      s.includes('starttime') ||
      s.includes('reportallchanges') ||
      s.includes('chrome-extension://') ||
      s.includes('moz-extension://') ||
      s.includes('code suggestions')
    );
  };

  const originalOnError = window.onerror;
  window.onerror = function (msg, url, lineNo, columnNo, error) {
    const messageStr = typeof msg === 'string' ? msg : error?.message || '';
    if (isExtensionError(messageStr, error?.stack)) {
      return true; // Suppress error
    }
    if (originalOnError) {
      return originalOnError.apply(this, [msg, url, lineNo, columnNo, error]);
    }
    return false;
  };

  window.addEventListener(
    'error',
    (event) => {
      const msg = event.message || event.error?.message || '';
      if (isExtensionError(msg, event.error?.stack)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );

  window.addEventListener('unhandledrejection', (event) => {
    const reasonStr = String(event.reason || event.reason?.message || '');
    if (isExtensionError(reasonStr, event.reason?.stack)) {
      event.preventDefault();
    }
  });
}

export {};
