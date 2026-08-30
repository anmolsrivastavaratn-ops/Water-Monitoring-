import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { FileText, Download, Calendar, BarChart2, MapPin } from 'lucide-react';

export default function Reports() {
  const [downloading, setDownloading] = useState(null);

  const downloadCSV = (csvContent, fileName) => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', fileName);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const convertToCSV = (data) => {
    if (!data || data.length === 0) return '';
    
    // Extract headers (keys of the first object)
    const headers = Object.keys(data[0]);
    
    // Convert rows
    const rows = data.map(row => 
      headers.map(header => {
        let val = row[header];
        if (val === null || val === undefined) val = '';
        // Handle nested objects by stringifying or extracting name
        if (typeof val === 'object') {
           val = val.name || JSON.stringify(val);
        }
        // Escape quotes and wrap in quotes if there's a comma
        const stringVal = String(val).replace(/"/g, '""');
        return `"${stringVal}"`;
      }).join(',')
    );
    
    return [headers.join(','), ...rows].join('\n');
  };

  const handleDownload = async (type) => {
    try {
      setDownloading(type);
      
      let data = [];
      const now = new Date();
      let fileName = '';

      if (type === 'weekly') {
        const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
        const { data: readings, error } = await supabase
          .from('current_readings')
          .select('*, devices(name, type)')
          .gte('created_at', lastWeek)
          .order('created_at', { ascending: false });
          
        if (error) throw error;
        
        // Flatten data for CSV
        data = readings.map(r => ({
          Reading_ID: r.id,
          Device_Name: r.devices?.name || 'Unknown',
          Device_Type: r.devices?.type || 'Unknown',
          pH: r.ph,
          TDS: r.tds,
          Turbidity: r.turbidity,
          Flow_Rate: r.flow_rate,
          Status: r.status || 'N/A',
          Timestamp: new Date(r.created_at).toLocaleString()
        }));
        fileName = `Weekly_Water_Quality_Report_${now.toISOString().split('T')[0]}.csv`;

      } else if (type === 'monthly') {
        const lastMonth = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
        const { data: readings, error } = await supabase
          .from('current_readings')
          .select('*, devices(name, type)')
          .gte('created_at', lastMonth)
          .order('created_at', { ascending: false });
          
        if (error) throw error;
        
        data = readings.map(r => ({
          Reading_ID: r.id,
          Device_Name: r.devices?.name || 'Unknown',
          Device_Type: r.devices?.type || 'Unknown',
          pH: r.ph,
          TDS: r.tds,
          Turbidity: r.turbidity,
          Flow_Rate: r.flow_rate,
          Status: r.status || 'N/A',
          Timestamp: new Date(r.created_at).toLocaleString()
        }));
        fileName = `Monthly_Water_Quality_Report_${now.toISOString().split('T')[0]}.csv`;

      } else if (type === 'village') {
        const { data: devices, error } = await supabase
          .from('devices')
          .select('*, villages(name)');
          
        if (error) throw error;
        
        data = devices.map(d => ({
          Device_ID: d.device_uid || d.id,
          Device_Name: d.name,
          Source_Type: d.type,
          Village_Name: d.villages?.name || 'Unassigned',
          Current_Status: d.status,
          Latitude: d.latitude || 'N/A',
          Longitude: d.longitude || 'N/A',
          Date_Added: new Date(d.created_at).toLocaleDateString()
        }));
        fileName = `Village_Infrastructure_Summary_${now.toISOString().split('T')[0]}.csv`;
      }

      if (data.length === 0) {
        alert('No data found for this report period.');
        return;
      }

      const csvContent = convertToCSV(data);
      downloadCSV(csvContent, fileName);

    } catch (error) {
      console.error('Error generating report:', error);
      alert('Failed to generate report.');
    } finally {
      setDownloading(null);
    }
  };

  const reports = [
    {
      id: 'weekly',
      title: 'Weekly Quality Report',
      description: 'Contains all sensor readings (pH, TDS, Turbidity) across all devices for the last 7 days.',
      icon: Calendar,
      color: 'text-primary',
      bgColor: 'bg-primary/10'
    },
    {
      id: 'monthly',
      title: 'Monthly Analytics',
      description: 'Comprehensive historical data covering the last 30 days of water quality measurements.',
      icon: BarChart2,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100'
    },
    {
      id: 'village',
      title: 'Village Infrastructure Summary',
      description: 'A complete inventory of all installed devices, their current operational status, and village mapping.',
      icon: MapPin,
      color: 'text-success',
      bgColor: 'bg-success/10'
    }
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center space-x-3 mb-8 border-b border-gray-200 pb-4">
        <FileText size={28} className="text-gray-900" />
        <h1 className="text-3xl font-bold text-gray-900">Data Reports</h1>
      </div>
      
      <p className="text-gray-600 mb-6 max-w-3xl">
        Generate and download structured CSV reports for offline analysis, auditing, and sharing with government stakeholders.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {reports.map((report) => {
          const Icon = report.icon;
          const isDownloading = downloading === report.id;

          return (
            <div key={report.id} className="card flex flex-col p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${report.bgColor} ${report.color}`}>
                  <Icon size={24} />
                </div>
              </div>
              
              <h2 className="text-xl font-bold text-gray-900 mb-2">{report.title}</h2>
              <p className="text-gray-500 text-sm mb-6 flex-1">
                {report.description}
              </p>
              
              <button
                onClick={() => handleDownload(report.id)}
                disabled={downloading !== null}
                className="w-full btn-primary py-2.5 flex items-center justify-center space-x-2 shadow-sm"
              >
                {isDownloading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <Download size={18} />
                    <span>Download CSV</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
