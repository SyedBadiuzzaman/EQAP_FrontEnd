import { useEffect, useState } from 'react';
import { MainChart } from '../components/charts/MainChart';
import { PredictionChart } from '../components/charts/PredictionChart';
import { Header } from '../components/layout/Header';
import { Button } from '../components/ui/Button';
import { useTickerData } from '../hooks/useTickerData';
import { TICKERS } from '../utils/formatters';

/* small stat card used on the prediction page */
function StatCard({ label, value, valueClass = 'text-neutral-200', children }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
      <div className="font-mono text-[9px] uppercase tracking-[0.24em] text-neutral-600">{label}</div>
      <div className={`mt-2 font-mono text-xl font-semibold [font-variant-numeric:tabular-nums] ${valueClass}`}>
        {value}
      </div>
      {children}
    </div>
  );
}

export function DashboardPage() {
  const {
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
  } = useTickerData();

  const [predictionLine, setPredictionLine] = useState(null);

  useEffect(() => {
    setPredictionLine(null);
  }, [ticker, interval]);

  const handleRunPrediction = async () => {
    if (!chartData?.candles?.length) return;
    setShowPredict(true);

    const result = await handlePredict();

    const lastCandle = chartData.candles[chartData.candles.length - 1];
    const target = result?.priceValue ?? lastCandle.close;
    const step = interval === '1d' ? 86400 : interval === '1h' ? 3600 : 60;
    const delta = (target - lastCandle.close) / 7;

    const line = [{ time: lastCandle.time, value: lastCandle.close }];
    for (let i = 1; i <= 7; i += 1) {
      line.push({ time: lastCandle.time + i * step, value: lastCandle.close + delta * i });
    }
    setPredictionLine(line);
  };

  const isUp = typeof summary.change === 'string' && summary.change.startsWith('+');
  const dirUp = String(prediction.direction).includes('UP');
  const parsedConfidence = Number.parseFloat(prediction.confidence);
  const confPct = Number.isFinite(parsedConfidence)
    ? Math.round(Math.min(100, Math.max(0, parsedConfidence)))
    : null;

  return (
    <div className="min-h-screen bg-black font-sans text-neutral-300 antialiased">
      {/* home → logo · prediction → back button */}
      <Header wsReady={wsReady} onBack={showPredict ? () => setShowPredict(false) : undefined} />

      <div className="flex flex-col lg:h-[calc(100vh-56px)] lg:flex-row">
        {showPredict ? (
          /* ══════════ PREDICTION PAGE ══════════ */
          <main className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 lg:p-6">
            {predictionError && (
              <p className="rounded-lg border border-[#FF4D5D]/20 bg-[#FF4D5D]/[0.06] px-3 py-2 font-mono text-[11px] text-[#FF5A68]">
                {predictionError}
              </p>
            )}

            {/* page heading */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-white">ML Forecast</h1>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.24em] text-neutral-600">
                  {currentLabel} · {interval.toUpperCase()} · {prediction.insight}
                </p>
              </div>
              <span
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-xs font-semibold ${
                  dirUp ? 'bg-white/[0.08] text-neutral-100' : 'bg-[#FF4D5D]/10 text-[#FF5A68]'
                }`}
              >
                {prediction.direction} {prediction.change}
              </span>
            </div>

            {/* clear view of everything — stat cards */}
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <StatCard label="Current Price" value={summary.price} />
              <StatCard
                label="Target Price"
                value={prediction.price}
                valueClass={dirUp ? 'text-neutral-50' : 'text-[#FF5A68]'}
              />
              <StatCard
                label="Projected Change"
                value={prediction.change}
                valueClass={dirUp ? 'text-neutral-100' : 'text-[#FF5A68]'}
              />
              <StatCard label="Confidence" value={confPct === null ? '—' : `${confPct}%`}>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      confPct === null ? 'bg-transparent' : confPct >= 50 ? 'bg-neutral-100' : 'bg-[#FF4D5D]/80'
                    }`}
                    style={{ width: `${confPct ?? 0}%` }}
                  />
                </div>
              </StatCard>
            </div>

            {/* chart fills the rest of the page */}
            <PredictionChart
              chartData={chartData}
              predictionLine={predictionLine}
              symbol={currentLabel}
              loading={predicting}
              className="flex min-h-0 flex-1 flex-col"
              bodyClassName="min-h-[420px] flex-1"
            />
          </main>
        ) : (
          /* ══════════ HOME DASHBOARD ══════════ */
          <>
            <main className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-black">
              <div className="flex flex-1 flex-col gap-3 p-4">
                {error && (
                  <p className="rounded-lg border border-[#FF4D5D]/20 bg-[#FF4D5D]/[0.06] px-3 py-2 font-mono text-[11px] text-[#FF5A68]">
                    {error}
                  </p>
                )}
                <MainChart
                  chartData={chartData}
                  loading={loading}
                  symbol={currentLabel}
                  timeframe={interval}
                  onTimeframeChange={setIntervalValue}
                />
              </div>
            </main>

            <aside className="flex w-full flex-col overflow-y-auto border-t border-white/[0.06] bg-[#030303] lg:w-[320px] lg:border-l lg:border-t-0">
              <div className="border-b border-white/[0.06] p-4">
                <label
                  htmlFor="asset-select"
                  className="mb-2 block font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-neutral-600"
                >
                  Select Asset
                </label>
                <select
                  id="asset-select"
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-white/10 bg-black px-3 py-2.5 font-mono text-sm font-semibold text-neutral-100 outline-none transition focus:border-white/40"
                >
                  {TICKERS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-b border-white/[0.06] p-4">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-lg font-semibold text-white">{summary.ticker}</span>
                  <span className={`font-mono text-sm font-semibold ${isUp ? 'text-neutral-100' : 'text-[#FF5A68]'}`}>
                    {summary.change}
                  </span>
                </div>
                <div className="mb-4 font-mono text-3xl font-semibold tracking-tight text-white [font-variant-numeric:tabular-nums]">
                  {summary.price}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    ['High', summary.high],
                    ['Low', summary.low],
                    ['Vol', summary.volume],
                    ['Open', summary.open],
                  ].map(([k, v]) => (
                    <div key={k} className="space-y-1">
                      <div className="font-mono text-[9px] uppercase tracking-[0.24em] text-neutral-600">{k}</div>
                      <div className="font-mono text-sm font-semibold text-neutral-200">{v}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-b border-white/[0.06] p-4">
                <div className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-neutral-600">
                  Market Sentiment
                </div>
                <div className="space-y-4">
                  {[
                    ['Social', sentiment.social],
                    ['News', sentiment.news],
                    ['Overall', sentiment.overall],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <div className="mb-1 flex justify-between font-mono text-xs text-neutral-400">
                        <span>{k}</span>
                        <span className="font-semibold text-neutral-200">{v.toFixed(2)}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${v >= 0.5 ? 'bg-neutral-100' : 'bg-[#FF4D5D]/70'}`}
                          style={{ width: `${Math.round(v * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-auto p-4">
                <Button
                  onClick={handleRunPrediction}
                  disabled={loading || predicting || !chartData?.candles?.length}
                  size="lg"
                  className="w-full"
                >
                  {predicting ? 'Running inference…' : 'Run ML Prediction'}
                </Button>
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
}