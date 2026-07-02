import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from '@tanstack/react-router';
import { ArrowLeft, Star, Clock, Calendar, Check, Award, Eye, Edit3, Tag, Heart } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface GameDetails {
  appid: number;
  name: string;
  playtimeForever: number;
  playtime2Weeks: number | null;
  lastPlayed: number | null;
  metadata: {
    summary: string | null;
    storyline: string | null;
    igdbRating: number | null;
    releaseDate: number | null;
    genres: string[];
    developers: string[];
    coverUrl: string | null;
    bannerUrl: string | null;
  } | null;
  userData: {
    rating: number | null;
    notes: string | null;
    completionStatus: 'backlog' | 'playing' | 'finished' | 'completed_100';
    firstPlayedDate: number | null;
    lastPlayedDate: number | null;
    completionDate: number | null;
    achievementsTotal: number;
    achievementsUnlocked: number;
    isFavorite: number;
    ratingPrompted: number;
  };
  collections: Array<{ id: number; name: string }>;
}

interface Collection {
  id: number;
  name: string;
}

export function GameDetail() {
  const { appid } = useParams({ from: '/game/$appid' });
  const appIdNum = Number(appid);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [game, setGame] = useState<GameDetails | null>(null);
  
  // Note edit state
  const [notes, setNotes] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [status, setStatus] = useState<'backlog' | 'playing' | 'finished' | 'completed_100'>('backlog');
  const [isFavorite, setIsFavorite] = useState(0);
  const [firstPlayedStr, setFirstPlayedStr] = useState('');
  const [lastPlayedStr, setLastPlayedStr] = useState('');
  
  // Tab states
  const [activeNoteTab, setActiveNoteTab] = useState<'edit' | 'preview'>('edit');
  
  // Collections state
  const [allCollections, setAllCollections] = useState<Collection[]>([]);
  const [showAddCollection, setShowAddCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');

  // Toast / notification state
  const [saveIndicator, setSaveIndicator] = useState(false);

  // Load game details
  const loadGameData = async () => {
    try {
      const data = await window.api.getGameDetails(appIdNum);
      if (!data) {
        navigate({ to: '/' });
        return;
      }
      setGame(data);
      setNotes(data.userData.notes || '');
      setRating(data.userData.rating);
      setStatus(data.userData.completionStatus || 'backlog');
      setIsFavorite(data.userData.isFavorite || 0);
      
      if (data.userData.firstPlayedDate) {
        setFirstPlayedStr(new Date(data.userData.firstPlayedDate * 1000).toISOString().split('T')[0]);
      } else {
        setFirstPlayedStr('');
      }

      if (data.userData.lastPlayedDate) {
        setLastPlayedStr(new Date(data.userData.lastPlayedDate * 1000).toISOString().split('T')[0]);
      } else {
        setLastPlayedStr('');
      }

      const colls = await window.api.getCollections();
      setAllCollections(colls);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGameData();
  }, [appid]);

  // Handle auto-saving fields
  const handleUpdateUserData = async (updates: Partial<typeof game.userData>) => {
    if (!game) return;
    try {
      await window.api.updateUserGameData(appIdNum, updates);
      
      // Update local state temporarily
      setGame({
        ...game,
        userData: {
          ...game.userData,
          ...updates
        } as any
      });

      setSaveIndicator(true);
      setTimeout(() => setSaveIndicator(false), 2000);
    } catch (err) {
      console.error(err);
    }
  };

  // Debounced/delayed notes save helper
  useEffect(() => {
    if (!game || loading) return;
    const timer = setTimeout(() => {
      if (notes !== game.userData.notes) {
        handleUpdateUserData({ notes });
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [notes]);

  const handleRatingChange = (newRating: number) => {
    setRating(newRating);
    handleUpdateUserData({ rating: newRating });
  };

  const handleStatusChange = (newStatus: any) => {
    setStatus(newStatus);
    handleUpdateUserData({ completionStatus: newStatus });
  };

  const handleFavoriteToggle = () => {
    const nextFav = isFavorite === 1 ? 0 : 1;
    setIsFavorite(nextFav);
    handleUpdateUserData({ isFavorite: nextFav });
  };

  const handleDateChange = (type: 'first' | 'last', dateStr: string) => {
    if (type === 'first') {
      setFirstPlayedStr(dateStr);
      const ts = dateStr ? Math.floor(new Date(dateStr).getTime() / 1000) : null;
      handleUpdateUserData({ firstPlayedDate: ts });
    } else {
      setLastPlayedStr(dateStr);
      const ts = dateStr ? Math.floor(new Date(dateStr).getTime() / 1000) : null;
      handleUpdateUserData({ lastPlayedDate: ts });
    }
  };

  // Add game to a collection
  const handleAddGameToCollection = async (collId: number) => {
    await window.api.addGameToCollection(appIdNum, collId);
    loadGameData();
  };

  // Remove game from a collection
  const handleRemoveGameFromCollection = async (collId: number) => {
    await window.api.removeGameFromCollection(appIdNum, collId);
    loadGameData();
  };

  // Create new collection
  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCollectionName.trim()) return;
    const res = await window.api.createCollection(newCollectionName.trim());
    if (res.success && res.collection) {
      await window.api.addGameToCollection(appIdNum, res.collection.id);
      setNewCollectionName('');
      setShowAddCollection(false);
      loadGameData();
    }
  };

  // Format playtime
  const formatHours = (mins: number) => {
    return (mins / 60).toFixed(1);
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-accent-500 border-t-transparent animate-spin" />
        <span className="text-slate-400 text-xs">Querying local database...</span>
      </div>
    );
  }

  if (!game) return null;

  // Determine if we should show the 100% Rating Prompt
  // Show if achievements are 100% complete AND user rating is null AND prompt wasn't dismissed/completed
  const has100Achievements = game.userData.achievementsTotal > 0 && 
    game.userData.achievementsUnlocked === game.userData.achievementsTotal;
  const showRatingPrompt = has100Achievements && game.userData.rating === null && game.userData.ratingPrompted === 0;

  const dismissRatingPrompt = () => {
    handleUpdateUserData({ ratingPrompted: 1 });
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden relative">
      
      {/* Background Banner Hero Image */}
      <div className="absolute top-0 left-0 right-0 h-[360px] overflow-hidden pointer-events-none z-0">
        {game.metadata?.bannerUrl ? (
          <img
            src={game.metadata.bannerUrl}
            alt=""
            className="w-full h-full object-cover opacity-20 filter blur-sm scale-105"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-b from-accent-950/20 to-transparent" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#07090e] via-[#07090e]/80 to-transparent" />
      </div>

      {/* Floating Header */}
      <header className="h-16 flex items-center justify-between px-8 z-10 shrink-0">
        <Link
          to="/"
          className="flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition"
        >
          <ArrowLeft size={16} />
          Back to Dashboard
        </Link>

        {saveIndicator && (
          <span className="text-[10px] text-accent-400 bg-accent-950/50 border border-accent-500/20 px-2.5 py-1 rounded-full font-semibold animate-pulse">
            Local changes auto-saved
          </span>
        )}
      </header>

      {/* Main Details Body */}
      <div className="flex-1 flex overflow-hidden z-10 px-8 pb-8 gap-8">
        
        {/* Left Side: Game Cover & Details */}
        <div className="flex-1 overflow-y-auto space-y-6 pr-2">
          <div className="flex flex-col md:flex-row gap-6 items-start">
            
            {/* 2:3 Cover Poster */}
            <div className="w-48 aspect-[2/3] rounded-xl overflow-hidden glass-panel shadow-glass shrink-0 bg-[#0f1420]">
              {game.metadata?.coverUrl ? (
                <img src={game.metadata.coverUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-600">
                  <Award size={48} />
                </div>
              )}
            </div>

            {/* Core Info */}
            <div className="flex-1 space-y-3 pt-2">
              <div className="flex items-center justify-between gap-4">
                <h1 className="text-3xl font-extrabold tracking-tight text-white leading-tight">
                  {game.name}
                </h1>
                
                {/* Favorite Heart Button */}
                <button
                  onClick={handleFavoriteToggle}
                  className={`p-2 rounded-full border transition ${
                    isFavorite === 1
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                      : 'border-white/5 bg-white/5 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Heart size={18} className={isFavorite === 1 ? 'fill-rose-400' : ''} />
                </button>
              </div>

              {/* Developer & Genres */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                {game.metadata?.developers && game.metadata.developers.length > 0 && (
                  <span className="text-accent-400">{game.metadata.developers.join(', ')}</span>
                )}
                {game.metadata?.developers && game.metadata.developers.length > 0 && game.metadata.genres.length > 0 && (
                  <span className="text-slate-600">•</span>
                )}
                {game.metadata?.genres && game.metadata.genres.map((g) => (
                  <span key={g} className="px-2 py-0.5 rounded bg-white/5 text-slate-300 border border-white/5">
                    {g}
                  </span>
                ))}
              </div>

              {/* Quick Metadata Stats */}
              <div className="flex flex-wrap gap-4 text-xs text-slate-400 pt-2 font-semibold">
                <span className="flex items-center gap-1.5">
                  <Clock size={14} className="text-slate-500" />
                  Playtime: <strong className="text-slate-200">{formatHours(game.playtimeForever)}h</strong>
                </span>

                {game.metadata?.releaseDate && (
                  <span className="flex items-center gap-1.5">
                    <Calendar size={14} className="text-slate-500" />
                    Released: <strong className="text-slate-200">
                      {new Date(game.metadata.releaseDate * 1000).toLocaleDateString(undefined, { year: 'numeric', month: 'long' })}
                    </strong>
                  </span>
                )}

                {game.metadata?.igdbRating && (
                  <span className="flex items-center gap-1.5">
                    <Award size={14} className="text-accent-500" />
                    Rating: <strong className="text-slate-200">{Math.round(game.metadata.igdbRating)}/100</strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 100% Achievements Rating Celebration Prompt */}
          {showRatingPrompt && (
            <div className="bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-indigo-500/10 border border-amber-400/20 rounded-2xl p-6 shadow-glow flex flex-col md:flex-row items-center justify-between gap-4 animate-in fade-in zoom-in duration-300">
              <div className="space-y-1 text-center md:text-left">
                <h4 className="font-extrabold text-white text-base flex items-center justify-center md:justify-start gap-2 bg-gradient-to-r from-amber-400 to-rose-400 bg-clip-text text-transparent">
                  <Award size={20} className="text-amber-400" />
                  PERFECT GAME UNLOCKED!
                </h4>
                <p className="text-xs text-slate-300">
                  Congratulations! You unlocked all {game.userData.achievementsTotal} achievements. How would you rate this completion?
                </p>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                    <button
                      key={num}
                      onClick={() => {
                        handleRatingChange(num);
                        dismissRatingPrompt();
                      }}
                      className="h-8 w-8 rounded-lg text-xs font-bold bg-white/5 border border-white/5 hover:border-amber-400 hover:text-amber-400 transition"
                    >
                      {num}
                    </button>
                  ))}
                </div>
                <button
                  onClick={dismissRatingPrompt}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-300 px-2 py-1"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Summary / Description */}
          {game.metadata?.summary && (
            <div className="space-y-2">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400">Synopsis</h3>
              <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line font-medium">
                {game.metadata.summary}
              </p>
            </div>
          )}

          {/* Storyline */}
          {game.metadata?.storyline && (
            <div className="space-y-2">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400">Storyline</h3>
              <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line font-medium">
                {game.metadata.storyline}
              </p>
            </div>
          )}

          {/* Achievement Summary Section */}
          {game.userData.achievementsTotal > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400">Steam Achievements</h3>
              <div className="glass-panel rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-accent-600/10 border border-accent-500/20 flex items-center justify-center">
                    <Award size={20} className={has100Achievements ? 'text-amber-400' : 'text-accent-400'} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-200">
                      {game.userData.achievementsUnlocked} of {game.userData.achievementsTotal} Unlocked
                    </p>
                    <p className="text-xs text-slate-400">
                      {has100Achievements ? 'Completed 100% achievements' : 'In progress'}
                    </p>
                  </div>
                </div>

                <div className="w-48 space-y-1">
                  <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        has100Achievements
                          ? 'bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500'
                          : 'bg-accent-500'
                      }`}
                      style={{ width: `${(game.userData.achievementsUnlocked / game.userData.achievementsTotal) * 100}%` }}
                    />
                  </div>
                  <div className="flex justify-end text-[10px] font-mono text-slate-400">
                    {Math.round((game.userData.achievementsUnlocked / game.userData.achievementsTotal) * 100)}%
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Collections Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400">Collections</h3>
              <button
                onClick={() => setShowAddCollection(!showAddCollection)}
                className="text-xs font-semibold text-accent-400 hover:text-accent-300"
              >
                {showAddCollection ? 'Close' : '+ Manage'}
              </button>
            </div>

            {/* Current Game Collections */}
            <div className="flex flex-wrap gap-2">
              {game.collections.length === 0 ? (
                <span className="text-xs text-slate-500 font-medium">Not added to any collections yet.</span>
              ) : (
                game.collections.map((c) => (
                  <span
                    key={c.id}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-accent-950/40 text-accent-300 border border-accent-500/20"
                  >
                    <Tag size={12} />
                    {c.name}
                    {showAddCollection && (
                      <button
                        onClick={() => handleRemoveGameFromCollection(c.id)}
                        className="text-rose-400 hover:text-rose-300 ml-1 font-bold"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))
              )}
            </div>

            {/* Collection Manager Panel */}
            {showAddCollection && (
              <div className="bg-slateCustom-950/50 border border-white/5 rounded-xl p-4 space-y-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-400 uppercase">Toggle Collections</p>
                  <div className="flex flex-wrap gap-2">
                    {allCollections.map((c) => {
                      const isMember = game.collections.some((gc) => gc.id === c.id);
                      return (
                        <button
                          key={c.id}
                          onClick={() => isMember ? handleRemoveGameFromCollection(c.id) : handleAddGameToCollection(c.id)}
                          className={`px-3 py-1 rounded-lg text-xs font-medium border transition ${
                            isMember
                              ? 'bg-accent-600/20 border-accent-500/30 text-accent-300'
                              : 'bg-white/5 border-transparent text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form onSubmit={handleCreateCollection} className="flex gap-2 border-t border-white/5 pt-3">
                  <input
                    type="text"
                    value={newCollectionName}
                    onChange={(e) => setNewCollectionName(e.target.value)}
                    placeholder="Create new collection..."
                    className="flex-1 px-3 py-1 text-xs rounded-lg glass-input text-slate-200"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1 bg-accent-600 text-white font-semibold text-xs rounded-lg hover:bg-accent-500"
                  >
                    Add
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Local Tracking Sidebar */}
        <aside className="w-80 h-full flex flex-col gap-6 shrink-0 overflow-y-auto pl-2">
          
          {/* Tracking Panel */}
          <div className="glass-panel rounded-2xl p-5 space-y-6">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-white/5 pb-2">
              Local Library Status
            </h3>

            {/* Play Status Selector */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-400">Play Status</label>
              <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                {[
                  { value: 'backlog', label: 'Backlog' },
                  { value: 'playing', label: 'Playing' },
                  { value: 'finished', label: 'Finished' },
                  { value: 'completed_100', label: '100% Completed' },
                ].map((s) => (
                  <button
                    key={s.value}
                    onClick={() => handleStatusChange(s.value)}
                    className={`py-2 rounded-lg border transition ${
                      status === s.value
                        ? s.value === 'completed_100'
                          ? 'bg-gradient-to-r from-amber-500/20 via-rose-500/20 to-indigo-500/20 border-amber-400/40 text-amber-300 shadow-glow'
                          : 'bg-accent-600/20 border-accent-500/40 text-accent-300'
                        : 'bg-white/5 border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Personal Rating Picker */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-400">Personal Rating</label>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                  <button
                    key={num}
                    onClick={() => handleRatingChange(num)}
                    className={`py-1.5 rounded-lg text-xs font-bold border transition ${
                      rating === num
                        ? 'bg-amber-500/20 border-amber-500/40 text-amber-400 shadow-glow'
                        : 'bg-white/5 border-transparent text-slate-400 hover:bg-white/10 hover:text-slate-200'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
              {rating !== null && (
                <div className="flex justify-end">
                  <button
                    onClick={() => {
                      setRating(null);
                      handleUpdateUserData({ rating: null });
                    }}
                    className="text-[10px] text-slate-500 hover:text-rose-400 font-semibold"
                  >
                    Clear Rating
                  </button>
                </div>
              )}
            </div>

            {/* Date Pickers */}
            <div className="space-y-3 pt-2 border-t border-white/5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 flex items-center justify-between">
                  <span>First Played</span>
                  {firstPlayedStr && <span className="text-[9px] text-slate-500 font-mono">ESTIMATED</span>}
                </label>
                <input
                  type="date"
                  value={firstPlayedStr}
                  onChange={(e) => handleDateChange('first', e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg glass-input text-slate-200 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">Last Played</label>
                <input
                  type="date"
                  value={lastPlayedStr}
                  onChange={(e) => handleDateChange('last', e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg glass-input text-slate-200 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Notes Panel */}
          <div className="glass-panel rounded-2xl p-5 flex-1 flex flex-col min-h-[300px]">
            <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-4 shrink-0">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Personal Notes
              </h3>
              
              <div className="flex bg-white/5 rounded-lg p-0.5 text-[10px] font-semibold">
                <button
                  onClick={() => setActiveNoteTab('edit')}
                  className={`px-2 py-1 rounded-md flex items-center gap-1 transition ${
                    activeNoteTab === 'edit' ? 'bg-accent-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Edit3 size={10} />
                  Write
                </button>
                <button
                  onClick={() => setActiveNoteTab('preview')}
                  className={`px-2 py-1 rounded-md flex items-center gap-1 transition ${
                    activeNoteTab === 'preview' ? 'bg-accent-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Eye size={10} />
                  Preview
                </button>
              </div>
            </div>

            {/* Note Panel Area */}
            <div className="flex-1 flex flex-col overflow-hidden">
              {activeNoteTab === 'edit' ? (
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Write thoughts, strategy, or review of the game... (Markdown supported)"
                  className="flex-1 w-full bg-transparent text-xs text-slate-200 placeholder-slate-500 border-none outline-none resize-none focus:ring-0 leading-relaxed font-medium"
                />
              ) : (
                <div className="flex-1 overflow-y-auto text-xs text-slate-300 leading-relaxed markdown-preview prose prose-invert font-medium">
                  {notes.trim() ? (
                    <ReactMarkdown>{notes}</ReactMarkdown>
                  ) : (
                    <span className="text-slate-500 italic">No notes written yet. Click 'Write' to start.</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </aside>

      </div>
    </div>
  );
}
