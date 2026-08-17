import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchChartData, predictMarket, wsBaseUrl } from '../services/marketService';
import { fmtCurrency, fmtVolume, getDisplayTicker } from '../utils/formatters';

const STORAGE_KEYS = { ticker: 'equinox_ticker', interval: 'equinox_interval' };

const readStorage = (key, fallback) => {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
};
const writeStorage = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable — degrade silently */
  }
};

const DEFAULT_SUMMARY = {
  price: '—',
  change: '—',
  high: '—',
  low: '—',
  volume: '—',
  open: '—',
  ticker: 'AAPL',
};

const DEFAULT_PREDICTION = {
  price: '—',
  change: '—',
  direction: '—',
  directionText: 'Awaiting ML signal',
  confidence: '—',
  insight: 'ML Model Trained on 32 Technical Features',
  priceValue: null,
};

const DEFAULT_SENTIMENT = { social: 0.5, news: 0.5, overall: 0.5 };

const toSeconds = (value) => (value > 10000000000 ? Math.floor(value / 1000) : value);

const bucketTime = (secs, interval) => {
  if (interval === '1d') return Math.floor(secs / 86400) * 86400;
  if (interval === '1h') return Math.floor(secs / 3600) * 3600;
  return Math.floor(secs / 60) * 60;
};

const pctChange = (from, to) => {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from === 0) return 0;
  return ((to - from) / from) * 100;
};

export function useTickerData() {
  const [ticker, setTickerState] = useState(() => readStorage(STORAGE_KEYS.ticker, 'AAPL'));
  const [interval, setIntervalState] = useState(() => readStorage(STORAGE_KEYS.interval, '1h'));
  const [showPredict, setShowPredict] = useState(false);
  const [chartData, setChartData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [summary, setSummary] = useState(DEFAULT_SUMMARY);
  const [sentiment, setSentiment] = useState(DEFAULT_SENTIMENT);
  const [prediction, setPrediction] = useState(DEFAULT_PREDICTION);
  const [predicting, setPredicting] = useState(false);
  const [predictionError, setPredictionError] = useState(null);
  const [wsReady, setWsReady] = useState(false);

  const chartDataRef = useRef(null);
  const tickerRef = useRef(ticker);
  const intervalRef = useRef(interval);
  const wsRef = useRef(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    chartDataRef.current = chartData;
  }, [chartData]);

  useEffect(() => {
    tickerRef.current = ticker;
  }, [ticker]);

  useEffect(() => {
    intervalRef.current = interval;
  }, [interval]);

  const setTicker = useCallback((nextTicker) => {
    setTickerState(nextTicker);
    writeStorage(STORAGE_KEYS.ticker, nextTicker);
  }, []);

  const setIntervalValue = useCallback((nextInterval) => {
    setIntervalState(nextInterval);
    writeStorage(STORAGE_KEYS.interval, nextInterval);
  }, []);

  const currentLabel = useMemo(() => getDisplayTicker(ticker), [ticker]);

  /* ── historical fetch (race-guarded) ── */
  const fetchData = useCallback(async (nextTicker = tickerRef.current, nextInterval = intervalRef.current) => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    try {
      const data = await fetchChartData(nextTicker, nextInterval);
      if (requestId !== requestIdRef.current) return; // stale response — discard

      const candles = Array.isArray(data?.candles) ? data.candles : [];
      const last = candles[candles.length - 1];
      if (!last) {
        setChartData({ ...data, candles: [] });
        setError('No candles returned for this symbol');
        return;
      }

      const prev = candles[candles.length - 2] || last;
      const chg = pctChange(prev.close, last.close);
      const sign = chg >= 0 ? '+' : '';

      setChartData(data);
      setSummary({
        price: fmtCurrency(last.close, nextTicker),
        change: `${sign}${chg.toFixed(2)}%`,
        high: fmtCurrency(last.high, nextTicker),
        low: fmtCurrency(last.low, nextTicker),
        open: fmtCurrency(last.open, nextTicker),
        volume: fmtVolume(data.vol?.[data.vol.length - 1]?.value),
        ticker: getDisplayTicker(nextTicker),
      });
      // placeholder signal — swap for a real sentiment feed when available
      setSentiment({ social: 0.62, news: 0.58, overall: chg >= 0 ? 0.62 : 0.44 });
      setPrediction((p) => ({
        ...p,
        price: fmtCurrency(last.close, nextTicker),
        change: `${sign}${chg.toFixed(2)}%`,
        priceValue: last.close,
      }));
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error('Failed to load chart data', err);
      setError('Failed to load market data');
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  /* refetch + reset prediction panel whenever symbol/interval changes */
  useEffect(() => {
    setShowPredict(false);
    setPrediction({ ...DEFAULT_PREDICTION });
    setPredictionError(null);
    fetchData(ticker, interval);
  }, [fetchData, ticker, interval]);

  /* ── ML prediction ── */
  const handlePredict = useCallback(async () => {
    const candles = chartDataRef.current?.candles;
    const lastCandle = candles?.[candles.length - 1];
    if (!lastCandle) {
      setPredictionError('Load chart data before running a prediction');
      return;
    }

    setShowPredict(true);
    setPredicting(true);
    setPredictionError(null);

    try {
      const ml = await predictMarket(tickerRef.current, intervalRef.current, lastCandle.close);
      const p = ml?.prediction || {};
      const isUp = String(p.direction || '').toUpperCase() === 'UP';
      const nextPrice = Number(p.predicted_next_price ?? lastCandle.close);
      const chg = pctChange(lastCandle.close, nextPrice);

      setPrediction({
        price: fmtCurrency(nextPrice, tickerRef.current),
        change: `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%`,
        direction: isUp ? '▲ UP' : '▼ DOWN',
        directionText: isUp ? 'Bullish ML signal' : 'Bearish ML signal',
        confidence: `${Number(p.confidence_pct || 0).toFixed(1)}%`,
        insight: `Active Model: ${ml?.model_metadata?.model_type || 'XGBoost'}`,
        priceValue: nextPrice,
      });
    } catch (err) {
      console.warn('Prediction failed', err);
      setPredictionError('Prediction failed — try again');
    } finally {
      setPredicting(false);
    }
  }, []);

  /* ── websocket with a safe lifecycle ── */
  useEffect(() => {
    let disposed = false;
    let reconnectTimer = null;

    const connect = () => {
      if (disposed) return;

      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          /* noop */
        }
        wsRef.current = null;
      }

      const ws = new WebSocket(`${wsBaseUrl}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed || ws.readyState !== WebSocket.OPEN) return;
        setWsReady(true);
        ws.send(JSON.stringify({ action: 'subscribe', ticker: tickerRef.current, interval: intervalRef.current }));
      };

      const applyTick = (obj) => {
        const price = Number(obj.price);
        if (!Number.isFinite(price)) return;

        const current = chartDataRef.current;
        const lastCandle = current?.candles?.[current.candles.length - 1];
        if (!lastCandle) return;

        const bucket = bucketTime(toSeconds(Number(obj.time)), intervalRef.current);

        let nextCandles;
        if (bucket === lastCandle.time) {
          nextCandles = current.candles.slice(0, -1).concat({
            ...lastCandle,
            close: price,
            high: Math.max(lastCandle.high, price),
            low: Math.min(lastCandle.low, price),
          });
        } else if (bucket > lastCandle.time) {
          nextCandles = current.candles.concat({
            time: bucket,
            open: lastCandle.close,
            high: Math.max(lastCandle.close, price),
            low: Math.min(lastCandle.close, price),
            close: price,
          });
        } else {
          return; // stale tick for an already-closed bucket
        }

        const nextData = { ...current, candles: nextCandles };
        chartDataRef.current = nextData;
        setChartData(nextData);

        const activeCandle = nextCandles[nextCandles.length - 1];
        const chgPercent = Number.isFinite(Number(obj.changePercent))
          ? Number(obj.changePercent)
          : pctChange(activeCandle.open, price);

        setSummary((prev) => ({
          ...prev,
          price: fmtCurrency(price, tickerRef.current),
          change: `${chgPercent >= 0 ? '+' : ''}${chgPercent.toFixed(2)}%`,
          high: fmtCurrency(activeCandle.high, tickerRef.current),
          low: fmtCurrency(activeCandle.low, tickerRef.current),
        }));
      };

      let pendingTick = null;
      let frameId = 0;

      ws.onmessage = (event) => {
        if (disposed) return;
        try {
          const obj = JSON.parse(event.data);
          if (obj?.type !== 'live_tick' || obj.ticker !== tickerRef.current) return;
          if (!Number.isFinite(Number(obj.price))) return;

          pendingTick = obj;
          if (!frameId) {
            frameId = requestAnimationFrame(() => {
              frameId = 0;
              const tick = pendingTick;
              pendingTick = null;
              if (tick && !disposed) applyTick(tick);
            });
          }
        } catch (err) {
          console.error('WS parse error', err);
        }
      };

      ws.onclose = () => {
        setWsReady(false);
        if (!disposed) reconnectTimer = setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        try {
          ws.close(); // route through onclose so reconnect logic owns retries
        } catch {
          /* noop */
        }
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.onclose = null; // prevent a final reconnect from cleanup
        try {
          wsRef.current.close();
        } catch {
          /* noop */
        }
        wsRef.current = null;
      }
    };
  }, [ticker, interval]);

  return {
    ticker,
    interval,
    showPredict,
    setTicker,
    setIntervalValue,
    setShowPredict,
    chartData,
    loading,
    error,
    summary,
    sentiment,
    prediction,
    predicting,
    predictionError,
    wsReady,
    currentLabel,
    handlePredict,
  };
}