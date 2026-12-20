import React, { useState, useEffect } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Search, Star, Award, FolderOpen, Flame, Compass, Trash2, ExternalLink } from 'lucide-react';

import { Game, Collection, ExternalSearchResult } from '../../shared/types';


export function Dashboard() {
  const navigate = useNavigate();
  
  // States
  const [games, setGames] = useState<Game[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter States
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>('');
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [selectedCollection, setSelectedCollection] = useState<number | undefined>(undefined);

  // Add Game Modal States
  const [showAddModal, setShowAddModal] = useState(false);
  const [externalSearchQuery, setExternalSearchQuery] = useState('');
  const [externalResults, setExternalResults] = useState<ExternalSearchResult[]>([]);
  const [searchingExternal, setSearchingExternal] = useState(false);
  const [externalError, setExternalError] = useState('');

  // Grid Zoom state (steps: 150, 180, 210, 240, 270, 300)
  const [cardSize, setCardSize] = useState(180);

  // Right-click context menu state
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; game: Game } | null>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [contextMenu]);

  const handleRemoveGame = async (game: Game) => {
    setContextMenu(null);
    if (!window.confirm(`Remove "${game.name}" from your library?`)) return;
    try {
      await window.api.deleteGame(game.appid);
      loadData();
    } catch (err: any) {
      alert(`Failed to remove game: ${err.message}`);
    }
  };

  // Load library & collections
  const loadData = async () => {
    setLoading(true);
    try {
      const gameList = await window.api.getGames({
        search: search || undefined,
        status: status || undefined,
        favoriteOnly: favoriteOnly ? true : undefined,
        collectionId: selectedCollection,
      });
      setGames(gameList);

      const collList = await window.api.getCollections();
      setCollections(collList);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 150);

    return () => clearTimeout(timer);
  }, [search, status, favoriteOnly, selectedCollection]);

  // Handle internet search on IGDB
  const handleExternalSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!externalSearchQuery.trim()) return;

    setSearchingExternal(true);
    setExternalError('');
    try {
      const results = await window.api.searchExternalGames(externalSearchQuery.trim());
      setExternalResults(results);
      if (results.length === 0) {
        setExternalError('No matching games found on the internet.');
      }
    } catch (err: any) {
      setExternalError(err.message || 'Failed to search external database. Check your IGDB credentials in settings.');
    } finally {
      setSearchingExternal(false);
    }
  };

  // Add custom game to SQLite
  const handleAddCustomGame = async (gameObj: any) => {
    try {
      const res = await window.api.addCustomGame(gameObj);
      if (res.success) {
        setShowAddModal(false);
        setExternalSearchQuery('');
        setExternalResults([]);
        loadData(); // Reload grid
      } else {
        alert(`Failed to add game: ${res.error}`);
      }
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  // Format playtime to hours
  const formatPlaytime = (mins: number) => {
    const hrs = Math.round(mins / 60);
    if (hrs === 0) return `${mins}m`;
    return `${hrs}h`;
  };

  const getStatusBadge = (g: Game) => {
    switch (g.completionStatus) {
      case 'playing':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase bg-sky-500/20 text-sky-400 border border-sky-500/20">
            Playing
          </span>
        );
      case 'finished':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/20">
            Finished
          </span>
        );
      case 'completed_100':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 text-white font-extrabold shadow-md border border-amber-400/30">
            ★ 100%
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-extrabold tracking-wide uppercase bg-slate-950/80 text-slate-300 border border-white/10 backdrop-blur-sm shadow-md">
            Backlog
          </span>
        );
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Top Navigation / Filtering Bar */}
      <header className="h-16 border-b border-white/5 flex items-center justify-between px-8 bg-[#090b10]/60 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-4 w-96 relative">
          <Search size={16} className="absolute left-3 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search games..."
            className="w-full pl-10 pr-4 py-1.5 text-xs rounded-full glass-input text-slate-200"
          />
        </div>

        {/* Collections filter */}
        <div className="flex items-center gap-4">
          {/* Zoom Slider */}
          <div className="flex items-center gap-2 border-r border-white/10 pr-4 mr-1 flex-shrink-0 h-6">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Zoom</span>
            <input
              type="range"
              min="150"
              max="300"
              step="30"
              value={cardSize}
              onChange={(e) => setCardSize(Number(e.target.value))}
              className="w-20 accent-accent-500 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
            />
            <span className="text-[10px] text-slate-400 font-mono w-8 text-right">{cardSize}px</span>
          </div>

          <div className="flex items-center gap-3">
            <FolderOpen size={14} className="text-slate-400" />
            <select
              value={selectedCollection || ''}
              onChange={(e) => setSelectedCollection(e.target.value ? Number(e.target.value) : undefined)}
              className="bg-slateCustom-950/80 border border-white/5 rounded-lg px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-accent-500"
            >
              <option value="">All Collections</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-1.5 rounded-lg bg-accent-600 hover:bg-accent-500 transition text-xs font-semibold text-white shadow-glow"
          >
            + Add Game
          </button>
        </div>
      </header>

      {/* Sub-Filters and Tabs */}
      <div className="px-8 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-white/5 bg-[#07090d]/30 shrink-0">
        <div className="flex gap-2">
          {[
            { value: '', label: 'All Library' },
            { value: 'playing', label: 'Playing' },
            { value: 'backlog', label: 'Backlog' },
            { value: 'finished', label: 'Finished' },
            { value: 'completed_100', label: '100% Completed' },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => setStatus(tab.value)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all border ${
                status === tab.value
                  ? 'bg-accent-600/20 text-accent-300 border-accent-500/40 shadow-sm'
                  : 'bg-transparent text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Favorites Switch */}
        <button
          onClick={() => setFavoriteOnly(!favoriteOnly)}
          className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold border transition ${
            favoriteOnly
              ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
              : 'border-white/5 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Star size={14} className={favoriteOnly ? 'fill-amber-400 text-amber-400' : ''} />
          Favorites Only
        </button>
      </div>

      {/* Grid Container */}
      <div className="flex-1 overflow-y-auto px-8 py-6">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-3">
            <div className="h-8 w-8 rounded-full border-2 border-accent-500 border-t-transparent animate-spin" />
            <span className="text-slate-400 text-xs font-medium">Scanning library...</span>
          </div>
        ) : games.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-3">
            <Compass size={40} className="stroke-[1.5] text-slate-600" />
            <p className="text-sm">No games found. Try syncing in settings or adjusting filters.</p>
          </div>
        ) : (
          <div
            key={cardSize}
            className="grid justify-center sm:justify-start gap-6"
            style={{ gridTemplateColumns: `repeat(auto-fill, ${cardSize}px)` }}
          >
            {games.map((game) => (
              <div
                key={game.appid}
                onClick={() => navigate({ to: `/game/${game.appid}` })}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setContextMenu({ x: e.clientX, y: e.clientY, game });
                }}
                className="group cursor-pointer space-y-2 relative"
              >
                {/* 2:3 Game Artwork Cover Card */}
                <div className="aspect-[2/3] w-full rounded-xl overflow-hidden glass-card shadow-glass relative flex flex-col bg-[#0f1420]">
                  {game.coverUrl ? (
                    <img
                      src={game.coverUrl}
                      alt={game.name}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-4 text-center">
                      <Gamepad2 size={32} className="text-slate-600 mb-2 group-hover:scale-110 transition-transform" />
                      <span className="text-xs font-bold text-slate-400 break-words w-full line-clamp-3">
                        {game.name}
                      </span>
                    </div>
                  )}

                  {/* Badges Overlay */}
                  <div className="absolute top-2 left-2 flex flex-col gap-1.5 z-10">
                    {getStatusBadge(game)}
                  </div>

                  {/* Personal Rating Overlay */}
                  {game.rating !== null && (
                    <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#0c0f16]/80 text-amber-400 border border-amber-500/20 backdrop-blur-sm shadow flex items-center gap-0.5">
                      <Star size={8} className="fill-amber-400 text-amber-400" />
                      {game.rating}
                    </div>
                  )}

                  {/* Playtime / Stats Footer Overlay */}
                  <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black via-black/75 to-transparent text-[10px] text-slate-400 flex items-center justify-between">
                    <span className="flex items-center gap-1 font-medium">
                      <Flame size={10} className="text-orange-500" />
                      {formatPlaytime(game.playtimeForever)}
                    </span>
                    {game.achievementsTotal > 0 && (
                      <span className="flex items-center gap-0.5 bg-black/40 px-1 py-0.5 rounded text-[9px] text-slate-300 font-mono">
                        <Award size={10} className="text-accent-400" />
                        {game.achievementsUnlocked}/{game.achievementsTotal}
                      </span>
                    )}
                  </div>

                  {/* Custom rainbow outline for 100% completed games */}
                  {game.completionStatus === 'completed_100' && (
                    <div className="absolute inset-0 rounded-xl border border-amber-400/25 pointer-events-none group-hover:shadow-glow transition-all" />
                  )}
                </div>

                {/* Game Title */}
                <h3 className="text-xs font-semibold text-slate-300 truncate w-full group-hover:text-white transition-colors">
                  {game.name}
                </h3>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right-click context menu */}
      {contextMenu && (
        <div
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 min-w-[180px] rounded-xl bg-[#0f1420] border border-white/10 shadow-glass p-1.5 backdrop-blur-md"
        >
          <button
            onClick={() => {
              const id = contextMenu.game.appid;
              setContextMenu(null);
              navigate({ to: `/game/${id}` });
            }}
            className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-slate-200 hover:bg-white/10 flex items-center gap-2 transition"
          >
            <ExternalLink size={13} className="text-slate-400" />
            Manage Game
          </button>
          <button
            onClick={() => handleRemoveGame(contextMenu.game)}
            className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-rose-400 hover:bg-rose-500/15 flex items-center gap-2 transition"
          >
            <Trash2 size={13} />
            Remove from Library
          </button>
        </div>
      )}

      {/* Add Game Modal Overlay */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-[#0b0e14] border border-white/10 rounded-2xl w-full max-w-2xl h-[550px] flex flex-col overflow-hidden shadow-glass animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-white">Search & Add Custom Game</h3>
                <p className="text-[11px] text-slate-400">Search the internet via IGDB to add games from other launchers or platforms.</p>
              </div>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setExternalSearchQuery('');
                  setExternalResults([]);
                  setExternalError('');
                }}
                className="text-slate-400 hover:text-white font-bold text-lg px-2"
              >
                ×
              </button>
            </div>

            {/* Search Input bar */}
            <form onSubmit={handleExternalSearch} className="p-6 border-b border-white/5 flex gap-3">
              <input
                type="text"
                value={externalSearchQuery}
                onChange={(e) => setExternalSearchQuery(e.target.value)}
                placeholder="Type game title (e.g. Elden Ring, Bloodborne)..."
                className="flex-1 px-4 py-2 text-xs rounded-lg glass-input text-slate-200"
                autoFocus
              />
              <button
                type="submit"
                disabled={searchingExternal}
                className="px-5 py-2 bg-accent-600 hover:bg-accent-500 disabled:opacity-50 transition text-xs font-semibold text-white rounded-lg shadow-glow shrink-0"
              >
                {searchingExternal ? 'Searching...' : 'Search'}
              </button>
            </form>

            {/* Results list */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {searchingExternal && (
                <div className="h-full flex flex-col items-center justify-center gap-2">
                  <div className="h-6 w-6 rounded-full border-2 border-accent-500 border-t-transparent animate-spin" />
                  <span className="text-slate-500 text-xs">Querying IGDB database...</span>
                </div>
              )}

              {externalError && (
                <div className="text-center text-xs text-rose-400 p-4 border border-rose-500/10 bg-rose-500/5 rounded-xl">
                  {externalError}
                </div>
              )}

              {!searchingExternal && externalResults.length > 0 && (
                <div className="space-y-3">
                  {externalResults.map((eg) => (
                    <div
                      key={eg.igdbId}
                      className="glass-card rounded-xl p-3 flex gap-4 items-center border border-white/5"
                    >
                      {/* Cover Thumbnail */}
                      <div className="h-16 w-12 rounded overflow-hidden bg-slate-900 shrink-0">
                        {eg.coverUrl ? (
                          <img src={eg.coverUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-[10px] text-slate-600 font-bold">
                            No Art
                          </div>
                        )}
                      </div>

                      {/* Title & Info */}
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-xs text-white truncate">{eg.name}</h4>
                        <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                          {eg.releaseDate
                            ? new Date(eg.releaseDate * 1000).getFullYear()
                            : 'Unknown release year'}
                          {eg.developers.length > 0 && ` • Dev: ${eg.developers.join(', ')}`}
                        </p>
                        <p className="text-[10px] text-slate-500 line-clamp-1 mt-1">
                          {eg.summary || 'No description available.'}
                        </p>
                      </div>

                      {/* Add Button */}
                      <button
                        onClick={() => handleAddCustomGame(eg)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[10px] rounded-lg shadow-sm shrink-0 transition"
                      >
                        + Add Library
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {!searchingExternal && externalResults.length === 0 && !externalError && (
                <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs">
                  Type a game title above and click Search.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
