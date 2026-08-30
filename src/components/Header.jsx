import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { LogOut } from 'lucide-react';

export default function Header() {
  const { user } = useAuth();
  
  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <header className="h-16 bg-surface border-b border-gray-200 sticky top-0 z-10 flex items-center justify-between px-8">
      <div>
        {/* Can be used for page title, breadcrumbs or search in the future */}
      </div>
      
      <div className="flex items-center space-x-4">
        <div className="text-sm">
          <span className="text-gray-500">Gram Panchayat: </span>
          <span className="font-bold text-gray-900">{user?.email ? user.email.split('@')[0] : 'Admin'}</span>
        </div>
        
        <button 
          onClick={handleLogout}
          className="p-2 text-gray-500 hover:text-danger hover:bg-danger/10 rounded-lg transition-colors"
          title="Logout"
        >
          <LogOut size={20} />
        </button>
      </div>
    </header>
  );
}
