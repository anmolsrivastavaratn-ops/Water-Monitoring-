import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { ArrowLeft, Activity, Droplet, Zap, Wind, RotateCw, Thermometer, BrainCircuit, ShieldCheck, ShieldAlert, TrendingUp } from 'lucide-react';
import { predictReading } from '../lib/mlApi';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

export default function DeviceDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  
  const [device, setDevice] = useState(null);
  const [readings, setReadings] = useState([]);
  const [lastFlush, setLastFlush] = useState(null);
  const [activeTab, setActiveTab] = useState('ph');
  const [loading, setLoading] = useState(true);
  const [isFlushing, setIsFlushing] = useState(false);
  const [mlPrediction, setMlPrediction] = useState(null);
  const [mlLoading, setMlLoading] = useState(false);

  // Define parameter configuration for the UI and chart
  const parameters = {
    ph: { label: 'pH Level', key: 'ph', unit: '', icon: Activity, color: '#0E7C86' },
    tds: { label: 'TDS', key: 'tds', unit: ' ppm', icon: Droplet, color: '#F59E0B' },
    turbidity: { label: 'Turbidity', key: 'turbidity', unit: ' NTU', icon: Wind, color: '#8B5CF6' },
    flow_rate: { label: 'Flow Rate', key: 'flow_rate', unit: ' L/min', icon: Zap, color: '#10B981' },
    temperature: { label: 'Temperature', key: 'temperature', unit: ' °C', icon: Thermometer, color: '#EF4444' },
  };

  useEffect(() => {
    const fetchDeviceDetails = async () => {
      try {
        setLoading(true);

        // 1. Fetch Device Meta
        const { data: deviceData } = await supabase
          .from('devices')
          .select('*')
          .eq('id', id)
          .single();
        if (deviceData) setDevice(deviceData);

        // 2. Fetch Historical Readings (Last 50 for the chart)
        const { data: readingsData } = await supabase
          .from('current_readings')
          .select('*')
          .eq('device_id', id)
          .order('created_at', { ascending: false })
          .limit(50);
          
        if (readingsData) {
          // Recharts wants older data first (left to right), so reverse the array
          setReadings(readingsData.reverse());
        }

        // 3. Fetch Last Flush Log
        const { data: flushData } = await supabase
          .from('flush_logs')
          .select('created_at')
          .eq('device_id', id)
          .order('created_at', { ascending: false })
          .limit(1);
          
        if (flushData && flushData.length > 0) {
          setLastFlush(flushData[0].created_at);
        }

      } catch (error) {
        console.error('Error fetching device details:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDeviceDetails();

    // Set up Real-time Subscription for Readings
    const channel = supabase.channel(`readings-${id}`)
      .on(
        'postgres_changes',
        {
          event: '*', // Listen for ALL events (INSERT and UPDATE)
          schema: 'public',
          table: 'current_readings',
          filter: `device_id=eq.${id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            // Append new reading to draw the live chart
            setReadings((prev) => {
              const newReadings = [...prev, payload.new];
              if (newReadings.length > 50) newReadings.shift();
              return newReadings;
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [id]);

  useEffect(() => {
    if (!readings || readings.length === 0) return;
    const latest = readings[readings.length - 1];
    let cancelled = false;

    async function runPrediction() {
      setMlLoading(true);
      try {
        const pred = await predictReading({
          ph: Number(latest.ph) || 7.0,
          tds: Number(latest.tds) || 300,
          turbidity: Number(latest.turbidity) || 5,
          flow_rate: Number(latest.flow_rate) || 10,
          temperature: Number(latest.temperature) || 25,
          device_id: id,
          device_name: device?.name,
        });
        if (!cancelled && pred) {
          setMlPrediction(pred);
        }
      } catch (err) {
        console.warn('ML Prediction failed:', err);
      } finally {
        if (!cancelled) setMlLoading(false);
      }
    }

    runPrediction();
    return () => {
      cancelled = true;
    };
  }, [readings, id, device?.name]);

  const handleStartFlush = async () => {
    try {
      setIsFlushing(true);
      
      const { error } = await supabase
        .from('flush_logs')
        .insert({
          device_id: id,
          triggered_by: user?.id || null,
          status: 'initiated'
        });

      if (error) throw error;
      
      // Simulate network/device delay
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      const now = new Date().toISOString();
      setLastFlush(now);
      toast.success('Auto-flush sequence initiated successfully!');

    } catch (error) {
      console.error('Error initiating flush:', error);
      toast.error('Failed to initiate flush sequence.');
    } finally {
      setIsFlushing(false);
    }
  };

  const formatDate = (dateString, format = 'full') => {
    if (!dateString) return 'Never';
    const date = new Date(dateString);
    if (format === 'time') {
      return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleString('en-IN', { 
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
    });
  };

  const currentReading = readings.length > 0 ? readings[readings.length - 1] : null;

  if (loading) {
    return <div className="p-8 text-center text-gray-500">Loading device data...</div>;
  }

  if (!device) {
    return <div className="p-8 text-center text-danger">Device not found.</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header and Back Link */}
      <div>
        <Link to="/devices" className="inline-flex items-center space-x-2 text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors mb-4">
          <ArrowLeft size={16} />
          <span>Back to Devices</span>
        </Link>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{device.name}</h1>
            <p className="text-sm text-gray-500 mt-1 capitalize">
              {device.type} • ID: <span className="font-mono">{device.id}</span>
            </p>
          </div>
          <div>
            {device.status === 'safe' && (
              <span className="px-4 py-1.5 text-sm font-bold tracking-wide uppercase bg-success/10 text-success rounded-full">
                Safe
              </span>
            )}
            {device.status === 'unsafe' && (
              <span className="px-4 py-1.5 text-sm font-bold tracking-wide uppercase bg-danger/10 text-danger rounded-full">
                Unsafe
              </span>
            )}
            {device.status === 'pending' && (
              <span className="px-4 py-1.5 text-sm font-bold tracking-wide uppercase bg-orange-100 text-orange-600 rounded-full">
                Pending
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 4 Stat Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-gray-900">Live Parameters</h2>
          <span className="text-xs font-medium text-gray-500 flex items-center">
            <span className="relative flex h-2 w-2 mr-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-success"></span>
            </span>
            Last updated: {formatDate(currentReading?.created_at)}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Object.entries(parameters).map(([key, config]) => {
            const Icon = config.icon;
            const value = currentReading ? currentReading[config.key] : null;
            
            return (
              <div key={key} className="card p-5 border-l-4" style={{ borderLeftColor: config.color }}>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-gray-500">{config.label}</h3>
                  <Icon size={18} style={{ color: config.color }} />
                </div>
                <div className="text-3xl font-bold text-gray-900 mt-2">
                  {value !== null && value !== undefined ? Number(value).toFixed(2) : '-'}
                  <span className="text-sm font-medium text-gray-500 ml-1">{config.unit}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ML Intelligence & Risk Forecast Panel */}
      <div className="card p-6 bg-gradient-to-br from-gray-900 via-slate-900 to-teal-950 text-white shadow-xl border border-teal-500/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-white/10 gap-2">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-teal-500/20 text-teal-400 rounded-lg border border-teal-500/30">
              <BrainCircuit size={22} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                ML Real-Time Intelligence & Risk Forecast
                {mlLoading && <span className="text-xs text-teal-300 font-normal animate-pulse">(Analyzing...)</span>}
              </h2>
              <p className="text-xs text-gray-300">
                Live inference powered by Isolation Forest (Anomaly) + Gradient Boosting (Risk)
              </p>
            </div>
          </div>
          <Link
            to="/ml-analytics"
            className="text-xs text-teal-300 hover:text-teal-200 underline font-medium self-start sm:self-auto"
          >
            Open Full ML Analytics &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-5">
          {/* 1. Anomaly Status */}
          <div className="bg-white/5 rounded-xl p-4 border border-white/10 flex flex-col justify-between">
            <div>
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Model 1: Anomaly Status</span>
              <div className="mt-2 flex items-center space-x-2">
                {mlPrediction?.anomaly_status === 'Normal' && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    <ShieldCheck size={16} className="mr-1.5" /> Normal
                  </span>
                )}
                {mlPrediction?.anomaly_status === 'Unusual' && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    <ShieldAlert size={16} className="mr-1.5" /> Unusual
                  </span>
                )}
                {mlPrediction?.anomaly_status === 'Severe Anomaly' && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                    <ShieldAlert size={16} className="mr-1.5" /> Severe Anomaly
                  </span>
                )}
                {(!mlPrediction || mlPrediction.anomaly_status === 'ML Offline') && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-bold bg-gray-500/20 text-gray-300 border border-gray-500/30">
                    {mlPrediction?.anomaly_status || 'Awaiting ML Data'}
                  </span>
                )}
              </div>
            </div>
            <div className="mt-3 text-xs text-gray-400">
              Raw Anomaly Score: <span className="font-mono text-white font-semibold">
                {mlPrediction?.anomaly_score != null ? mlPrediction.anomaly_score.toFixed(4) : '—'}
              </span>
            </div>
          </div>

          {/* 2. Projected Risk Level */}
          <div className="bg-white/5 rounded-xl p-4 border border-white/10 flex flex-col justify-between">
            <div>
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Overall Risk Assessment</span>
              <div className="mt-2 flex items-center space-x-2">
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-bold border ${
                  mlPrediction?.risk_level === 'Low'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : mlPrediction?.risk_level === 'Medium'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                    : mlPrediction?.risk_level === 'High' || mlPrediction?.risk_level === 'Critical'
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                    : 'bg-gray-500/20 text-gray-300 border-gray-500/30'
                }`}>
                  <TrendingUp size={16} className="mr-1.5" />
                  {mlPrediction?.risk_level || 'Normal'}
                </span>
              </div>
            </div>
            <p className="mt-3 text-xs text-gray-300">
              {mlPrediction?.anomaly_status === 'Severe Anomaly'
                ? 'High risk of contamination detected. Consider triggering an auto-flush.'
                : mlPrediction?.anomaly_status === 'Unusual'
                ? 'Minor sensor deviation detected. Continuing real-time tracking.'
                : 'All sensor indicators are within nominal potable water baselines.'}
            </p>
          </div>

          {/* 3. Multi-Horizon Forecast */}
          <div className="bg-white/5 rounded-xl p-4 border border-white/10 flex flex-col justify-between">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Model 2: Risk Horizons</span>
            <div className="grid grid-cols-3 gap-2 mt-2 text-center">
              <div className="p-2 rounded-lg bg-white/5">
                <div className="text-xs text-gray-400">7-Day</div>
                <div className="text-base font-bold text-teal-300 mt-0.5">
                  {mlPrediction?.risk_7d != null ? `${Math.round(mlPrediction.risk_7d * 100)}%` : '—'}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-white/5">
                <div className="text-xs text-gray-400">14-Day</div>
                <div className="text-base font-bold text-cyan-300 mt-0.5">
                  {mlPrediction?.risk_14d != null ? `${Math.round(mlPrediction.risk_14d * 100)}%` : '—'}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-white/5">
                <div className="text-xs text-gray-400">30-Day</div>
                <div className="text-base font-bold text-sky-300 mt-0.5">
                  {mlPrediction?.risk_30d != null ? `${Math.round(mlPrediction.risk_30d * 100)}%` : '—'}
                </div>
              </div>
            </div>
            <div className="mt-2 text-[10px] text-gray-400 text-center">
              {mlPrediction?.risk_7d != null ? 'Rolling trend probability' : 'Requires >=30d sensor history'}
            </div>
          </div>
        </div>

        {/* Actionable Water Safety & Future Storage Advisory */}
        {mlPrediction && (
          <div className="mt-5 pt-4 border-t border-white/10">
            <div className={`p-4 rounded-xl border text-sm ${
              mlPrediction.will_get_bad_in_7d || mlPrediction.will_get_bad_in_14d || !mlPrediction.is_safe
                ? 'bg-amber-500/20 border-amber-400/40 text-amber-100'
                : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-100'
            }`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center space-x-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                    mlPrediction.is_safe ? 'bg-emerald-400 text-gray-950' : 'bg-rose-500 text-white'
                  }`}>
                    {mlPrediction.safety_status || (mlPrediction.is_safe ? 'Safe to Drink' : 'Unsafe')}
                  </span>
                  <span className="font-bold text-sm text-white">
                    {mlPrediction.advisory_title || 'Water Quality Advisory'}
                  </span>
                </div>

                <div className="flex items-center space-x-2 text-xs">
                  <span className={`px-2 py-0.5 rounded font-semibold ${
                    mlPrediction.will_get_bad_in_7d ? 'bg-rose-500/40 text-rose-200 border border-rose-400' : 'bg-white/10 text-gray-300'
                  }`}>
                    7d Degradation: {mlPrediction.will_get_bad_in_7d ? 'YES' : 'NO'}
                  </span>
                  <span className={`px-2 py-0.5 rounded font-semibold ${
                    mlPrediction.will_get_bad_in_14d ? 'bg-amber-500/40 text-amber-200 border border-amber-400' : 'bg-white/10 text-gray-300'
                  }`}>
                    14d Degradation: {mlPrediction.will_get_bad_in_14d ? 'YES' : 'NO'}
                  </span>
                </div>
              </div>

              <p className="text-xs text-gray-200 mb-2">
                {mlPrediction.advisory_message}
              </p>

              <div className="p-3 bg-black/30 rounded-lg border border-white/10 text-xs font-medium text-cyan-200 flex items-start space-x-2">
                <span className="font-bold uppercase tracking-wider text-teal-300 flex-shrink-0">Storage Action:</span>
                <span>{mlPrediction.storage_recommendation}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Charts Section */}
      <div className="card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 border-b border-gray-100 pb-4 gap-4">
          <h2 className="text-lg font-bold text-gray-900">Historical Data (24h)</h2>
          
          {/* Tabs */}
          <div className="flex bg-gray-100 p-1 rounded-lg">
            {Object.entries(parameters).map(([key, config]) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
                  activeTab === key 
                    ? 'bg-white text-gray-900 shadow-sm' 
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {config.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-72 w-full">
          {readings.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={readings} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                <XAxis 
                  dataKey="created_at" 
                  tickFormatter={(val) => formatDate(val, 'time')}
                  tick={{ fontSize: 12, fill: '#9ca3af' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis 
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 12, fill: '#9ca3af' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip 
                  labelFormatter={(val) => formatDate(val)}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.1)' }}
                />
                <Line 
                  type="monotone" 
                  dataKey={parameters[activeTab].key} 
                  stroke={parameters[activeTab].color} 
                  strokeWidth={3}
                  dot={false}
                  activeDot={{ r: 6, strokeWidth: 0 }}
                  animationDuration={500}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-gray-400">
              No reading data available for this device yet.
            </div>
          )}
        </div>
      </div>

      {/* Auto-Flush Card */}
      <div className="card p-6 bg-gradient-to-br from-primary/5 to-surface">
        <div className="flex items-center space-x-3 mb-2">
          <div className="p-2 bg-primary/10 rounded-lg text-primary">
            <RotateCw size={24} />
          </div>
          <h2 className="text-xl font-bold text-gray-900">Auto-Flush System</h2>
        </div>
        <p className="text-gray-600 mb-6 max-w-2xl">
          Initiate a manual flush cycle to clear sediment and debris from the sensors. 
          This is recommended when Turbidity or TDS levels spike unexpectedly.
        </p>
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-white rounded-xl border border-gray-100 shadow-sm gap-4">
          <div>
            <div className="text-sm text-gray-500 font-medium">Last Flush Operation</div>
            <div className="text-gray-900 font-semibold mt-1">
              {formatDate(lastFlush)}
            </div>
          </div>
          <button 
            onClick={handleStartFlush}
            disabled={isFlushing}
            className="btn-primary px-6 py-2 min-w-[160px]"
          >
            {isFlushing ? 'Initiating...' : 'Start Flush Now'}
          </button>
        </div>
      </div>
    </div>
  );
}
