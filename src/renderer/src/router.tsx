import React from 'react';
import { 
  createRootRoute, 
  createRoute, 
  createRouter, 
  Outlet, 
  Link 
} from '@tanstack/react-router';
import { Gamepad2, Settings as SettingsIcon, LayoutGrid, Sparkles } from 'lucide-react';
import { Dashboard } from './routes/Dashboard';
import { GameDetail } from './routes/GameDetail';
import { Settings } from './routes/Settings';

// Root layout containing Sidebar and main view area
const rootRoute = createRootRoute({
  component: () => {
    return (
      <div className="flex h-screen w-screen bg-[#07090e] text-slate-100 overflow-hidden relative">
        {/* Subtle background glow effect */}
        <div className="absolute inset-0 bg-seanime-radial pointer-events-none z-0" />

        {/* Dancing background blobs */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
          <div className="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] rounded-full bg-accent-500/12 blur-[120px] animate-blob-one" />
          <div className="absolute bottom-[-15%] right-[-10%] w-[700px] h-[700px] rounded-full bg-indigo-500/12 blur-[150px] animate-blob-two" />
        </div>

        {/* Premium Glassmorphic Sidebar */}
        <aside className="w-64 h-full glass-panel flex flex-col border-r border-white/5 z-10 shrink-0">
          {/* Logo Brand Header */}
          <div className="h-16 flex items-center px-6 gap-3 border-b border-white/5 shrink-0">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-accent-600 to-accent-400 flex items-center justify-center shadow-glow">
              <Gamepad2 size={18} className="text-white" />
            </div>
            <div>
              <h1 className="font-bold font-sans tracking-wide text-lg bg-gradient-to-r from-white via-slate-200 to-accent-400 bg-clip-text text-transparent">
                SEGAME
              </h1>
              <span className="text-[10px] text-accent-400 font-semibold tracking-wider uppercase">Local Tracker</span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
            <Link
              to="/"
              activeProps={{ className: 'bg-accent-600/20 text-accent-300 border-l-2 border-accent-400' }}
              inactiveProps={{ className: 'text-slate-400 hover:text-slate-200 hover:bg-white/5' }}
              className="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all"
            >
              <LayoutGrid size={18} />
              Dashboard
            </Link>

            <Link
              to="/settings"
              activeProps={{ className: 'bg-accent-600/20 text-accent-300 border-l-2 border-accent-400' }}
              inactiveProps={{ className: 'text-slate-400 hover:text-slate-200 hover:bg-white/5' }}
              className="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all"
            >
              <SettingsIcon size={18} />
              Settings
            </Link>
          </nav>

          {/* Footer Info */}
          <div className="p-4 border-t border-white/5 text-center shrink-0">
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
              <Sparkles size={12} className="text-accent-400" />
              <span>v1.0.0 (Local-First)</span>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 h-full overflow-hidden flex flex-col relative z-10">
          <Outlet />
        </main>
      </div>
    );
  },
});

// Configure child paths
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: Dashboard,
});

const gameRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/game/$appid',
  component: GameDetail,
});

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings',
  component: Settings,
});

// Build route tree
const routeTree = rootRoute.addChildren([indexRoute, gameRoute, settingsRoute]);

export const router = createRouter({ routeTree });

// Declare types for Tanstack Router
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
