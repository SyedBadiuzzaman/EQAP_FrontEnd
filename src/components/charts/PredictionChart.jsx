import { useEffect, useMemo, useRef, useState } from 'react';
import {
  addSeries,
  applyAutoPriceFormat,
  applyWatermark,
  baseChartOptions,
  C,
  createChart,
  isV5,
  LineStyle,
  normalizeTimestamp,
  parseCandlesticks,
  setSeriesMarkers,
} from './chartKit';

export function PredictionChart({
  chartData,
  predictionLine,
  symbol = 'MARKET',
  loading = false,
  className = '',
  bodyClassName = 'h-[320px]',
}) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const candleSeriesRef = useRef(null);
  const lineSeriesRef = useRef(null);
  const upperBandRef = useRef(null);
  const lowerBandRef = useRef(null);
  const priceLineRef = useRef(null);
  const markersRef = useRef(null);
  const appliedRef = useRef({ length: 0, lastTime: null });
  const [hoverValue, setHoverValue] = useState(null);

  const candles = useMemo(() => {
    const raw = Array.isArray(chartData?.candles) ? chartData.candles : Array.isArray(chartData) ? chartData : [];
    return parseCandlesticks(raw);
  }, [chartData]);

  const pred = useMemo(() => {
    if (!Array.isArray(predictionLine)) return [];
    return predictionLine
      .map((p) => ({
        time: normalizeTimestamp(p?.time ?? p?.timestamp),
        value: Number(p?.value ?? p?.price),
        upper: Number(p?.upper),
        lower: Number(p?.lower),
      }))
      .filter((p) => p.time !== null && Number.isFinite(p.value))
      .sort((a, b) => a.time - b.time);
  }, [predictionLine]);

  const lastClose = candles.length ? candles[candles.length - 1].close : null;

  const stepVol = useMemo(() => {
    if (candles.length < 2) return 0.002;
    const recent = candles.slice(-30);
    let sum = 0;
    for (const c of recent) sum += Math.abs(c.close - c.open) / (c.open || 1);
    return Math.min(0.012, Math.max(0.0008, sum / recent.length));
  }, [candles]);

  const bandedPred = useMemo(() => {
    if (!pred.length) return [];
    if (pred.some((p) => Number.isFinite(p.upper) && Number.isFinite(p.lower))) return pred;
    return pred.map((p, i) => {
      const spread = Math.abs(p.value) * stepVol * Math.sqrt(i + 1);
      return { ...p, upper: p.value + spread, lower: p.value - spread };
    });
  }, [pred, stepVol]);

  const forecast = useMemo(() => {
    if (!pred.length || lastClose === null) return null;
    const target = pred[pred.length - 1].value;
    return { target, up: target - lastClose >= 0 };
  }, [pred, lastClose]);

  const junctionTime = useMemo(() => {
    if (!pred.length || !candles.length) return null;
    const candleTimes = new Set(candles.map((c) => c.time));
    const match = pred.find((p) => candleTimes.has(p.time));
    return match ? match.time : candles[candles.length - 1]?.time ?? null;
  }, [pred, candles]);

  const applyMarkers = (markers) => {
    const series = candleSeriesRef.current;
    if (!series) return;
    if (isV5 && markersRef.current && typeof markersRef.current.setMarkers === 'function') {
      markersRef.current.setMarkers(markers);
      return;
    }
    markersRef.current = setSeriesMarkers(series, markers);
  };

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, baseChartOptions());

    const candleSeries = addSeries(chart, 'candle', {
      upColor: C.upDim,
      downColor: C.downDim,
      wickUpColor: C.upDim,
      wickDownColor: C.downDim,
      borderVisible: false,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const upperBand = addSeries(chart, 'line', {
      color: 'rgba(255,255,255,0.14)',
      lineWidth: 1,
      lineStyle: LineStyle.SparseDotted,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    const lowerBand = addSeries(chart, 'line', {
      color: 'rgba(255,255,255,0.14)',
      lineWidth: 1,
      lineStyle: LineStyle.SparseDotted,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });

    const lineSeries = addSeries(chart, 'line', {
      color: C.predUp,
      lineWidth: 2,
      lineStyle: LineStyle.Dashed,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: true,
      crosshairMarkerRadius: 3,
    });

    const handleCrosshair = (param) => {
      const v = param?.seriesData?.get(lineSeries)?.value;
      setHoverValue(Number.isFinite(v) ? v : null);
    };
    chart.subscribeCrosshairMove(handleCrosshair);

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    lineSeriesRef.current = lineSeries;
    upperBandRef.current = upperBand;
    lowerBandRef.current = lowerBand;

    return () => {
      chart.unsubscribeCrosshairMove(handleCrosshair);
      try {
        markersRef.current?.destroy?.();
      } catch { /* noop */ }
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      lineSeriesRef.current = null;
      upperBandRef.current = null;
      lowerBandRef.current = null;
      priceLineRef.current = null;
      markersRef.current = null;
      appliedRef.current = { length: 0, lastTime: null };
    };
  }, []);

  useEffect(() => {
    applyWatermark(chartRef.current, `${symbol} · FORECAST`, 52);
  }, [symbol]);

  useEffect(() => {
    const chart = chartRef.current;
    const cs = candleSeriesRef.current;
    const ls = lineSeriesRef.current;
    if (!chart || !cs || !ls) return;

    const lastCandle = candles[candles.length - 1];
    const applied = appliedRef.current;
    const isTickUpdate =
      candles.length > 0 &&
      candles.length === applied.length &&
      lastCandle &&
      lastCandle.time === applied.lastTime;

    if (isTickUpdate) {
      cs.update(lastCandle);
    } else {
      applyAutoPriceFormat(cs, candles);
      cs.setData(candles);
      applyMarkers(
        junctionTime !== null
          ? [{ time: junctionTime, position: 'inBar', shape: 'circle', color: 'rgba(255,255,255,0.9)', size: 1 }]
          : [],
      );
      appliedRef.current = { length: candles.length, lastTime: lastCandle?.time ?? null };
      chart.timeScale().fitContent();
    }

    ls.applyOptions({ color: forecast?.up === false ? C.predDown : C.predUp });
    ls.setData(pred);

    upperBandRef.current?.setData(
      bandedPred.map((p) => ({ time: p.time, value: p.upper })).filter((p) => Number.isFinite(p.value)),
    );
    lowerBandRef.current?.setData(
      bandedPred.map((p) => ({ time: p.time, value: p.lower })).filter((p) => Number.isFinite(p.value)),
    );

    if (priceLineRef.current) {
      cs.removePriceLine(priceLineRef.current);
      priceLineRef.current = null;
    }
    if (forecast) {
      priceLineRef.current = cs.createPriceLine({
        price: forecast.target,
        color: forecast.up ? C.up : C.down,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: 'TARGET',
      });
    }
  }, [candles, pred, bandedPred, forecast, junctionTime]);

  const up = forecast?.up !== false;

  return (
    <section className={`overflow-hidden rounded-2xl border border-white/[0.07] bg-black shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)] ${className}`}>
      <div className={`relative ${bodyClassName}`}>
        <div ref={containerRef} className="absolute inset-0" />

        {/* forecast legend */}
        <div className="pointer-events-none absolute left-3 top-2 z-10 select-none font-mono text-[11px] [font-variant-numeric:tabular-nums]">
          <div className="flex items-center gap-2 text-neutral-500">
            <span className={`inline-block w-5 border-t-2 border-dashed ${up ? 'border-white/80' : 'border-[#FF4D5D]/80'}`} />
            <span className="text-[10px] uppercase tracking-[0.18em]">Forecast</span>
            {hoverValue != null && (
              <b className={`font-medium ${up ? 'text-neutral-100' : 'text-[#FF5A68]'}`}>
                {hoverValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}
              </b>
            )}
          </div>
        </div>

        {!loading && (!candles.length || !pred.length) && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3">
            <span className="font-mono text-xl text-neutral-800">◌</span>
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-neutral-600">Awaiting model output</p>
          </div>
        )}

        {loading && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 backdrop-blur-[2px]">
            <div className="flex flex-col items-center gap-4">
              <span className="size-8 animate-spin rounded-full border-2 border-white/10 border-t-white/80" />
              <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-neutral-500">Running inference</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}