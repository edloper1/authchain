import { useState } from 'react';
import { Link2 } from 'lucide-react';
import { Toaster } from 'sonner';
import LoginView from './components/LoginView';
import DemoMode from './components/DemoMode';
import AdminDashboard from './components/AdminDashboard';
import WalletRegistration from './components/WalletRegistration';

type ViewMode = 'login' | 'register' | 'admin' | 'demo';

const NAV_ITEMS: [ViewMode, string][] = [
  ['login', 'Login'],
  ['demo', 'Demo Mode'],
  ['register', 'Registro'],
  ['admin', 'Admin'],
];

export default function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('login');

  return (
    <div className="h-screen w-full bg-slate-900 flex flex-col overflow-hidden">
      <Toaster
        theme="dark"
        position="top-right"
        toastOptions={{
          classNames: {
            toast: 'bg-slate-900/95 backdrop-blur-lg border-l-4 border-slate-800 shadow-2xl rounded-xl p-4',
            success: 'border-l-green-500 text-white',
            error: 'border-l-red-500 text-white',
            warning: 'border-l-amber-500 text-white',
            info: 'border-l-blue-500 text-white',
            title: 'text-white font-medium',
            description: 'text-slate-300',
            actionButton: 'bg-blue-600 hover:bg-blue-700 text-white font-medium',
            closeButton: 'bg-slate-800 hover:bg-slate-700 border-slate-700',
          },
          style: {
            background: 'rgba(15, 23, 42, 0.95)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(71, 85, 105, 0.3)',
            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.5)',
          },
        }}
      />

      {/* Navbar */}
      <div className="bg-slate-800 border-b border-slate-700 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="size-8 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg flex items-center justify-center">
            <Link2 className="size-5 text-white" />
          </div>
          <h1 className="text-white font-bold">AuthBlock</h1>
        </div>
        <nav className="flex gap-2 overflow-x-auto">
          {NAV_ITEMS.map(([mode, label]) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap text-sm ${
                viewMode === mode
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* Contenido */}
      <div className="flex-1 overflow-auto min-h-0">
        {viewMode === 'login' && <LoginView />}
        {viewMode === 'register' && <WalletRegistration />}
        {viewMode === 'admin' && <AdminDashboard />}
        {viewMode === 'demo' && <DemoMode />}
      </div>
    </div>
  );
}
