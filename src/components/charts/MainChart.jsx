import { useEffect, useMemo, useRef, useState } from 'react';
import {
  addSeries,
  applyAutoPriceFormat,
  applyWatermark,
  baseChartOptions,
  C,
  createChart,
  formatPercent,
  formatPrice,
  formatVolume,
  LineStyle,
  parseCandlesticks,
} from './chartKit';

const TIMEFRAMES = ['1m', '1h', '1d'];

export function MainChart({
  chartData,
  loading = false,
  symbol = 'MARKET',
  timeframe = '1h',
  onTimeframeChange,
}) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const candleSeriesRef = useRef(null);
  const volumeSeriesRef = useRef(null);
  const priceLineRef = useRef(null);
  const appliedRef = useRef({ length: 0, lastTime: null });
  const rafRef = useRef(0);
  const [hoveredBar, setHoveredBar] = useState(null);

  const candles = useMemo(() => {
    const raw = Array.isArray(chartData?.candles) ? chartData.candles : (chartData ?? []);
    return parseCandlesticks(raw);
  }, [chartData]);

  const stats = useMemo(() => {
    if (!candles.length) return null;
    const last = candles[candles.length - 1];
    const prev = candles[candles.length - 2];
    const base = prev ? prev.close : last.open;
    const change = last.close - base;
    let high = -Infinity;
    let low = Infinity;
    let volume = 0;
    for (const c of candles) {
      if (c.high > high) high = c.high;
      if (c.low < low) low = c.low;
      volume += c.volume;
    }
    return { last: last.close, change, changePct: base ? (change / base) * 100 : 0, high, low, volume };
  }, [candles]);

  const isUp = (stats?.change ?? 0) >= 0;

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, baseChartOptions());

    const candleSeries = addSeries(chart, 'candle', {
      upColor: C.up,
      downColor: C.down,
      wickUpColor: C.up,
      wickDownColor: C.down,
      borderVisible: false,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const volumeSeries = addSeries(chart, 'histogram', {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
      lastValueVisible: false,
      priceLineVisible: false,
    });
    chart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });

    /* rAF-throttled crosshair — one legend render per frame max */
    const handleCrosshair = (param) => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const bar = param?.seriesData?.get(candleSeries);
        if (!param?.time || !bar || bar.open === undefined) {
          setHoveredBar(null);
          return;
        }
        setHoveredBar({ ...bar, time: param.time });
      });
    };
    chart.subscribeCrosshairMove(handleCrosshair);

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;

    return () => {
      cancelAnimationFrame(rafRef.current);
      chart.unsubscribeCrosshairMove(handleCrosshair);
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
      priceLineRef.current = null;
      appliedRef.current = { length: 0, lastTime: null };
    };
  }, []);

  useEffect(() => {
    applyWatermark(chartRef.current, `${symbol} · ${timeframe.toUpperCase()}`);
  }, [symbol, timeframe]);

  /* ── smart data sync: O(1) update() on ticks, setData() only on structure change ── */
  useEffect(() => {
    const chart = chartRef.current;
    const series = candleSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    if (!chart || !series) return;

    const last = candles[candles.length - 1];
    const applied = appliedRef.current;
    const isTickUpdate =
      candles.length > 0 &&
      candles.length === applied.length &&
      last &&
      last.time === applied.lastTime;

    if (isTickUpdate) {
      series.update(last); // repaints only the live bar
      volumeSeries?.update({
        time: last.time,
        value: last.volume,
        color: last.close >= last.open ? C.volumeUp : C.volumeDown,
      });
    } else {
      applyAutoPriceFormat(series, candles);
      series.setData(candles);
      volumeSeries?.setData(
        candles.map((c) => ({
          time: c.time,
          value: c.volume,
          color: c.close >= c.open ? C.volumeUp : C.volumeDown,
        })),
      );
      appliedRef.current = { length: candles.length, lastTime: last?.time ?? null };
      if (candles.length > 160) chart.timeScale().scrollToRealTime();
      else chart.timeScale().fitContent();
    }

    if (priceLineRef.current) {
      series.removePriceLine(priceLineRef.current);
      priceLineRef.current = null;
    }
    if (last) {
      const up = last.close >= last.open;
      priceLineRef.current = series.createPriceLine({
        price: last.close,
        color: up ? C.up : C.down,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: '',
      });
    }
  }, [candles]);

  const activeBar = hoveredBar ?? candles[candles.length - 1] ?? null;
  const barDelta = activeBar && activeBar.open ? ((activeBar.close - activeBar.open) / activeBar.open) * 100 : 0;

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-black shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]">
      <div className="h-px w-full bg-gradient-to-r from-transparent via-white/25 to-transparent opacity-40" />

      <header className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-white/[0.06] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className={`relative flex size-2 shrink-0 rounded-full ${isUp ? 'bg-neutral-100' : 'bg-[#FF4D5D]'}`}>
            <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-40 ${isUp ? 'bg-neutral-100' : 'bg-[#FF4D5D]'}`} />
          </span>
          <h2 className="truncate text-sm font-semibold tracking-wide text-neutral-100">{symbol}</h2>
          <span className="rounded border border-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-neutral-500">
            {timeframe}
          </span>
        </div>

        {stats && (
          <div className="flex items-baseline gap-2.5">
            <span className={`font-mono text-lg font-semibold [font-variant-numeric:tabular-nums] ${isUp ? 'text-neutral-50' : 'text-[#FF5A68]'}`}>
              {formatPrice(stats.last)}
            </span>
            <span className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] ${isUp ? 'bg-white/[0.08] text-neutral-100' : 'bg-[#FF4D5D]/10 text-[#FF5A68]'}`}>
              {isUp ? '▲' : '▼'} {formatPercent(stats.changePct)}
            </span>
          </div>
        )}

        {stats && (
          <dl className="ml-auto hidden items-center gap-5 font-mono text-[11px] lg:flex">
            <div>
              <dt className="text-[9px] uppercase tracking-[0.18em] text-neutral-600">High</dt>
              <dd className="text-neutral-300">{formatPrice(stats.high)}</dd>
            </div>
            <div>
              <dt className="text-[9px] uppercase tracking-[0.18em] text-neutral-600">Low</dt>
              <dd className="text-neutral-300">{formatPrice(stats.low)}</dd>
            </div>
            <div>
              <dt className="text-[9px] uppercase tracking-[0.18em] text-neutral-600">Volume</dt>
              <dd className="text-neutral-300">{formatVolume(stats.volume)}</dd>
            </div>
          </dl>
        )}

        <nav className="flex items-center gap-0.5 rounded-lg border border-white/[0.06] bg-white/[0.02] p-0.5">
          {TIMEFRAMES.map((tf) => {
            const active = tf === timeframe;
            return (
              <button
                key={tf}
                type="button"
                onClick={() => onTimeframeChange?.(tf)}
                className={`rounded-md px-3 py-1 font-mono text-[11px] uppercase transition-colors ${
                  active ? 'bg-white/10 text-neutral-100' : 'text-neutral-500 hover:text-neutral-300'
                }`}
              >
                {tf}
              </button>
            );
          })}
        </nav>
      </header>

      <div className="relative h-[440px] md:h-[540px]">
        <div ref={containerRef} className="absolute inset-0" />

        <div className="pointer-events-none absolute left-3 top-2 z-10 select-none font-mono text-[11px] [font-variant-numeric:tabular-nums]">
          <div className="flex items-center gap-2">
            <span className="font-semibold tracking-wide text-neutral-200">{symbol}</span>
            <span className="rounded border border-white/10 px-1 py-px text-[9px] uppercase tracking-widest text-neutral-500">{timeframe}</span>
          </div>
          {activeBar && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-neutral-500">
              <span>O <b className="font-medium text-neutral-200">{formatPrice(activeBar.open)}</b></span>
              <span>H <b className="font-medium text-neutral-200">{formatPrice(activeBar.high)}</b></span>
              <span>L <b className="font-medium text-neutral-200">{formatPrice(activeBar.low)}</b></span>
              <span>C <b className="font-medium text-neutral-200">{formatPrice(activeBar.close)}</b></span>
              <span className={barDelta >= 0 ? 'text-neutral-100' : 'text-[#FF5A68]'}>{formatPercent(barDelta)}</span>
            </div>
          )}
        </div>

        {!loading && candles.length === 0 && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3">
            <div className="flex items-end gap-1" aria-hidden>
              <span className="h-5 w-1 rounded-sm bg-white/10" />
              <span className="h-5 w-1 rounded-sm bg-white/15" />
              <span className="h-4 w-1 rounded-sm bg-[#FF4D5D]/30" />
              <span className="h-8 w-1 rounded-sm bg-white/10" />
              <span className="h-6 w-1 rounded-sm bg-[#FF4D5D]/25" />
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-neutral-600">No market data</p>
          </div>
        )}

        {loading && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 backdrop-blur-[2px]">
            <div className="flex flex-col items-center gap-4">
              <span className="size-8 animate-spin rounded-full border-2 border-white/10 border-t-white/80" />
              <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-neutral-500">Loading market data</span>
            </div>
          </div>
        )}
      </div>

      <footer className="flex items-center justify-between border-t border-white/[0.06] px-4 py-2 font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-600">
        <span>{symbol} · {timeframe.toUpperCase()}</span>
        <span>UTC · Live</span>
      </footer>
    </section>
  );
}