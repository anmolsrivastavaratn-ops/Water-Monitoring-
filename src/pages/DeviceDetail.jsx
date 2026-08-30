import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { ArrowLeft, Activity, Droplet, Zap, Wind, RotateCw } from 'lucide-react';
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

  // Define parameter configuration for the UI and chart
  const parameters = {
    ph: { label: 'pH Level', key: 'ph', unit: '', icon: Activity, color: '#0E7C86' },
    tds: { label: 'TDS', key: 'tds', unit: ' ppm', icon: Droplet, color: '#F59E0B' },
    turbidity: { label: 'Turbidity', key: 'turbidity', unit: ' NTU', icon: Wind, color: '#8B5CF6' },
    flow_rate: { label: 'Flow Rate', key: 'flow_rate', unit: ' L/min', icon: Zap, color: '#10B981' },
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                  {value !== null && value !== undefined ? value.toFixed(2) : '-'}
                  <span className="text-sm font-medium text-gray-500 ml-1">{config.unit}</span>
                </div>
              </div>
            );
          })}
        </div>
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
