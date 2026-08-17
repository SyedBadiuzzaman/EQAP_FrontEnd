import * as LWC from 'lightweight-charts';

/* ── version detection ── */
export const isV5 = typeof LWC.CandlestickSeries !== 'undefined';
export const { createChart, CrosshairMode, LineStyle } = LWC;

/* works on v4 AND v5 */
export function addSeries(chart, kind, options) {
  if (typeof chart.addSeries === 'function') {
    const definitions = {
      candle: LWC.CandlestickSeries,
      histogram: LWC.HistogramSeries,
      line: LWC.LineSeries,
      area: LWC.AreaSeries,
    };
    return chart.addSeries(definitions[kind], options);
  }
  const legacy = {
    candle: 'addCandlestickSeries',
    histogram: 'addHistogramSeries',
    line: 'addLineSeries',
    area: 'addAreaSeries',
  };
  return chart[legacy[kind]](options);
}

export function setSeriesMarkers(series, markers) {
  if (!series) return null;
  if (typeof LWC.createSeriesMarkers === 'function') {
    try {
      return LWC.createSeriesMarkers(series, markers); // v5 plugin
    } catch {
      return null;
    }
  }
  if (typeof series.setMarkers === 'function') {
    try {
      series.setMarkers(markers); // v4
    } catch { /* noop */ }
  }
  return null;
}

export function applyWatermark(chart, text, fontSize = 64) {
  if (!chart || isV5) return; // v5 ships watermark as a separate plugin — skip gracefully
  try {
    chart.applyOptions({
      watermark: {
        visible: Boolean(text),
        text: text || '',
        color: C.watermark,
        fontSize,
        fontFamily: 'Inter, system-ui, sans-serif',
        horzAlign: 'center',
        vertAlign: 'center',
      },
    });
  } catch { /* decorative only */ }
}

/* ── palette ── */
export const C = {
  bg: '#000000',
  up: '#EAEDEF',
  down: '#FF4D5D',
  upDim: 'rgba(234,237,239,0.45)',
  downDim: 'rgba(255,77,93,0.4)',
  axis: '#5C626D',
  border: 'rgba(255,255,255,0.08)',
  crosshair: '#4D535E',
  crosshairLabel: '#14161B',
  volumeUp: 'rgba(234,237,239,0.22)',
  volumeDown: 'rgba(255,77,93,0.22)',
  watermark: 'rgba(255,255,255,0.028)',
  predUp: '#F2F4F6',
  predDown: '#FF6B78',
};

export const MONO_FONT =
  "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

/* ── parsing (accepts timestamp/time/date, o/h/l/c, ms or s) ── */
export const normalizeTimestamp = (value) => {
  if (value === undefined || value === null) return null;
  const asNumber = Number(value);
  if (!Number.isNaN(asNumber) && Number.isFinite(asNumber)) {
    if (asNumber > 1e12) return Math.round(asNumber / 1000);
    return Math.round(asNumber);
  }
  const parsed = Date.parse(String(value));
  if (!Number.isNaN(parsed)) return Math.round(parsed / 1000);
  return null;
};

export const parseCandlesticks = (rawPoints = []) => {
  if (!Array.isArray(rawPoints)) return [];
  const normalized = rawPoints
    .map((point) => {
      const time = normalizeTimestamp(point?.timestamp ?? point?.time ?? point?.date);
      if (time === null) return null;
      const o = Number(point.open ?? point.o);
      const h = Number(point.high ?? point.h);
      const l = Number(point.low ?? point.l);
      const c = Number(point.close ?? point.c);
      const v = Number(point.volume ?? point.v ?? 0);
      if (![o, h, l, c].every((x) => Number.isFinite(x))) return null;
      if (h < Math.min(o, c) || l > Math.max(o, c)) return null;
      return { time, open: o, high: h, low: l, close: c, volume: Number.isFinite(v) ? v : 0 };
    })
    .filter(Boolean)
    .sort((a, b) => a.time - b.time);

  const deduped = [];
  const seen = new Set();
  for (const candle of normalized) {
    if (seen.has(candle.time)) {
      deduped[deduped.length - 1] = candle;
      continue;
    }
    seen.add(candle.time);
    deduped.push(candle);
  }
  return deduped;
};

/* ── formatting ── */
export const priceDecimals = (value) => {
  const abs = Math.abs(value);
  if (abs >= 1) return 2;
  if (abs >= 0.01) return 4;
  if (abs >= 0.0001) return 6;
  return 8;
};
export const formatPrice = (value) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const digits = priceDecimals(value);
  return value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
};
export const formatVolume = (value) => {
  if (!Number.isFinite(value) || value <= 0) return '—';
  if (value >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(2)}K`;
  return value.toFixed(0);
};
export const formatPercent = (value) => `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
export const formatHorizon = (seconds) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  if (seconds < 90) return `${Math.round(seconds)}S`;
  if (seconds < 5400) return `${Math.round(seconds / 60)}M`;
  if (seconds < 129600) return `${Math.round(seconds / 3600)}H`;
  return `${Math.round(seconds / 86400)}D`;
};

/* fixes ugly axis labels for tiny prices (crypto) */
export const applyAutoPriceFormat = (series, candles) => {
  if (!series || !candles?.length) return;
  const precision = priceDecimals(candles[candles.length - 1].close);
  const minMove = Number((10 ** -precision).toFixed(precision));
  try {
    series.applyOptions({ priceFormat: { type: 'price', precision, minMove } });
  } catch { /* noop */ }
};

/* ── shared chart options ── */
export const baseChartOptions = () => ({
  autoSize: true,
  attributionLogo: false, // ← removes TradingView logo (v4.2+ / v5)
  layout: {
    background: { color: C.bg },
    textColor: C.axis,
    fontSize: 11,
    fontFamily: MONO_FONT,
  },
  grid: {
    vertLines: { color: 'rgba(255,255,255,0.028)' },
    horzLines: { color: 'rgba(255,255,255,0.045)' },
  },
  crosshair: {
    mode: CrosshairMode.Magnet, // ← snaps to bar close, professional feel
    vertLine: { color: C.crosshair, width: 1, style: LineStyle.Dashed, labelBackgroundColor: C.crosshairLabel },
    horzLine: { color: C.crosshair, width: 1, style: LineStyle.Dashed, labelBackgroundColor: C.crosshairLabel },
  },
  rightPriceScale: { borderColor: C.border, textColor: C.axis, scaleMargins: { top: 0.08, bottom: 0.24 } },
  timeScale: {
    borderColor: C.border,
    timeVisible: true,
    secondsVisible: false,
    rightOffset: 8,
    barSpacing: 10,
    minBarSpacing: 2,
    maxBarSpacing: 32,
  },
  localization: { priceFormatter: formatPrice },
});