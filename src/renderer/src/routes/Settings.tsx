import React, { useState, useEffect } from 'react';
import { Save, RefreshCw, Key, ShieldAlert, CheckCircle2 } from 'lucide-react';

export function Settings() {
  const [keys, setKeys] = useState<Record<string, string>>({
    STEAM_API_KEY: '',
    STEAM_USER_ID: '',
    IGDB_CLIENT_ID: '',
    IGDB_CLIENT_SECRET: '',
    STEAMGRIDDB_API_KEY: '',
  });

  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string>('');
  const [syncProgress, setSyncProgress] = useState<{ current: number; total: number } | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Load configuration on mount
  useEffect(() => {
    async function loadSettings() {
      const data = await window.api.getSettings();
      setKeys(data);
    }
    loadSettings();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setKeys({
      ...keys,
      [e.target.name]: e.target.value,
    });
    setSaveSuccess(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await window.api.saveSettings(keys);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    setSyncStatus('Initiating Sync...');
    setSyncProgress(null);

    // Bind progress handler
    const removeListener = window.api.onSyncProgress((message, current, total) => {
      setSyncStatus(message);
      if (current !== undefined && total !== undefined) {
        setSyncProgress({ current, total });
      }
    });

    try {
      const res = await window.api.syncLibrary();
      if (res.success) {
        setSyncStatus(`Sync successful! Synced ${res.count} games.`);
      } else {
        setSyncStatus(`Sync failed: ${res.error}`);
      }
    } catch (err: any) {
      setSyncStatus(`Sync error: ${err.message}`);
    } finally {
      removeListener();
      setSyncing(false);
    }
  };

  return (
    <div className="flex-1 p-8 overflow-y-auto relative">
      <div className="max-w-3xl mx-auto space-y-8">
        
        {/* Header */}
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
            Settings & Integration
          </h2>
          <p className="text-slate-400 mt-2 text-sm">
            Configure your local API keys. All keys and data are kept 100% locally on your machine.
          </p>
        </div>

        {/* Form Panel */}
        <form onSubmit={handleSave} className="glass-panel rounded-2xl p-6 space-y-6">
          <div className="flex items-center gap-2 text-accent-400 font-semibold border-b border-white/5 pb-3">
            <Key size={18} />
            <span>API Keys & IDs</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Steam */}
            <div className="space-y-4 md:col-span-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Steam Service</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Steam API Key</label>
                  <input
                    type="password"
                    name="STEAM_API_KEY"
                    value={keys.STEAM_API_KEY}
                    onChange={handleChange}
                    placeholder="Enter Steam Web API Key"
                    className="w-full px-4 py-2 text-sm rounded-lg glass-input text-slate-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Steam User ID (17-digit)</label>
                  <input
                    type="text"
                    name="STEAM_USER_ID"
                    value={keys.STEAM_USER_ID}
                    onChange={handleChange}
                    placeholder="e.g. 76561198000000000"
                    className="w-full px-4 py-2 text-sm rounded-lg glass-input text-slate-200"
                  />
                </div>
              </div>
            </div>

            {/* IGDB */}
            <div className="space-y-4 md:col-span-2 border-t border-white/5 pt-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">IGDB Metadata (Via Twitch)</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">IGDB Client ID</label>
                  <input
                    type="text"
                    name="IGDB_CLIENT_ID"
                    value={keys.IGDB_CLIENT_ID}
                    onChange={handleChange}
                    placeholder="Enter Client ID"
                    className="w-full px-4 py-2 text-sm rounded-lg glass-input text-slate-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">IGDB Client Secret</label>
                  <input
                    type="password"
                    name="IGDB_CLIENT_SECRET"
                    value={keys.IGDB_CLIENT_SECRET}
                    onChange={handleChange}
                    placeholder="Enter Client Secret"
                    className="w-full px-4 py-2 text-sm rounded-lg glass-input text-slate-200"
                  />
                </div>
              </div>
            </div>

            {/* SteamGridDB */}
            <div className="space-y-4 md:col-span-2 border-t border-white/5 pt-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">SteamGridDB (Visual Assets)</h4>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">SteamGridDB API Key</label>
                <input
                  type="password"
                  name="STEAMGRIDDB_API_KEY"
                  value={keys.STEAMGRIDDB_API_KEY}
                  onChange={handleChange}
                  placeholder="Enter SteamGridDB API Key"
                  className="w-full px-4 py-2 text-sm rounded-lg glass-input text-slate-200"
                />
              </div>
            </div>

          </div>

          <div className="flex items-center justify-between border-t border-white/5 pt-4">
            <div className="flex items-center gap-2">
              {saveSuccess && (
                <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-medium">
                  <CheckCircle2 size={14} />
                  <span>Settings saved successfully!</span>
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-accent-600 hover:bg-accent-500 active:bg-accent-700 transition text-sm font-semibold text-white shadow-glow disabled:opacity-50"
            >
              <Save size={16} />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>

        {/* Sync Controls */}
        <div className="glass-panel rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-white/5 pb-3">
            <div className="flex items-center gap-2 text-accent-400 font-semibold">
              <RefreshCw size={18} />
              <span>Library Synchronization</span>
            </div>
            <button
              onClick={handleSync}
              disabled={syncing || !keys.STEAM_API_KEY || !keys.STEAM_USER_ID}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition text-sm font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <RefreshCw size={16} className={syncing ? 'animate-spin' : ''} />
              {syncing ? 'Syncing...' : 'Sync Library Now'}
            </button>
          </div>

          {/* Sync Progress Status */}
          {syncStatus && (
            <div className="bg-slateCustom-950/70 border border-white/5 rounded-xl p-4 space-y-3 font-mono text-xs text-slate-300">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Sync Status:</span>
                <span className="text-accent-400 font-semibold">{syncing ? 'IN PROGRESS' : 'IDLE'}</span>
              </div>
              <p className="line-clamp-2 text-slate-200">{syncStatus}</p>

              {syncProgress && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Progress: {syncProgress.current} / {syncProgress.total} games</span>
                    <span>{Math.round((syncProgress.current / syncProgress.total) * 100)}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-accent-600 to-accent-400 transition-all duration-300"
                      style={{ width: `${(syncProgress.current / syncProgress.total) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {(!keys.STEAM_API_KEY || !keys.STEAM_USER_ID) && (
            <div className="flex gap-2.5 items-start bg-amber-500/10 border border-amber-500/20 text-amber-300 p-4 rounded-xl text-xs">
              <ShieldAlert size={16} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Credentials Required</p>
                <p className="mt-0.5 text-amber-400/80 leading-relaxed">
                  Please save a valid Steam API Key and Steam User ID above before running library synchronization.
                </p>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
