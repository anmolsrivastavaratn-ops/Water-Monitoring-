import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Droplets, Bell, FileText, Settings, Droplet, BrainCircuit } from 'lucide-react';

export default function Sidebar() {
  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/devices', label: 'Devices', icon: Droplets },
    { to: '/ml-analytics', label: 'ML Analytics', icon: BrainCircuit },
    { to: '/alerts', label: 'Alerts', icon: Bell },
    { to: '/reports', label: 'Reports', icon: FileText },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-surface border-r border-gray-200 h-screen fixed top-0 left-0 flex flex-col z-20">
      <div className="h-16 flex items-center px-6 border-b border-gray-200">
        <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center text-primary mr-3">
          <Droplet size={20} />
        </div>
        <span className="font-bold text-xl text-gray-900">Jal Suraksha</span>
      </div>
      
      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => 
                `flex items-center space-x-3 px-4 py-3 rounded-xl transition-colors font-medium text-sm ${
                  isActive 
                    ? 'bg-primary/10 text-primary' 
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`
              }
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
      
      {/* Optional: User simple profile or logout block at bottom of sidebar */}
      <div className="p-4 border-t border-gray-200">
        <div className="text-xs text-gray-400 text-center">Version 1.0.0</div>
      </div>
    </aside>
  );
}
