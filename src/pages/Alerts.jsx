import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { AlertTriangle, CheckCircle2, Search } from 'lucide-react';

export default function Alerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAlerts();

    // Set up Real-time Subscription for Alerts
    const channel = supabase.channel('public:alerts')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'alerts' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            // Need to fetch the device name for the new alert manually
            // since the realtime payload doesn't include joined tables
            fetchSingleAlert(payload.new.id);
          } else if (payload.eventType === 'UPDATE') {
            setAlerts((prev) => 
              prev.map(alert => alert.id === payload.new.id ? { ...alert, ...payload.new } : alert)
            );
          } else if (payload.eventType === 'DELETE') {
            setAlerts((prev) => prev.filter(alert => alert.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('alerts')
        .select(`
          *,
          devices ( name )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) setAlerts(data);
    } catch (error) {
      console.error('Error fetching alerts:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSingleAlert = async (id) => {
    try {
      const { data } = await supabase
        .from('alerts')
        .select(`*, devices ( name )`)
        .eq('id', id)
        .single();
        
      if (data) {
        setAlerts((prev) => [data, ...prev]);
      }
    } catch (error) {
      console.error('Error fetching single alert:', error);
    }
  };

  const handleMarkResolved = async (id) => {
    try {
      const { error } = await supabase
        .from('alerts')
        .update({ resolved: true })
        .eq('id', id);
        
      if (error) throw error;
      // Optimistic UI update is handled by realtime subscription, 
      // but we can also update it immediately for a snappier feel:
      setAlerts((prev) => prev.map(a => a.id === id ? { ...a, resolved: true } : a));
    } catch (error) {
      console.error('Error resolving alert:', error);
      alert('Failed to resolve alert.');
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-IN', { 
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
    });
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">System Alerts</h1>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100 text-xs uppercase text-gray-500 font-semibold tracking-wider">
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Device</th>
                <th className="px-6 py-4">Issue Description</th>
                <th className="px-6 py-4">Time Detected</th>
                <th className="px-6 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-gray-500">
                    Loading alerts...
                  </td>
                </tr>
              ) : alerts.length > 0 ? (
                alerts.map((alert) => (
                  <tr key={alert.id} className={`transition-colors hover:bg-gray-50 ${alert.resolved ? 'bg-gray-50/50 opacity-80' : ''}`}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {alert.resolved ? (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-success/10 text-success">
                          <CheckCircle2 size={14} className="mr-1" />
                          Resolved
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-danger/10 text-danger">
                          <AlertTriangle size={14} className="mr-1" />
                          Active
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="font-semibold text-gray-900">
                        {alert.devices?.name || 'Unknown Device'}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className={`text-sm ${alert.resolved ? 'text-gray-500' : 'text-gray-900'}`}>
                        {alert.message}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDate(alert.created_at)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      {!alert.resolved && (
                        <button
                          onClick={() => handleMarkResolved(alert.id)}
                          className="text-sm font-medium text-primary hover:text-primary-dark transition-colors"
                        >
                          Mark Resolved
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center justify-center text-gray-500">
                      <div className="w-16 h-16 rounded-full bg-success/10 text-success flex items-center justify-center mb-4">
                        <CheckCircle2 size={32} />
                      </div>
                      <h3 className="text-gray-900 font-medium text-lg mb-1">All clear!</h3>
                      <p>There are no active alerts in the system.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
