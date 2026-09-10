import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { ShieldCheck, AlertTriangle, Droplets, ArrowRight, BrainCircuit, Activity, ShieldAlert } from 'lucide-react';
import { checkHealth, getDashboard } from '../lib/mlApi';

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ total: 0, safe: 0, unsafe: 0 });
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mlHealth, setMlHealth] = useState(null);
  const [mlStations, setMlStations] = useState([]);

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        setLoading(true);

        // Fetch counts from 'devices' table
        // Note: Using head: true makes it a count-only request
        const { count: totalCount } = await supabase
          .from('devices')
          .select('*', { count: 'exact', head: true });

        const { count: safeCount } = await supabase
          .from('devices')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'safe');

        const { count: unsafeCount } = await supabase
          .from('devices')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'unsafe');

        setStats({
          total: totalCount || 0,
          safe: safeCount || 0,
          unsafe: unsafeCount || 0,
        });

        // Fetch recent alerts
        const { data: alertsData } = await supabase
          .from('alerts')
          .select(`
            id, 
            message, 
            created_at, 
            devices ( name )
          `)
          .order('created_at', { ascending: false })
          .limit(3);

        if (alertsData) {
          setRecentAlerts(alertsData);
        }

        // Fetch ML Backend status and station forecasts
        const [healthRes, dashRes] = await Promise.all([
          checkHealth().catch(() => null),
          getDashboard().catch(() => null),
        ]);
        if (healthRes) setMlHealth(healthRes);
        if (dashRes && Array.isArray(dashRes)) setMlStations(dashRes);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchDashboardData();
  }, []);

  // Format date helper
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', { 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard Overview</h1>
        <Link 
          to="/devices"
          className="btn-primary px-4 py-2 text-sm flex items-center space-x-2 w-auto min-h-0"
        >
          <span>View All Devices</span>
          <ArrowRight size={16} />
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Total Devices */}
        <div className="card flex flex-col p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-gray-500 font-medium">Total Devices</h3>
            <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Droplets size={20} />
            </div>
          </div>
          <span className="text-4xl font-bold text-gray-900">
            {loading ? '-' : stats.total}
          </span>
        </div>

        {/* Safe Sources */}
        <div className="card flex flex-col p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-gray-500 font-medium">Safe Sources</h3>
            <div className="w-10 h-10 rounded-lg bg-success/10 text-success flex items-center justify-center">
              <ShieldCheck size={20} />
            </div>
          </div>
          <span className="text-4xl font-bold text-success">
            {loading ? '-' : stats.safe}
          </span>
        </div>

        {/* Alerts */}
        <div className="card flex flex-col p-6 border-danger/20">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-gray-500 font-medium">Active Alerts</h3>
            <div className="w-10 h-10 rounded-lg bg-danger/10 text-danger flex items-center justify-center">
              <AlertTriangle size={20} />
            </div>
          </div>
          <span className="text-4xl font-bold text-danger">
            {loading ? '-' : stats.unsafe}
          </span>
        </div>
      </div>

      {/* ML Predictive Intelligence Section */}
      <div className="card p-6 bg-gradient-to-r from-teal-900 via-cyan-900 to-sky-950 text-white shadow-lg overflow-hidden relative">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-300 flex-shrink-0">
              <BrainCircuit size={26} />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-xl font-bold text-white">ML Predictive Engine</h2>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  mlHealth?.models_loaded 
                    ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/30'
                    : 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                    mlHealth?.models_loaded ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                  }`} />
                  {mlHealth?.models_loaded ? 'Models Loaded (Online)' : 'Connecting / Offline'}
                </span>
              </div>
              <p className="text-sm text-cyan-200/80 mt-1 max-w-xl">
                Dual-model intelligence: Model 1 flags sensor anomalies in real-time via Isolation Forest.
                Model 2 forecasts 7/14/30-day contamination risk probabilities via Gradient Boosting.
              </p>
            </div>
          </div>
          <Link
            to="/ml-analytics"
            className="self-start md:self-center px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-gray-950 font-bold text-sm flex items-center space-x-2 shadow-md hover:shadow-teal-500/20 transition-all flex-shrink-0"
          >
            <span>Open ML Analytics</span>
            <ArrowRight size={16} />
          </Link>
        </div>

        {/* Station Risk Snippets & Early Warning Advisory */}
        {mlStations.length > 0 && (
          <div className="mt-5 pt-4 border-t border-cyan-800/60">
            {mlStations.some((s) => s.will_get_bad_in_7d || s.will_get_bad_in_14d || !s.is_safe) && (
              <div className="mb-3 p-3 bg-amber-500/20 border border-amber-400/40 rounded-xl text-xs flex items-start space-x-2.5">
                <AlertTriangle size={18} className="text-amber-300 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-amber-200 uppercase tracking-wide">Early Warning & Water Saving Advisory: </span>
                  <span className="text-cyan-100">
                    ML Model 2 forecasts water quality degradation within 7–14 days for active monitoring points. 
                    <strong> Action Required:</strong> Begin storing and rationing clean water today in backup tanks for future use.
                  </span>
                </div>
              </div>
            )}

            <div className="text-xs uppercase tracking-wider font-semibold text-cyan-300/80 mb-2 flex items-center justify-between">
              <span>Live Station Safety & Contamination Forecasts</span>
              <span className="text-[11px] text-cyan-400/70 lowercase font-normal">updated from dual ML models</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {mlStations.slice(0, 3).map((st) => (
                <div key={st.station} className="bg-white/10 backdrop-blur-sm rounded-lg p-3 border border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-white truncate">{st.station}</span>
                    <span className={`text-[11px] px-2 py-0.5 rounded font-bold uppercase tracking-wider ${
                      st.is_safe 
                        ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/30' 
                        : 'bg-rose-500/30 text-rose-200 border border-rose-400/30'
                    }`}>
                      {st.is_safe ? 'Safe' : 'Unsafe'}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-xs text-cyan-200">
                    <span>7-Day Risk: <strong>{st.risk_7d != null ? `${Math.round(st.risk_7d * 100)}%` : '—'}</strong></span>
                    <span>14-Day: <strong>{st.risk_14d != null ? `${Math.round(st.risk_14d * 100)}%` : '—'}</strong></span>
                  </div>

                  {(st.will_get_bad_in_7d || st.will_get_bad_in_14d) && (
                    <div className="mt-2 text-[11px] text-amber-300 font-medium">
                      ⚠️ {st.will_get_bad_in_7d ? 'Degrades in 7 days' : 'Degrades in 14 days'} (Start saving water)
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Recent Alerts Section */}
      <div className="card mt-8 overflow-hidden border-0 shadow-sm ring-1 ring-gray-100">
        <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
          <h2 className="text-lg font-bold text-gray-900">Recent Alerts</h2>
          <Link to="/alerts" className="text-sm font-medium text-primary hover:text-primary-dark transition-colors">
            View All
          </Link>
        </div>

        <div className="divide-y divide-gray-100">
          {loading ? (
            <div className="text-center p-8 text-gray-500">Loading alerts...</div>
          ) : recentAlerts.length > 0 ? (
            recentAlerts.map((alert) => (
              <div key={alert.id} className="p-6 hover:bg-gray-50 transition-colors flex items-start justify-between">
                <div>
                  <div className="flex items-center space-x-3 mb-1">
                    <div className="w-2 h-2 rounded-full bg-danger"></div>
                    <h3 className="font-semibold text-gray-900">
                      {alert.devices?.name || 'Unknown Device'}
                    </h3>
                  </div>
                  <p className="text-gray-600 ml-5">{alert.message}</p>
                </div>
                <span className="text-sm text-gray-400 whitespace-nowrap">
                  {formatDate(alert.created_at)}
                </span>
              </div>
            ))
          ) : (
            <div className="p-12 text-center flex flex-col items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-success/10 text-success flex items-center justify-center mb-4">
                <ShieldCheck size={32} />
              </div>
              <h3 className="text-gray-900 font-medium text-lg mb-1">Everything is safe!</h3>
              <p className="text-gray-500">No recent alerts or issues reported.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
