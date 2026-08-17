const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
const WS_BASE_URL = import.meta.env.VITE_WS_BASE_URL || 'ws://localhost:8000';

export const apiBaseUrl = API_BASE_URL;
export const wsBaseUrl = WS_BASE_URL;

export const fetchChartData = async (ticker, interval) => {
  const response = await fetch(`${API_BASE_URL}/api/chart?ticker=${encodeURIComponent(ticker)}&interval=${interval}`);
  if (!response.ok) throw new Error(`Backend returned HTTP ${response.status}`);
  const data = await response.json();
  if (!data?.candles || data.candles.length === 0) throw new Error('Backend returned 0 candles.');
  return data;
};

export const predictMarket = async (ticker, interval, currentPrice) => {
  const response = await fetch(`${API_BASE_URL}/api/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      asset: ticker,
      timestamp: interval,
      current_price: currentPrice,
    }),
  });

  if (!response.ok) throw new Error(`Prediction request failed: ${response.status}`);
  return response.json();
};
