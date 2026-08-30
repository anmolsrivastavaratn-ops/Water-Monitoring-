import React, { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import { Toaster, toast } from 'react-hot-toast';
import { supabase } from '../lib/supabase';

export default function Layout() {
  useEffect(() => {
    // Global listener for new alerts across the entire app
    const channel = supabase.channel('global-alerts')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'alerts' },
        (payload) => {
          toast.error(
            `New Alert: ${payload.new.message}`, 
            { 
              duration: 6000,
              icon: '⚠️',
              style: {
                borderRadius: '10px',
                background: '#333',
                color: '#fff',
              },
            }
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background font-sans flex">
      {/* Toast Notifications Provider */}
      <Toaster position="top-right" />
      
      {/* Fixed Sidebar */}
      <Sidebar />
      
      {/* Main Content Area (offset by sidebar width) */}
      <div className="flex-1 ml-64 flex flex-col min-h-screen">
        <Header />
        
        {/* Page Content Container */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-8 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
