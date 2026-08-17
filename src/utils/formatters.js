export const TICKERS = [
  { value: 'AAPL', label: 'AAPL — Apple Inc.' },
  { value: 'BTC-USD', label: 'BTC-USD — Bitcoin' },
  { value: 'EURUSD=X', label: 'EURUSD — Euro / Dollar' },
  { value: 'GC=F', label: 'XAU/USD — Gold Spot' },
];

export const TIMEFRAMES = [
  { value: '1m', label: '1 Min' },
  { value: '1h', label: '1 Hour' },
  { value: '1d', label: '1 Day' },
];

export const fmtCurrency = (value, ticker) => {
  if (value === null || value === undefined || value === '') return '—';
  if (ticker && (ticker.includes('=X') || ticker.includes('=F'))) return value.toFixed(4);
  if (value > 10000) return '$' + value.toLocaleString('en', { maximumFractionDigits: 0 });
  return '$' + value.toFixed(2);
};

export const fmtVolume = (value) => {
  if (!value) return '—';
  if (value > 1e9) return (value / 1e9).toFixed(2) + 'B';
  if (value > 1e6) return (value / 1e6).toFixed(1) + 'M';
  if (value > 1e3) return (value / 1e3).toFixed(1) + 'K';
  return value;
};

export const getDisplayTicker = (ticker) => {
  if (!ticker) return '';
  if (ticker === 'GC=F') return 'XAU/USD';
  if (ticker === 'EURUSD=X') return 'EUR/USD';
  return ticker.replace('=X', '').replace('=F', '');
};
