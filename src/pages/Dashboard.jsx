import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { ShieldCheck, AlertTriangle, Droplets, ArrowRight } from 'lucide-react';

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ total: 0, safe: 0, unsafe: 0 });
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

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
