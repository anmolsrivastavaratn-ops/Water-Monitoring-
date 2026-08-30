import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ArrowLeft, QrCode, MapPin, CheckCircle2 } from 'lucide-react';

export default function AddDevice() {
  const navigate = useNavigate();
  
  // Form State
  const [deviceId, setDeviceId] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState('Borewell');
  const [villageId, setVillageId] = useState('');
  const [location, setLocation] = useState(null);
  
  // Options State
  const [villages, setVillages] = useState([]);
  
  // UI State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [locationLoading, setLocationLoading] = useState(false);

  useEffect(() => {
    // Fetch villages for dropdown
    const fetchVillages = async () => {
      try {
        const { data } = await supabase.from('villages').select('id, name');
        if (data) setVillages(data);
      } catch (err) {
        console.error('Error fetching villages:', err);
      }
    };
    fetchVillages();
  }, []);

  const handleGetLocation = () => {
    setLocationLoading(true);
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser');
      setLocationLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        });
        setLocationLoading(false);
      },
      (err) => {
        setError('Unable to retrieve your location. Please ensure location permissions are granted.');
        setLocationLoading(false);
      }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!deviceId.trim()) {
      setError('Device ID is required');
      return;
    }

    setLoading(true);

    try {
      // 1. Check if device ID already exists
      const { data: existingDevice } = await supabase
        .from('devices')
        .select('id')
        .eq('id', deviceId)
        .single();
        
      if (existingDevice) {
        throw new Error('A device with this ID already exists');
      }

      // 2. Insert new device
      const { error: insertError } = await supabase
        .from('devices')
        .insert([
          {
            id: deviceId,
            device_uid: deviceId,
            name: name || `Device ${deviceId.substring(0, 4)}`,
            type: type.toLowerCase(),
            village_id: villageId || null,
            status: 'pending',
            latitude: location?.latitude || null,
            longitude: location?.longitude || null
          }
        ]);

      if (insertError) throw insertError;

      // 3. Redirect on success
      navigate('/devices');
      
    } catch (err) {
      setError(err.message || 'Failed to save device');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-center space-x-4">
        <button 
          onClick={() => navigate(-1)} 
          className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
          title="Go back"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-2xl font-bold text-gray-900">Add New Device</h1>
      </div>

      <div className="card p-8">
        {error && (
          <div className="mb-6 p-4 bg-danger/10 border border-danger/20 rounded-xl text-danger text-sm flex items-start">
            <span className="font-medium">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Device ID with QR Scan Placeholder */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Device ID <span className="text-danger">*</span>
              </label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={deviceId}
                  onChange={(e) => setDeviceId(e.target.value)}
                  className="flex-1 px-4 py-3 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors bg-surface text-gray-900"
                  placeholder="Enter unique ID"
                  required
                />
                <button 
                  type="button" 
                  className="w-12 h-12 flex items-center justify-center bg-gray-50 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-100 transition-colors"
                  title="Scan QR Code"
                >
                  <QrCode size={20} />
                </button>
              </div>
            </div>

            {/* Device Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Device Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors bg-surface text-gray-900"
                placeholder="e.g. North Handpump"
              />
            </div>

            {/* Source Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Source Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors bg-surface appearance-none text-gray-900"
              >
                <option value="Borewell">Borewell</option>
                <option value="Handpump">Handpump</option>
                <option value="Pond">Pond</option>
                <option value="Other">Other</option>
              </select>
            </div>

            {/* Village */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Village Assignment
              </label>
              <select
                value={villageId}
                onChange={(e) => setVillageId(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors bg-surface appearance-none text-gray-900"
              >
                <option value="">Select Village...</option>
                {villages.map(v => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Location */}
          <div className="pt-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Device Location
            </label>
            
            {location ? (
              <div className="flex items-center space-x-3 text-success bg-success/5 border border-success/20 p-4 rounded-xl">
                <CheckCircle2 size={24} />
                <div>
                  <div className="font-medium">Location captured successfully</div>
                  <div className="text-xs text-success/80 mt-0.5">
                    Lat: {location.latitude.toFixed(6)}, Lng: {location.longitude.toFixed(6)}
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGetLocation}
                disabled={locationLoading}
                className="w-full md:w-1/2 flex items-center justify-center space-x-2 px-4 py-4 rounded-xl border-2 border-dashed border-gray-300 text-gray-600 hover:bg-gray-50 hover:border-primary/50 hover:text-primary transition-all active:bg-gray-100"
              >
                <MapPin size={20} />
                <span className="font-medium">
                  {locationLoading ? 'Detecting coordinates...' : 'Use Current Location'}
                </span>
              </button>
            )}
          </div>

          <div className="pt-6 border-t border-gray-100 flex justify-end">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-6 py-3 font-medium text-gray-700 hover:bg-gray-100 rounded-xl mr-3 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary px-8 min-w-[150px]"
            >
              {loading ? 'Saving...' : 'Save Device'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
