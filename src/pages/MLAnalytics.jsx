import React, { useState, useEffect, useCallback } from 'react';
import { checkHealth, predictReading, getDashboard, getAlerts, ML_API_BASE } from '../lib/mlApi';
import {
  BrainCircuit, Activity, Wifi, WifiOff, RefreshCw,
  ShieldCheck, ShieldAlert, ShieldX, TrendingUp,
  Droplet, Thermometer, Waves, Zap, FlaskConical,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, PieChart, Pie,
} from 'recharts';

// ── Color constants ──────────────────────────────────────────────────
const STATUS_COLORS = {
  Normal: '#10B981',
  Unusual: '#F59E0B',
  'Severe Anomaly': '#EF4444',
  'ML Offline': '#6B7280',
  Unknown: '#6B7280',
};

const RISK_COLORS = {
  Low: '#10B981',
  Medium: '#F59E0B',
  High: '#F97316',
  Critical: '#EF4444',
  Unknown: '#6B7280',
};

// ── Risk Gauge Component ─────────────────────────────────────────────
function RiskGauge({ label, value, color }) {
  const percentage = value != null ? Math.round(value * 100) : null;
  const circumference = 2 * Math.PI * 40;
  const dashOffset = percentage != null
    ? circumference - (percentage / 100) * circumference
    : circumference;

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-24 h-24">
        <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="40" fill="none" stroke="#f3f4f6" strokeWidth="8" />
          <circle
            cx="50" cy="50" r="40" fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 1s ease-in-out' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-lg font-bold text-gray-900">
            {percentage != null ? `${percentage}%` : '—'}
          </span>
        </div>
      </div>
      <span className="mt-2 text-sm font-medium text-gray-500">{label}</span>
    </div>
  );
}

// ── Safety Status Badge ──────────────────────────────────────────────
function SafetyBadge({ isSafe, statusText }) {
  if (isSafe) {
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
        <ShieldCheck size={14} className="mr-1 text-emerald-600" />
        {statusText || 'Safe to Drink'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
      <ShieldAlert size={14} className="mr-1 text-rose-600" />
      {statusText || 'Unsafe / Contaminated'}
    </span>
  );
}

// ── Anomaly Status Badge ─────────────────────────────────────────────
function AnomalyBadge({ status }) {
  const config = {
    Normal: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', Icon: ShieldCheck },
    Unusual: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', Icon: ShieldAlert },
    'Severe Anomaly': { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', Icon: ShieldX },
  };
  const c = config[status] || config.Normal;
  const Icon = c.Icon;

  return (
    <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold tracking-wide uppercase border ${c.bg} ${c.text} ${c.border}`}>
      <Icon size={14} className="mr-1.5" />
      {status}
    </span>
  );
}

// ── Main Page ────────────────────────────────────────────────────────
export default function MLAnalytics() {
  const [health, setHealth] = useState(null);
  const [dashboard, setDashboard] = useState([]);
  const [mlAlerts, setMlAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Prediction tester state
  const [testInput, setTestInput] = useState({
    ph: 7.0,
    tds: 300,
    turbidity: 5,
    flow_rate: 10,
    temperature: 25,
  });
  const [prediction, setPrediction] = useState(null);
  const [predicting, setPredicting] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      const [h, d, a] = await Promise.all([
        checkHealth(),
        getDashboard(),
        getAlerts(20),
      ]);
      setHealth(h);
      setDashboard(d || []);
      setMlAlerts(a || []);
    } catch (err) {
      console.error('Failed to fetch ML data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    // Auto-refresh every 30 seconds
    const interval = setInterval(fetchAll, 30000);
    return () => clearInterval(interval);
  }, [fetchAll]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchAll();
  };

  const handlePredict = async () => {
    setPredicting(true);
    const result = await predictReading(testInput);
    setPrediction(result);
    setPredicting(false);
  };

  const isOnline = health && health.status !== undefined;

  // Build chart data for anomaly distribution
  const anomalyCounts = dashboard.reduce(
    (acc, s) => {
      const status = s.anomaly_status || 'Normal';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    },
    {}
  );
  const anomalyChartData = Object.entries(anomalyCounts).map(([name, value]) => ({
    name,
    value,
    color: STATUS_COLORS[name] || '#6B7280',
  }));

  // Risk distribution for bar chart
  const riskBuckets = { 'Low (0-25%)': 0, 'Medium (25-50%)': 0, 'High (50-75%)': 0, 'Critical (75-100%)': 0 };
  dashboard.forEach((s) => {
    const maxRisk = Math.max(s.risk_7d || 0, s.risk_14d || 0, s.risk_30d || 0);
    if (maxRisk >= 0.75) riskBuckets['Critical (75-100%)']++;
    else if (maxRisk >= 0.5) riskBuckets['High (50-75%)']++;
    else if (maxRisk >= 0.25) riskBuckets['Medium (25-50%)']++;
    else riskBuckets['Low (0-25%)']++;
  });
  const riskChartData = Object.entries(riskBuckets).map(([name, count]) => ({ name, count }));
  const riskBarColors = ['#10B981', '#F59E0B', '#F97316', '#EF4444'];

  return (
    <div className="space-y-6">
      {/* ── Header ───────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center">
            <BrainCircuit size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">ML Analytics</h1>
            <p className="text-sm text-gray-500">AI-powered anomaly detection & risk forecasting</p>
          </div>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center space-x-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
        >
          <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
          <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      {/* ── Connection Status Banner ─────────────────────────────── */}
      <div
        className={`rounded-xl border p-4 flex items-center justify-between transition-all ${
          isOnline
            ? 'bg-emerald-50 border-emerald-200'
            : 'bg-red-50 border-red-200'
        }`}
      >
        <div className="flex items-center space-x-3">
          {isOnline ? (
            <>
              <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
                <Wifi size={16} className="text-emerald-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-emerald-800">ML Backend Connected</p>
                <p className="text-xs text-emerald-600">
                  Models: {health.models_loaded ? 'Loaded ✓' : 'Not loaded ✗'} •
                  {' '}{health.model1} + {health.model2}
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center">
                <WifiOff size={16} className="text-red-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-red-800">ML Backend Offline</p>
                <p className="text-xs text-red-600">
                  Cannot reach {ML_API_BASE} — start the FastAPI server to enable predictions
                </p>
              </div>
            </>
          )}
        </div>
        {isOnline && (
          <span className="text-xs font-medium px-3 py-1 rounded-full bg-emerald-100 text-emerald-700">
            v{health.version}
          </span>
        )}
      </div>

      {loading ? (
        <div className="text-center p-16 text-gray-500">Loading ML analytics...</div>
      ) : (
        <>
          {/* ── Future Water Conservation & Early Warning Banner ───── */}
          {dashboard.some((s) => s.will_get_bad_in_7d || s.will_get_bad_in_14d || !s.is_safe) && (
            <div className="rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-rose-500/10 p-5 shadow-sm">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center flex-shrink-0 shadow">
                  <AlertTriangle size={22} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900">
                    Early Warning: Water Quality Degradation Forecasted (Action Recommended)
                  </h3>
                  <p className="text-sm text-gray-700 mt-1">
                    Based on multi-horizon Machine Learning forecasting and historical previous year seasonal patterns, 
                    elevated contamination risks are detected within the next <strong>7 to 14 days</strong> for active stations.
                  </p>
                  <div className="mt-3 p-3 bg-white/80 rounded-xl border border-amber-200 text-xs font-medium text-amber-900 flex items-center space-x-2">
                    <span className="font-bold uppercase tracking-wider text-amber-800">Recommendation:</span>
                    <span>Start storing clean water in backup domestic/community reservoirs now. Clean inlet filtration meshes and ration usage before degradation begins.</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── Station Overview Grid ─────────────────────────────── */}
          {dashboard.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-gray-900">Station Overview & Safety Forecasts</h2>
                <span className="text-xs text-gray-500">Includes 7d & 14d horizon predictions from Model 2</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {dashboard.map((station, idx) => (
                  <div
                    key={idx}
                    className="card p-5 hover:shadow-md transition-shadow flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="font-semibold text-gray-900">{station.station}</h3>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {station.district} {station.mining_affected ? '• ⛏ Mining Area' : ''}
                          </p>
                        </div>
                        <AnomalyBadge status={station.anomaly_status || 'Normal'} />
                      </div>

                      {/* Safety & Degradation Tags */}
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        <SafetyBadge isSafe={station.is_safe} statusText={station.safety_status} />
                        {station.will_get_bad_in_7d && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-red-100 text-red-800 border border-red-200">
                            ⚠️ Bad in 7 Days
                          </span>
                        )}
                        {station.will_get_bad_in_14d && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            ⚡ Bad in 14 Days
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-around pt-3 border-t border-gray-100">
                        <RiskGauge
                          label="7-Day"
                          value={station.risk_7d}
                          color={station.risk_7d >= 0.35 ? '#EF4444' : station.risk_7d >= 0.2 ? '#F59E0B' : '#10B981'}
                        />
                        <RiskGauge
                          label="14-Day"
                          value={station.risk_14d}
                          color={station.risk_14d >= 0.35 ? '#EF4444' : station.risk_14d >= 0.2 ? '#F59E0B' : '#10B981'}
                        />
                        <RiskGauge
                          label="30-Day"
                          value={station.risk_30d}
                          color={station.risk_30d >= 0.4 ? '#EF4444' : station.risk_30d >= 0.2 ? '#F59E0B' : '#10B981'}
                        />
                      </div>

                      {station.storage_recommendation && (
                        <div className="mt-3 pt-2.5 border-t border-gray-100 text-[11px] text-gray-600 bg-gray-50/70 p-2 rounded-lg">
                          <span className="font-semibold text-gray-800">Action: </span>
                          {station.storage_recommendation}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Charts Row ────────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Anomaly Distribution Pie */}
            <div className="card p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4">Anomaly Distribution</h2>
              {anomalyChartData.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={anomalyChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={4}
                        dataKey="value"
                        label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                      >
                        {anomalyChartData.map((entry, i) => (
                          <Cell key={i} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-gray-400">
                  No station data available
                </div>
              )}
            </div>

            {/* Risk Level Distribution Bar */}
            <div className="card p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4">Risk Level Distribution</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={riskChartData} margin={{ top: 5, right: 20, bottom: 30, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#9ca3af' }} angle={-15} textAnchor="end" />
                    <YAxis tick={{ fontSize: 12, fill: '#9ca3af' }} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {riskChartData.map((_, i) => (
                        <Cell key={i} fill={riskBarColors[i]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* ── Live Prediction Tester ─────────────────────────────── */}
          <div className="card p-6 bg-gradient-to-br from-purple-50/60 to-white">
            <div className="flex items-center space-x-3 mb-4">
              <div className="p-2 bg-purple-100 rounded-lg text-purple-600">
                <FlaskConical size={22} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-gray-900">Live Prediction Tester</h2>
                <p className="text-sm text-gray-500">Enter sensor values to get real-time ML predictions</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
              {[
                { key: 'ph', label: 'pH Level', icon: Activity, min: 0, max: 14, step: 0.1 },
                { key: 'tds', label: 'TDS (ppm)', icon: Droplet, min: 0, max: 10000, step: 1 },
                { key: 'turbidity', label: 'Turbidity (NTU)', icon: Waves, min: 0, max: 3000, step: 0.1 },
                { key: 'flow_rate', label: 'Flow Rate (L/s)', icon: Zap, min: 0, max: 200, step: 0.1 },
                { key: 'temperature', label: 'Temp (°C)', icon: Thermometer, min: -5, max: 55, step: 0.1 },
              ].map(({ key, label, icon: Icon, min, max, step }) => (
                <div key={key}>
                  <label className="flex items-center space-x-1.5 text-xs font-medium text-gray-600 mb-1.5">
                    <Icon size={13} />
                    <span>{label}</span>
                  </label>
                  <input
                    type="number"
                    value={testInput[key]}
                    onChange={(e) => setTestInput((prev) => ({ ...prev, [key]: parseFloat(e.target.value) || 0 }))}
                    min={min}
                    max={max}
                    step={step}
                    className="w-full px-3 py-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-300 focus:border-purple-400 transition-colors text-sm bg-white"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-start gap-6 flex-col lg:flex-row">
              <button
                onClick={handlePredict}
                disabled={predicting || !isOnline}
                className="px-6 py-3 bg-purple-600 text-white rounded-xl font-medium hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center space-x-2 shadow-sm"
              >
                <BrainCircuit size={18} />
                <span>{predicting ? 'Analyzing...' : 'Run Prediction'}</span>
              </button>

              {prediction && (
                <div className="flex-1 rounded-xl border border-purple-200 bg-white p-5 space-y-4 animate-[fadeIn_0.3s_ease-out]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <SafetyBadge isSafe={prediction.is_safe} statusText={prediction.safety_status} />
                      <AnomalyBadge status={prediction.anomaly_status} />
                      <span className="text-xs text-gray-500">
                        Score: <span className="font-mono font-semibold text-gray-900">{prediction.anomaly_score?.toFixed(4)}</span>
                      </span>
                    </div>
                    <span
                      className="text-xs font-bold px-3 py-1 rounded-full"
                      style={{
                        backgroundColor: (RISK_COLORS[prediction.risk_level] || '#6B7280') + '15',
                        color: RISK_COLORS[prediction.risk_level] || '#6B7280',
                      }}
                    >
                      {prediction.risk_level} Risk
                    </span>
                  </div>

                  {/* 7 & 14-Day Horizon Alerts */}
                  <div className="flex flex-wrap gap-2">
                    <div className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center space-x-1.5 ${
                      prediction.will_get_bad_in_7d ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    }`}>
                      <span>7-Day Degradation:</span>
                      <strong>{prediction.will_get_bad_in_7d ? 'YES (High Contamination Expected)' : 'NO (Stable)'}</strong>
                    </div>
                    <div className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center space-x-1.5 ${
                      prediction.will_get_bad_in_14d ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    }`}>
                      <span>14-Day Degradation:</span>
                      <strong>{prediction.will_get_bad_in_14d ? 'YES (High Contamination Expected)' : 'NO (Stable)'}</strong>
                    </div>
                  </div>

                  <div className="flex items-center justify-around pt-3 border-t border-gray-100">
                    <RiskGauge label="7-Day Risk" value={prediction.risk_7d}
                      color={prediction.risk_7d >= 0.35 ? '#EF4444' : prediction.risk_7d >= 0.2 ? '#F59E0B' : '#10B981'} />
                    <RiskGauge label="14-Day Risk" value={prediction.risk_14d}
                      color={prediction.risk_14d >= 0.35 ? '#EF4444' : prediction.risk_14d >= 0.2 ? '#F59E0B' : '#10B981'} />
                    <RiskGauge label="30-Day Risk" value={prediction.risk_30d}
                      color={prediction.risk_30d >= 0.4 ? '#EF4444' : prediction.risk_30d >= 0.2 ? '#F59E0B' : '#10B981'} />
                  </div>

                  {/* Actionable Water Storage & Future Advisory Callout */}
                  <div className={`p-4 rounded-xl border text-sm ${
                    prediction.will_get_bad_in_7d || prediction.will_get_bad_in_14d || !prediction.is_safe
                      ? 'bg-amber-500/10 border-amber-300 text-amber-950'
                      : 'bg-emerald-500/10 border-emerald-300 text-emerald-950'
                  }`}>
                    <div className="flex items-center space-x-2 font-bold mb-1">
                      <TrendingUp size={16} className={
                        prediction.will_get_bad_in_7d || prediction.will_get_bad_in_14d || !prediction.is_safe ? 'text-amber-600' : 'text-emerald-600'
                      } />
                      <span>{prediction.advisory_title || 'Water Quality Advisory'}</span>
                    </div>
                    <p className="text-xs text-gray-700 mb-2">
                      {prediction.advisory_message}
                    </p>
                    <div className="p-2.5 bg-white rounded-lg border border-gray-200 text-xs font-medium flex items-start space-x-2">
                      <span className="font-bold text-gray-900 flex-shrink-0">Action:</span>
                      <span className="text-gray-800">{prediction.storage_recommendation}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {!isOnline && (
              <p className="mt-3 text-sm text-red-500 flex items-center space-x-1.5">
                <WifiOff size={14} />
                <span>ML Backend offline — start the FastAPI server to use predictions</span>
              </p>
            )}
          </div>

          {/* ── Recent ML Alerts ──────────────────────────────────── */}
          {mlAlerts.length > 0 && (
            <div className="card overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50">
                <h2 className="text-lg font-bold text-gray-900">Recent Anomaly Alerts (ML)</h2>
              </div>
              <div className="divide-y divide-gray-100">
                {mlAlerts.slice(0, 10).map((alert, idx) => (
                  <div key={idx} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                    <div className="flex items-center space-x-4">
                      <AnomalyBadge status={alert.anomaly_status} />
                      <div>
                        <p className="font-medium text-gray-900">{alert.station}</p>
                        <p className="text-xs text-gray-500">
                          pH: {alert.pH} • TDS: {alert.TDS} • Turb: {alert.turbidity_NTU}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-gray-400">
                      {new Date(alert.timestamp).toLocaleString('en-IN', {
                        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
