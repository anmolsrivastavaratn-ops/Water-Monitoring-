import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Plus, Droplets, Waves, MapPin, Search } from 'lucide-react';

export default function DeviceList() {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // 1. Fetch initial list of devices
    const fetchDevices = async () => {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from('devices')
          .select(`
            *,
            current_readings (
              status
            )
          `)
          .order('name');
        
        if (error) throw error;
        if (data) {
          // Map the live status from current_readings if available
          const devicesWithLiveStatus = data.map(device => ({
            ...device,
            live_status: device.current_readings && device.current_readings.length > 0 
              ? device.current_readings[0].status 
              : device.status
          }));
          setDevices(devicesWithLiveStatus);
        }
      } catch (error) {
        console.error('Error fetching devices:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDevices();

    // 2. Setup real-time subscription for device status changes
    const channel = supabase.channel('schema-db-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'devices',
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setDevices((prev) => [...prev, payload.new]);
          } else if (payload.eventType === 'UPDATE') {
            setDevices((prev) => 
              prev.map(device => device.id === payload.new.id ? payload.new : device)
            );
          } else if (payload.eventType === 'DELETE') {
            setDevices((prev) => prev.filter(device => device.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const getSourceIcon = (type) => {
    switch(type?.toLowerCase()) {
      case 'borewell': return <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center"><Droplets size={16} /></div>;
      case 'pond': return <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-600 flex items-center justify-center"><Waves size={16} /></div>;
      case 'handpump': return <div className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center"><Droplets size={16} /></div>;
      default: return <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center"><MapPin size={16} /></div>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">My Devices</h1>
        <Link 
          to="/devices/add"
          className="flex items-center space-x-2 text-sm font-medium text-white bg-primary px-4 py-2 rounded-lg hover:bg-primary-dark transition-colors"
        >
          <Plus size={18} />
          <span>Add Device</span>
        </Link>
      </div>

      {/* List / Grid */}
      <div>
        {loading ? (
          <div className="text-center p-12 text-gray-500">Loading devices...</div>
        ) : devices.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {devices.map((device) => (
              <div 
                key={device.id} 
                onClick={() => navigate(`/devices/${device.id}`)}
                className="card flex flex-col p-6 cursor-pointer hover:border-primary/50 hover:shadow-md transition-all active:scale-[0.98]"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-4">
                    {getSourceIcon(device.type)}
                    <div>
                      <h3 className="font-semibold text-lg text-gray-900">{device.name}</h3>
                      <p className="text-sm text-gray-500 capitalize">{device.type}</p>
                    </div>
                  </div>
                </div>
                
                <div className="mt-auto pt-4 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-sm text-gray-500">ID: <span className="font-mono text-gray-900">{device.id}</span></span>
                  <div>
                    {device.live_status === 'safe' && (
                      <span className="px-3 py-1 text-xs font-bold tracking-wide uppercase bg-success/10 text-success rounded-full">
                        Safe
                      </span>
                    )}
                    {device.live_status === 'unsafe' && (
                      <span className="px-3 py-1 text-xs font-bold tracking-wide uppercase bg-danger/10 text-danger rounded-full">
                        Unsafe
                      </span>
                    )}
                    {device.live_status === 'pending' && (
                      <span className="px-3 py-1 text-xs font-bold tracking-wide uppercase bg-orange-100 text-orange-600 rounded-full">
                        Pending
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card p-12 text-center flex flex-col items-center justify-center border-dashed bg-gray-50/50">
            <Search className="text-gray-300 mb-4" size={48} />
            <h3 className="text-gray-900 font-medium text-lg">No devices found</h3>
            <p className="text-gray-500 mt-2">Add your first device to start monitoring.</p>
          </div>
        )}
      </div>
    </div>
  );
}
