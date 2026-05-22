import React, { useState, useEffect } from 'react';
import { generateBettingAnalysis, autoGenerateStats, fetchUpcomingMatches, suggestMarkets, AnalysisRequest, UpcomingMatch, AnalysisResponse, DataAngle, SuggestedMarket } from './services/ai';
import { Loader2, Send, Activity, Target, AlertCircle, RefreshCw, Wand2, Info, CheckSquare, Square, Copy, Search, Filter, Settings, Save, ShieldAlert, Star, History, Zap, MonitorPlay, Compass, Mic, ChevronDown, ChevronRight, BarChart2, List } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const MARKET_OPTIONS = [
  'Player SOT', 'Player Goals', 'Player Assists', 'Cards', 'Fouls', 
  'Passes', 'Tackles', 'Corners', 'Team Goals', 'BTTS', 'Result', 
  'Shots', 'Offsides'
];

const COMPETITIONS = ['PL', 'Championship', 'La Liga', 'Serie A', 'Ligue 1', 'Bundesliga', 'Primeira Liga', 'Eredivisie', 'Pro League', 'Süper Lig', 'MLS', 'WCQ', 'Saudi Pro', 'Liga MX', 'Brasileirão', 'Primera División', 'UCL', 'UEL', 'Other'];

const AngleScopeLogo = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <circle cx="24" cy="28" r="12" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.4" />
    <path d="M 24 16 A 12 12 0 0 1 36 28" stroke="#EC5E2A" strokeWidth="2" strokeLinecap="round" />
    <path d="M24 6 L10 42 M24 6 L38 42" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M24 23 L27 25.5 L25.5 29.5 L22.5 29.5 L21 25.5 Z" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.7" strokeLinejoin="round" />
    <path d="M24 23 L24 16 M27 25.5 L33 23 M25.5 29.5 L30 36 M22.5 29.5 L18 36 M21 25.5 L15 23" stroke="currentColor" strokeWidth="1" strokeOpacity="0.3" />
    <path d="M24 10 L24 14 M24 42 L24 46 M6 28 L10 28 M38 28 L42 28" stroke="currentColor" strokeWidth="1" strokeOpacity="0.5" strokeLinecap="round" />
  </svg>
);

interface SessionHistory {
  request: AnalysisRequest;
  result: AnalysisResponse | null;
  timestamp: string;
  suggestedMarketsInfo?: SuggestedMarket[];
}

export default function App() {
  const [request, setRequest] = useState<AnalysisRequest>({
    matchContext: '',
    markets: [],
    constraints: '',
    stats: '',
    riskLevel: 'Medium'
  });
  
  const [loading, setLoading] = useState(false);
  const [generatingStats, setGeneratingStats] = useState(false);
  const [suggestingMarkets, setSuggestingMarkets] = useState(false);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const [upcomingMatches, setUpcomingMatches] = useState<UpcomingMatch[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [matchSearch, setMatchSearch] = useState('');
  const [activeTab, setActiveTab] = useState<string>('PL');
  
  const [selectedAngles, setSelectedAngles] = useState<Set<string>>(new Set());
  const [statsTimestamp, setStatsTimestamp] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [creatorMode, setCreatorMode] = useState(false);
  const [guidedMode, setGuidedMode] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  
  const [statInsights, setStatInsights] = useState<string[]>([]);
  const [suggestedMarketsInfo, setSuggestedMarketsInfo] = useState<SuggestedMarket[]>([]);
  
  const [savedAcca, setSavedAcca] = useState<{id: string, matchContext: string, angle: DataAngle}[]>(() => {
    const saved = localStorage.getItem('savedAcca');
    return saved ? JSON.parse(saved) : [];
  });
  const [showAcca, setShowAcca] = useState(false);
  const [viewMode, setViewMode] = useState<'text' | 'graph'>('text');
  
  const [recentSessions, setRecentSessions] = useState<SessionHistory[]>(() => {
    const savedV2 = localStorage.getItem('recentSessionsV2');
    if (savedV2) return JSON.parse(savedV2);
    
    // Migrate old history
    const savedV1 = localStorage.getItem('recentSessions');
    if (savedV1) {
      try {
        const parsedV1 = JSON.parse(savedV1);
        return parsedV1.map((req: AnalysisRequest) => ({
          request: req,
          result: null,
          timestamp: new Date().toISOString(),
          suggestedMarketsInfo: []
        }));
      } catch (e) {
        return [];
      }
    }
    return [];
  });
  
  const [savedAngleSets, setSavedAngleSets] = useState<{ id: string, timestamp: string, fixture: string, angles: DataAngle[] }[]>(() => {
    const saved = localStorage.getItem('savedAngleSets');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('recentSessionsV2', JSON.stringify(recentSessions));
  }, [recentSessions]);

  useEffect(() => {
    localStorage.setItem('savedAngleSets', JSON.stringify(savedAngleSets));
  }, [savedAngleSets]);

  useEffect(() => {
    localStorage.setItem('savedAcca', JSON.stringify(savedAcca));
  }, [savedAcca]);

  useEffect(() => {
    async function loadMatches() {
      try {
        const cached = localStorage.getItem('upcomingMatchesCache');
        if (cached) {
          const { timestamp, data } = JSON.parse(cached);
          // Use cache if less than 1 hour old (3600000 ms)
          if (Date.now() - timestamp < 3600000) {
            setUpcomingMatches(data);
            return;
          }
        }
        const matches = await fetchUpcomingMatches();
        setUpcomingMatches(matches);
        localStorage.setItem('upcomingMatchesCache', JSON.stringify({ timestamp: Date.now(), data: matches }));
      } catch (err) {
        console.error("Failed to load upcoming matches", err);
      } finally {
        setLoadingMatches(false);
      }
    }
    loadMatches();
  }, []);

  const toggleMarket = (market: string) => {
    setRequest(prev => ({
      ...prev,
      markets: prev.markets.includes(market)
        ? prev.markets.filter(m => m !== market)
        : [...prev.markets, market]
    }));
  };

  const toggleAngle = (angle: DataAngle, matchContext: string) => {
    const id = `${matchContext}-${angle.id}`;
    
    // Toggle highlight
    setSelectedAngles(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

    // Toggle in Acca
    setSavedAcca(prev => {
      const exists = prev.find(a => a.id === id);
      if (exists) return prev.filter(a => a.id !== id);
      return [...prev, { id, matchContext, angle }];
    });
  };

  const handleAnalyze = async () => {
    if (!request.matchContext && !request.stats) {
      setError("Please provide at least some match context or stats.");
      return;
    }
    
    setLoading(true);
    setError(null);
    try {
      let finalRequest = { ...request };
      
      // Auto-fetch stats in guided mode if empty
      if (guidedMode && !finalRequest.stats && finalRequest.matchContext) {
        try {
          const response = await autoGenerateStats(finalRequest.matchContext, finalRequest.markets);
          const combinedStats = response.rawStats + (response.playerStats && response.playerStats.length > 0 ? '\n\nKey Player Stats:\n' + response.playerStats.map(s => `• ${s}`).join('\n') : '');
          finalRequest.stats = combinedStats;
          setStatInsights(response.insights);
          setStatsTimestamp(new Date().toLocaleTimeString());
          setRequest(prev => ({ ...prev, stats: combinedStats }));
        } catch (err) {
          console.warn("Auto-fetch failed in guided mode, proceeding without stats", err);
        }
      }

      const analysis = await generateBettingAnalysis(finalRequest);
      setResult(analysis);
      
      // Play bell sound
      try {
        const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
        audio.volume = 0.2;
        audio.play().catch(e => console.log('Audio play failed:', e));
      } catch (e) {
        console.log('Audio creation failed:', e);
      }
      
      // Save to recent sessions
      setRecentSessions(prev => {
        const newSession: SessionHistory = {
          request: finalRequest,
          result: analysis,
          timestamp: new Date().toISOString(),
          suggestedMarketsInfo: suggestedMarketsInfo
        };
        const newSessions = [newSession, ...prev.filter(s => s.request.matchContext !== finalRequest.matchContext)].slice(0, 20);
        return newSessions;
      });
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred while generating the analysis.");
    } finally {
      setLoading(false);
    }
  };

  const handleAutoGenerateStats = async () => {
    if (!request.matchContext) {
      setError("Please provide a Match Context first to auto-generate stats.");
      return;
    }
    setGeneratingStats(true);
    setError(null);
    try {
      const response = await autoGenerateStats(request.matchContext, request.markets);
      const combinedStats = response.rawStats + (response.playerStats && response.playerStats.length > 0 ? '\n\nKey Player Stats:\n' + response.playerStats.map(s => `• ${s}`).join('\n') : '');
      setRequest(prev => ({ ...prev, stats: combinedStats }));
      setStatInsights(response.insights);
      setStatsTimestamp(new Date().toLocaleTimeString());
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred while fetching stats.");
    } finally {
      setGeneratingStats(false);
    }
  };

  const handleSearchMatch = async () => {
    if (!matchSearch) return;
    setLoadingMatches(true);
    try {
      const matches = await fetchUpcomingMatches(matchSearch);
      setUpcomingMatches(matches);
      // Set active tab to the first competition that has matches
      if (matches.length > 0) {
        const m = matches[0];
        let compKey = COMPETITIONS.find(c => c.toLowerCase() === m.competition.toLowerCase());
        if (!compKey) {
          const compLower = m.competition.toLowerCase();
          if (compLower.includes('brazil') || compLower.includes('brasileir')) {
            compKey = 'Brasileirão';
          } else if (compLower.includes('italy') && compLower.includes('serie a')) {
            compKey = 'Serie A';
          } else {
            compKey = COMPETITIONS.find(c => compLower.includes(c.toLowerCase()) || c.toLowerCase().includes(compLower));
          }
        }
        setActiveTab(compKey || 'Other');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingMatches(false);
    }
  };

  const handleSuggestMarkets = async () => {
    if (!request.matchContext) {
      setError("Please provide a Match Context first to suggest markets.");
      return;
    }
    setSuggestingMarkets(true);
    try {
      const suggested = await suggestMarkets(request.matchContext);
      setSuggestedMarketsInfo(suggested);
      const marketNames = suggested.map(s => s.market);
      setRequest(prev => ({ ...prev, markets: Array.from(new Set([...prev.markets, ...marketNames])) }));
    } catch (err) {
      console.error(err);
    } finally {
      setSuggestingMarkets(false);
    }
  };

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleCopy = async (format: 'text' | 'notes' | 'script') => {
    if (!result) return;
    const allAngles = [...result.conservativeAngle, ...result.highVarianceAngle];
    // Default to all angles if none are explicitly selected
    const selected = selectedAngles.size > 0 
      ? allAngles.filter(l => selectedAngles.has(l.id))
      : allAngles;
      
    if (selected.length === 0) return;

    let text = '';

    if (format === 'script') {
      text += `[INTRO]\n"Welcome back to the channel. Today we're looking at ${request.matchContext}. Here's the statistical breakdown you need to know."\n\n`;
      text += `[HEADLINE]\n"${result.headline}"\n\n`;
      
      if (result.caveats) {
        text += `[CAVEAT]\n"Before we dive in, keep in mind: ${result.caveats}"\n\n`;
      }
      
      text += `[THE ANGLES]\n`;
      selected.forEach((angle, idx) => {
        text += `"Angle number ${idx + 1} focuses on the ${angle.market} market. We're looking at ${angle.selection}. Why? Because ${angle.reasoning}"\n\n`;
      });
      
      if (result.historicalAnomalies && result.historicalAnomalies.length > 0) {
        text += `[HISTORICAL CONTEXT]\n"And for some historical context: ${result.historicalAnomalies[0]}"\n\n`;
      }
      
      text += `[OUTRO]\n"That's the data-driven view for this fixture. Let me know your thoughts in the comments!"`;
    } else {
      text = `Analysis Draft - ${request.matchContext}\n\n`;
      if (format === 'notes') {
        text += `Headline: ${result.headline}\n`;
        if (result.caveats) text += `Note: ${result.caveats}\n\n`;
      }
      
      selected.forEach(angle => {
        text += `- ${angle.market}: ${angle.selection}\n`;
        if (format === 'notes') text += `  Reasoning: ${angle.reasoning}\n`;
      });
      
      if (format === 'notes' && result.historicalAnomalies && result.historicalAnomalies.length > 0) {
        text += `\nHistorical Context:\n`;
        result.historicalAnomalies.forEach(anomaly => {
          text += `- ${anomaly}\n`;
        });
      }
    }

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        // Fallback for iframes or non-secure contexts
        const textArea = document.createElement("textarea");
        textArea.value = text;
        textArea.style.position = "absolute";
        textArea.style.left = "-999999px";
        document.body.prepend(textArea);
        textArea.select();
        try {
          document.execCommand('copy');
        } catch (error) {
          console.error('Fallback copy failed', error);
        } finally {
          textArea.remove();
        }
      }
      setToastMessage(`Copied as ${format === 'script' ? 'Script' : 'Notes'}`);
    } catch (err) {
      console.error('Failed to copy text: ', err);
      setToastMessage('Failed to copy to clipboard');
    }
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleTabClick = async (comp: string) => {
    if (activeTab === comp) {
      setActiveTab('');
      return;
    }
    setActiveTab(comp);
    if ((!matchesByComp[comp] || matchesByComp[comp].length === 0) && comp !== 'Other') {
      setLoadingMatches(true);
      try {
        const matches = await fetchUpcomingMatches(comp);
        setUpcomingMatches(prev => {
          const newMatches = [...prev];
          matches.forEach(m => {
            if (!newMatches.some(existing => existing.matchContext === m.matchContext)) {
              newMatches.push(m);
            }
          });
          return newMatches;
        });
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingMatches(false);
      }
    }
  };

  const matchesByComp = React.useMemo(() => {
    const grouped: Record<string, UpcomingMatch[]> = {};
    COMPETITIONS.forEach(c => grouped[c] = []);
    
    const now = new Date().getTime();
    
    // Filter out past matches and sort chronologically
    const validMatches = upcomingMatches
      .filter(m => {
        if (!m.datetime) return true; // Keep if no datetime provided by AI
        const matchTime = new Date(m.datetime).getTime();
        return matchTime > now;
      })
      .sort((a, b) => {
        if (!a.datetime) return 1;
        if (!b.datetime) return -1;
        return new Date(a.datetime).getTime() - new Date(b.datetime).getTime();
      });

    validMatches.forEach(m => {
      // Normalize competition name to match our keys if possible
      let compKey = COMPETITIONS.find(c => c.toLowerCase() === m.competition.toLowerCase());
      
      if (!compKey) {
        const compLower = m.competition.toLowerCase();
        if (compLower.includes('brazil') || compLower.includes('brasileir')) {
          compKey = 'Brasileirão';
        } else if (compLower.includes('italy') && compLower.includes('serie a')) {
          compKey = 'Serie A';
        } else {
          compKey = COMPETITIONS.find(c => compLower.includes(c.toLowerCase()) || c.toLowerCase().includes(compLower));
        }
      }
      
      if (compKey) {
        grouped[compKey].push(m);
      } else {
        grouped['Other'].push(m);
      }
    });
    return grouped;
  }, [upcomingMatches]);

  const displayedMatches = React.useMemo(() => {
    if (matchSearch.trim()) {
      const query = matchSearch.toLowerCase();
      return upcomingMatches.filter(m => 
        m.matchContext.toLowerCase().includes(query) || 
        m.competition.toLowerCase().includes(query)
      );
    }
    return activeTab ? (matchesByComp[activeTab] || []) : [];
  }, [upcomingMatches, matchSearch, activeTab, matchesByComp]);

  useEffect(() => {
    if (!loadingMatches && upcomingMatches.length > 0) {
      const firstComp = COMPETITIONS.find(c => matchesByComp[c]?.length > 0);
      if (firstComp && activeTab && (!matchesByComp[activeTab] || matchesByComp[activeTab].length === 0)) {
        setActiveTab(firstComp);
      }
    }
  }, [loadingMatches, upcomingMatches, matchesByComp, activeTab]);

  return (
    <div className="min-h-screen bg-deep-anchor text-panel-white font-sans selection:bg-signal-orange/30 relative">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-deep-anchor border-l-4 border-signal-orange text-panel-white px-4 py-3 rounded shadow-lg flex items-center gap-3 animate-in slide-in-from-bottom-5">
          <CheckSquare className="w-4 h-4 text-signal-orange" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <header className="border-b border-white/10 bg-deep-anchor/90 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-3 flex items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-deep-anchor border border-white/10 flex items-center justify-center shadow-inner shrink-0 mt-1 sm:mt-0">
              <AngleScopeLogo className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-semibold text-base sm:text-lg tracking-tight leading-tight text-panel-white">AngleScope: Football Stats Lab</h1>
              <p className="text-[10px] text-ink-secondary font-medium leading-tight mt-1 hidden sm:block">AI assistant to turn publicly available football statistics into analytical angles for informational purposes</p>
              <p className="text-[9px] text-ink-secondary/70 mt-0.5 leading-tight hidden sm:block">This app does not place bets, set odds, or simulate wagering; it provides football statistics and analytical angles only.</p>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              onClick={() => setShowAcca(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors text-ink-secondary hover:text-panel-white hover:bg-white/5 relative"
              title="Saved Angles"
            >
              <CheckSquare className="w-4 h-4" />
              <span className="hidden sm:inline">Saved Angles</span>
              {savedAcca.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-signal-orange text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                  {savedAcca.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setShowHistory(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors text-ink-secondary hover:text-panel-white hover:bg-white/5"
              title="Recent History"
            >
              <History className="w-4 h-4" />
              <span className="hidden sm:inline">History</span>
            </button>
            <button
              onClick={() => setGuidedMode(!guidedMode)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${guidedMode ? 'bg-signal-orange/20 text-signal-orange' : 'text-ink-secondary hover:text-panel-white hover:bg-white/5'}`}
              title="Guided Mode (Simplified Interface)"
            >
              <Compass className="w-4 h-4" />
              <span className="hidden sm:inline">Guided Mode</span>
            </button>
            <button
              onClick={() => setCreatorMode(!creatorMode)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${creatorMode ? 'bg-signal-orange/20 text-signal-orange' : 'text-ink-secondary hover:text-panel-white hover:bg-white/5'}`}
              title="Creator Mode (Enlarges text for screen recording)"
            >
              <MonitorPlay className="w-4 h-4" />
              <span className="hidden sm:inline">Creator Mode</span>
            </button>
            <button 
              onClick={() => setShowSettings(!showSettings)}
              className="p-2 text-ink-secondary hover:text-panel-white transition-colors rounded-lg hover:bg-white/5"
              title="User Preferences"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
        {showSettings && (
          <div className="mb-4 sm:mb-8 p-4 sm:p-6 bg-panel-white border border-slate-200 rounded-2xl shadow-sm text-ink-primary">
            <h3 className="text-lg font-medium mb-4 flex items-center gap-2">
              <Settings className="w-5 h-5 text-signal-orange" />
              User Preferences & Templates
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-ink-secondary mb-2">Quick Templates</label>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setRequest(prev => ({ ...prev, riskLevel: 'Safe', markets: ['Player SOT', 'Corners', 'Cards'], constraints: 'Max 3 angles, avoid away team goals' }))}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-ink-primary text-xs py-2.5 rounded-xl transition-colors border border-slate-200"
                  >
                    Conservative Analysis
                  </button>
                  <button 
                    onClick={() => setRequest(prev => ({ ...prev, riskLevel: 'High', markets: ['Player Goals', 'Cards', 'Result'], constraints: 'High variance, experimental angle' }))}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-ink-primary text-xs py-2.5 rounded-xl transition-colors border border-slate-200"
                  >
                    High-Variance Angle
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-ink-secondary mb-2">Responsible Betting</label>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2 text-ink-secondary text-xs">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-data-warning" />
                  <p>This app is an informational planning tool. Statistical projections do not guarantee outcomes. Always double-check lines in your betting app and only bet what you can afford to lose.</p>
                </div>
              </div>
              {savedAngleSets.length > 0 && (
                <div className="md:col-span-2 mt-4">
                  <label className="block text-sm font-medium text-ink-secondary mb-2 flex items-center gap-2">
                    <Star className="w-4 h-4 text-signal-orange fill-signal-orange" />
                    Saved Angle Sets
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {savedAngleSets.map(set => (
                      <div key={set.id} className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                        <div className="flex justify-between items-start mb-2">
                          <span className="text-xs font-bold text-ink-primary truncate pr-2">{set.fixture}</span>
                          <span className="text-[10px] text-ink-secondary shrink-0">{new Date(set.timestamp).toLocaleDateString()}</span>
                        </div>
                        <div className="text-[10px] text-ink-secondary mb-2">
                          {set.angles.length} angles selected
                        </div>
                        <button 
                          onClick={() => {
                            // Load logic if needed, or just view
                          }}
                          className="text-[10px] text-signal-orange border border-signal-orange/30 hover:bg-signal-orange/10 px-2 py-1 rounded transition-colors w-full"
                        >
                          View Details
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8">
          
          {/* Input Panel */}
          <div className="lg:col-span-5 space-y-4 sm:space-y-6">
            
            <div className="bg-panel-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm text-ink-primary">
              <h2 className="text-lg font-medium mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Target className="w-5 h-5 text-ink-secondary" />
                  Fixture & Markets
                </div>
                <div className="group relative">
                  <Info className="w-4 h-4 text-ink-secondary cursor-help" />
                  <div className="absolute right-0 w-48 p-2 bg-deep-anchor text-panel-white text-xs rounded-lg shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 top-full mt-2">
                    Select a fixture, pick your markets, and set constraints. The AI will fetch live stats and generate analytical angles.
                  </div>
                </div>
              </h2>
              
              <div className="space-y-6">
                {/* Upcoming Fixtures & Search */}
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <label className="text-sm font-medium text-ink-secondary flex items-center gap-2">
                      Upcoming Top Fixtures
                      {loadingMatches && <Loader2 className="w-3 h-3 animate-spin text-signal-orange" />}
                    </label>
                    {recentSessions.length > 0 && (
                      <div className="relative group flex items-center gap-2 self-start sm:self-auto">
                        <button className="text-[10px] bg-slate-100 hover:bg-slate-200 text-ink-secondary px-2 py-1 rounded flex items-center gap-1 transition-colors border border-slate-200">
                          <History className="w-3 h-3" /> Recent
                        </button>
                        <button onClick={() => setShowAcca(true)} className="text-[10px] bg-slate-100 hover:bg-slate-200 text-ink-secondary px-2 py-1 rounded flex items-center gap-1 transition-colors border border-slate-200">
                          <CheckSquare className="w-3 h-3" /> Saved ({savedAcca.length})
                        </button>
                        <div className="absolute left-0 sm:right-0 sm:left-auto top-full mt-1 w-64 bg-panel-white border border-slate-200 rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none group-hover:pointer-events-auto z-30 overflow-hidden">
                          <div className="p-2 text-[10px] font-bold text-ink-secondary border-b border-slate-100 bg-slate-50">Recent Sessions</div>
                          <div className="max-h-48 overflow-y-auto">
                            {recentSessions.map((session, idx) => (
                              <button
                                key={idx}
                                onClick={async () => {
                                  setRequest(session.request);
                                  setResult(session.result);
                                  if (session.suggestedMarketsInfo && session.suggestedMarketsInfo.length > 0) {
                                    setSuggestedMarketsInfo(session.suggestedMarketsInfo);
                                  } else {
                                    setSuggestedMarketsInfo([]);
                                    setSuggestingMarkets(true);
                                    try {
                                      const suggested = await suggestMarkets(session.request.matchContext);
                                      setSuggestedMarketsInfo(suggested);
                                      // Update the session in history so we don't fetch again
                                      setRecentSessions(prev => prev.map(s => 
                                        s.timestamp === session.timestamp ? { ...s, suggestedMarketsInfo: suggested } : s
                                      ));
                                    } catch (err) {
                                      console.error(err);
                                    } finally {
                                      setSuggestingMarkets(false);
                                    }
                                  }
                                }}
                                className="w-full flex flex-col text-left px-3 py-2 hover:bg-slate-50 border-b border-slate-100 last:border-0"
                              >
                                <span className="text-xs text-ink-primary font-medium truncate w-full">{session.request.matchContext || 'Unnamed Session'}</span>
                                <span className="text-[10px] text-ink-secondary">{new Date(session.timestamp).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex gap-2 mb-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-secondary" />
                      <input 
                        type="text"
                        placeholder="Search any team or fixture..."
                        className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-signal-orange/50 text-ink-primary placeholder:text-slate-400"
                        value={matchSearch}
                        onChange={e => setMatchSearch(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleSearchMatch()}
                      />
                    </div>
                    <button 
                      onClick={handleSearchMatch}
                      className="bg-slate-100 hover:bg-slate-200 text-ink-primary px-3 rounded-xl transition-colors border border-slate-200"
                    >
                      <Search className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {COMPETITIONS.map((comp) => {
                      const matches = matchesByComp[comp] || [];
                      const isActive = activeTab === comp;
                      
                      return (
                        <button
                          key={comp}
                          onClick={() => handleTabClick(comp)}
                          className={`flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                            isActive 
                              ? 'border-signal-orange bg-focus-tint text-signal-orange' 
                              : 'border-slate-200 bg-white text-ink-primary hover:bg-slate-50'
                          }`}
                        >
                          <span className="truncate">{comp}</span>
                          <span className={`text-[9px] px-1 py-0.5 rounded-full shrink-0 ${
                            isActive ? 'bg-signal-orange/20 text-signal-orange' : 'bg-slate-100 text-ink-secondary'
                          }`}>
                            {matches.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col gap-2">
                    {loadingMatches && displayedMatches.length === 0 ? (
                      <div className="text-xs text-ink-secondary py-2 px-2 flex items-center gap-2">
                        <Loader2 className="w-3 h-3 animate-spin" /> Loading fixtures...
                      </div>
                    ) : (
                      displayedMatches.map((match, idx) => {
                        const isSelected = request.matchContext === match.matchContext;
                        return (
                          <button
                            key={idx}
                            onClick={() => setRequest({
                              matchContext: match.matchContext,
                              markets: match.markets,
                              constraints: match.constraints,
                              stats: '',
                              riskLevel: request.riskLevel
                            })}
                            className={`relative px-3 py-2 rounded-lg text-sm font-medium transition-colors border text-left flex flex-col gap-1 ${
                              isSelected
                                ? 'bg-focus-tint border-signal-orange text-signal-orange'
                                : 'bg-white border-slate-200 text-ink-primary hover:bg-slate-50'
                            }`}
                          >
                            {isSelected && <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-signal-orange rounded-l-lg" />}
                            <div className="flex items-center justify-between w-full">
                              <span>{match.label}</span>
                            </div>
                            {match.datetime && (
                              <span className={`text-[10px] ${isSelected ? 'text-signal-orange/80' : 'text-ink-secondary'}`}>
                                {new Date(match.datetime).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
                    {!loadingMatches && displayedMatches.length === 0 && (
                      <span className="text-xs text-ink-secondary py-1.5">
                        {matchSearch.trim() 
                          ? `No local matches found for "${matchSearch}". Click the search icon to fetch from AI.` 
                          : activeTab 
                            ? `No matches found for ${activeTab}.` 
                            : `Select a league to view matches.`}
                      </span>
                    )}
                  </div>
                </div>

                {/* Match Context */}
                <div>
                  <label className="block text-sm font-medium text-ink-secondary mb-1.5">
                    Match Context
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Arsenal vs Liverpool, Premier League, Sunday"
                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-signal-orange/50 focus:border-signal-orange transition-colors placeholder:text-slate-400 text-ink-primary"
                    value={request.matchContext}
                    onChange={e => setRequest(prev => ({ ...prev, matchContext: e.target.value }))}
                  />
                </div>

                {/* Markets */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium text-ink-secondary">
                      Markets of Interest
                    </label>
                    <button
                      onClick={handleSuggestMarkets}
                      disabled={suggestingMarkets || !request.matchContext}
                      className={`text-[10px] px-2 py-1 rounded flex items-center gap-1 transition-colors disabled:opacity-50 border ${
                        suggestingMarkets 
                          ? 'border-deep-anchor text-deep-anchor' 
                          : 'border-ink-secondary text-ink-secondary hover:bg-slate-100'
                      }`}
                    >
                      {suggestingMarkets ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
                      Suggest Markets
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {MARKET_OPTIONS.map(market => (
                      <button
                        key={market}
                        onClick={() => toggleMarket(market)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                          request.markets.includes(market)
                            ? 'bg-focus-tint border-signal-orange text-signal-orange'
                            : 'bg-[#F1F5F9] border-transparent text-ink-primary hover:bg-slate-200'
                        }`}
                      >
                        {market}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Constraints */}
                {!guidedMode && (
                  <div>
                    <label className="block text-sm font-medium text-ink-secondary mb-1.5">
                      Constraints & Preferences
                    </label>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {['Avoid long shots', 'OK with 1 long shot', 'Limit angles to 4'].map(chip => (
                        <button
                          key={chip}
                          onClick={() => setRequest(prev => ({ 
                            ...prev, 
                            constraints: prev.constraints ? `${prev.constraints}, ${chip}` : chip 
                          }))}
                          className="text-[10px] bg-slate-100 hover:bg-slate-200 text-ink-secondary hover:text-ink-primary px-2 py-1 rounded-md transition-colors border border-slate-200"
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. Avoid away team goals, focus on wide players"
                      className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-signal-orange/50 focus:border-signal-orange transition-colors placeholder:text-slate-400 text-ink-primary"
                      value={request.constraints}
                      onChange={e => setRequest(prev => ({ ...prev, constraints: e.target.value }))}
                    />
                  </div>
                )}

                {/* Stats Snapshot */}
                {!guidedMode && (
                  <div>
                    <label className="block text-sm font-medium text-ink-secondary mb-1.5 flex justify-between items-end">
                      <span>Stats Snapshot</span>
                      <div className="flex items-center gap-2">
                        <div className="group relative">
                          <Info className="w-3.5 h-3.5 text-ink-secondary cursor-help" />
                          <div className="absolute right-0 w-64 p-2 bg-deep-anchor text-panel-white text-[10px] rounded-lg shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 top-full mt-2">
                            We use Google Search Grounding to pull recent public stats; numbers may differ slightly from your betting app.
                          </div>
                        </div>
                        <button
                          onClick={handleAutoGenerateStats}
                          disabled={generatingStats || !request.matchContext}
                          className={`text-[11px] px-2.5 py-1 rounded flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed border ${
                            generatingStats
                              ? 'border-deep-anchor text-deep-anchor'
                              : 'border-ink-secondary text-ink-secondary hover:bg-slate-100'
                          }`}
                          title="Requires Match Context"
                        >
                          {generatingStats ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
                          Fetch Live Stats
                        </button>
                      </div>
                    </label>
                    
                    {statInsights.length > 0 && (
                      <div className="mb-3 flex flex-wrap gap-2">
                        {statInsights.map((insight, idx) => (
                          <div key={idx} className="bg-emerald-50 border border-data-success/20 text-data-success text-[10px] px-2 py-1 rounded-md font-medium flex items-center gap-1">
                            <Zap className="w-3 h-3" />
                            {insight}
                          </div>
                        ))}
                      </div>
                    )}

                    <textarea
                      rows={6}
                      placeholder="Paste the latest stats here or use Auto-Fetch."
                      className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-400 transition-colors placeholder:text-slate-400 font-mono resize-none text-ink-primary"
                      value={request.stats}
                      onChange={e => setRequest(prev => ({ ...prev, stats: e.target.value }))}
                    />
                    {statsTimestamp && (
                      <div className="mt-2 flex items-center justify-between text-[10px] text-ink-secondary">
                        <span>Source: Google Search Grounding</span>
                        <span>Last updated: {statsTimestamp}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Risk Slider */}
                {!guidedMode && (
                  <div>
                    <label className="block text-sm font-medium text-ink-secondary mb-3">
                      Risk Control
                    </label>
                    <div className="relative px-2">
                      <input
                        type="range"
                        min="0"
                        max="2"
                        step="1"
                        value={request.riskLevel === 'Safe' ? 0 : request.riskLevel === 'Medium' ? 1 : 2}
                        onChange={e => {
                          const val = parseInt(e.target.value);
                          setRequest(prev => ({ ...prev, riskLevel: val === 0 ? 'Safe' : val === 1 ? 'Medium' : 'High' }));
                        }}
                        className="w-full h-1.5 bg-[#E2E8F0] rounded-lg appearance-none cursor-pointer focus:outline-none"
                        style={{
                          background: `linear-gradient(to right, #EC5E2A 0%, #EC5E2A ${(request.riskLevel === 'Safe' ? 0 : request.riskLevel === 'Medium' ? 50 : 100)}%, #E2E8F0 ${(request.riskLevel === 'Safe' ? 0 : request.riskLevel === 'Medium' ? 50 : 100)}%, #E2E8F0 100%)`
                        }}
                      />
                      <style>{`
                        input[type=range]::-webkit-slider-thumb {
                          appearance: none;
                          width: 20px;
                          height: 20px;
                          border-radius: 50%;
                          background: #FFFFFF;
                          border: 2px solid #EC5E2A;
                          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                          cursor: pointer;
                        }
                        input[type=range]::-moz-range-thumb {
                          width: 20px;
                          height: 20px;
                          border-radius: 50%;
                          background: #FFFFFF;
                          border: 2px solid #EC5E2A;
                          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                          cursor: pointer;
                        }
                      `}</style>
                    </div>
                    <div className="flex justify-between mt-2 text-xs font-medium px-1">
                      <span className={request.riskLevel === 'Safe' ? 'text-data-success' : 'text-slate-400'}>Conservative</span>
                      <span className={request.riskLevel === 'Medium' ? 'text-data-warning' : 'text-slate-400'}>Balanced</span>
                      <span className={request.riskLevel === 'High' ? 'text-data-risk' : 'text-slate-400'}>High Variance</span>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="p-3 rounded-lg bg-red-50 border border-data-risk/20 flex items-start gap-2 text-data-risk text-sm">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <p>{error}</p>
                  </div>
                )}

                <button
                  onClick={handleAnalyze}
                  disabled={loading}
                  className="w-full bg-signal-orange hover:bg-orange-press text-white font-bold py-3 px-4 rounded-md flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_2px_4px_rgba(236,94,42,0.2)]"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Analyzing Data...
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      Generate Analysis
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Output Panel */}
          <div className="lg:col-span-7">
            <div className="bg-panel-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm min-h-[500px] sm:min-h-[600px] flex flex-col text-ink-primary">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 sm:mb-6 border-b border-slate-200 pb-4 gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <h2 className="text-lg font-medium flex items-center gap-2">
                    <AngleScopeLogo className="w-5 h-5 text-signal-orange" />
                    Analysis & Angle Workspace
                  </h2>
                  {result && (
                    <div className="flex bg-slate-100 p-1 rounded-lg sm:ml-4 self-start sm:self-auto">
                      <button 
                        onClick={() => setViewMode('text')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 ${viewMode === 'text' ? 'bg-white text-ink-primary shadow-sm' : 'text-ink-secondary hover:text-ink-primary'}`}
                      >
                        <List className="w-3.5 h-3.5" /> Text View
                      </button>
                      <button 
                        onClick={() => setViewMode('graph')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 ${viewMode === 'graph' ? 'bg-white text-ink-primary shadow-sm' : 'text-ink-secondary hover:text-ink-primary'}`}
                      >
                        <BarChart2 className="w-3.5 h-3.5" /> Graph View
                      </button>
                    </div>
                  )}
                  {selectedAngles.size > 0 && result && (
                    <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
                      <div className="text-xs font-medium text-ink-secondary">
                        <span className="text-ink-primary font-bold">{selectedAngles.size}</span> Angles
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider">
                        Risk:
                        <span className={`px-1.5 py-0.5 rounded ${
                          [...result.conservativeAngle, ...result.highVarianceAngle].filter(l => selectedAngles.has(l.id)).some(l => l.risk === 'High') ? 'bg-red-50 text-data-risk' :
                          [...result.conservativeAngle, ...result.highVarianceAngle].filter(l => selectedAngles.has(l.id)).some(l => l.risk === 'Medium') ? 'bg-amber-50 text-data-warning' :
                          'bg-emerald-50 text-data-success'
                        }`}>
                          {[...result.conservativeAngle, ...result.highVarianceAngle].filter(l => selectedAngles.has(l.id)).some(l => l.risk === 'High') ? 'High Variance' :
                           [...result.conservativeAngle, ...result.highVarianceAngle].filter(l => selectedAngles.has(l.id)).some(l => l.risk === 'Medium') ? 'Balanced' :
                           'Conservative'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
                {result && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button 
                      onClick={() => {
                        if (selectedAngles.size === 0) return;
                        const allAngles = [...result.conservativeAngle, ...result.highVarianceAngle];
                        const anglesToSave = allAngles.filter(l => selectedAngles.has(l.id));
                        setSavedAngleSets(prev => [{
                          id: Date.now().toString(),
                          timestamp: new Date().toLocaleDateString(),
                          fixture: request.matchContext || 'Unknown Fixture',
                          angles: anglesToSave
                        }, ...prev]);
                        setToastMessage("Angle set saved to favorites");
                        setTimeout(() => setToastMessage(null), 3000);
                      }}
                      disabled={selectedAngles.size === 0}
                      className="text-[11px] border border-slate-200 text-ink-secondary hover:text-signal-orange hover:border-signal-orange px-2.5 py-1.5 rounded flex items-center gap-1.5 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Select angles to save"
                    >
                      <Star className="w-3 h-3" /> Save Angle Set
                    </button>
                    <button 
                      onClick={() => handleCopy('notes')}
                      className="text-[11px] border border-signal-orange text-signal-orange hover:bg-focus-tint px-2.5 py-1.5 rounded flex items-center gap-1.5 transition-colors font-medium"
                    >
                      <Copy className="w-3 h-3" /> Copy for Notes
                    </button>
                    <button 
                      onClick={() => handleCopy('script')}
                      className="text-[11px] border border-indigo-500 text-indigo-500 hover:bg-indigo-50 px-2.5 py-1.5 rounded flex items-center gap-1.5 transition-colors font-medium"
                    >
                      <Mic className="w-3 h-3" /> Copy as Script
                    </button>
                  </div>
                )}
              </div>
              
              <div className={`flex-1 ${creatorMode ? 'creator-mode-active' : ''}`}>
                {loading ? (
                  <div className="h-full flex flex-col items-center justify-center text-ink-secondary space-y-4 py-20">
                    <RefreshCw className="w-8 h-8 animate-spin text-signal-orange/50" />
                    <p className="text-sm">
                      {guidedMode && !request.stats 
                        ? "Fetching live stats and crunching the numbers..." 
                        : "Crunching the numbers and mapping to markets..."}
                    </p>
                  </div>
                ) : result ? (
                  <div className="space-y-6">
                    {/* Headline */}
                    <div>
                      <h3 className="text-xl font-semibold text-ink-primary mb-2">{result.headline}</h3>
                      {result.caveats && (
                        <div className="p-3 rounded-lg bg-amber-50 border border-data-warning/20 flex items-start gap-2 text-data-warning text-sm mb-4">
                          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                          <p>{result.caveats}</p>
                        </div>
                      )}
                      
                      {/* Micro-guide */}
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-ink-secondary mb-6">
                        <div className="font-semibold text-ink-primary mb-1 flex items-center gap-1.5">
                          <Info className="w-3.5 h-3.5" />
                          How to read these angles
                        </div>
                        <p className="mb-1"><span className="font-medium text-ink-primary">Conservative:</span> High data correlation, safer statistical floor. Good for accumulators.</p>
                        <p className="mb-1"><span className="font-medium text-ink-primary">High Variance:</span> Higher potential return, backed by specific anomalies or trends.</p>
                        <p><span className="font-medium text-ink-primary">Risk Level:</span> Indicates statistical variance, not financial risk. Always verify with your own research.</p>
                      </div>
                    </div>

                    {viewMode === 'graph' ? (
                      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 h-[400px] sm:h-[500px] flex flex-col shadow-sm">
                        <h3 className="text-sm font-bold text-ink-primary mb-4 flex items-center gap-2">
                          <Target className="w-4 h-4 text-emerald-500" />
                          Angle Confidence Score
                        </h3>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart 
                            data={[...result.conservativeAngle, ...result.highVarianceAngle].sort((a, b) => (b.probability || 0) - (a.probability || 0))} 
                            layout="vertical" 
                            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                          >
                            <defs>
                              <linearGradient id="colorConservative" x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#10B981" stopOpacity={0.8}/>
                                <stop offset="100%" stopColor="#059669" stopOpacity={1}/>
                              </linearGradient>
                              <linearGradient id="colorBalanced" x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.8}/>
                                <stop offset="100%" stopColor="#2563EB" stopOpacity={1}/>
                              </linearGradient>
                              <linearGradient id="colorHighVariance" x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#8B5CF6" stopOpacity={0.8}/>
                                <stop offset="100%" stopColor="#7C3AED" stopOpacity={1}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#E2E8F0" />
                            <XAxis type="number" domain={[0, 100]} tick={{fontSize: 12, fill: '#64748B'}} />
                            <YAxis dataKey="selection" type="category" width={140} tick={{fontSize: 11, fill: '#0F172A', fontWeight: 600}} />
                            <Tooltip 
                              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontSize: '12px', fontWeight: 'bold' }}
                              formatter={(value: number) => [`${value}/100`, 'Confidence Score']}
                              cursor={{fill: '#F8FAFC'}}
                            />
                            <Bar dataKey="probability" radius={[0, 6, 6, 0]} barSize={28}>
                              {[...result.conservativeAngle, ...result.highVarianceAngle]
                                .sort((a, b) => (b.probability || 0) - (a.probability || 0))
                                .map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.risk === 'Safe' ? 'url(#colorConservative)' : entry.risk === 'Medium' ? 'url(#colorBalanced)' : 'url(#colorHighVariance)'} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                        <div className="flex items-center justify-center gap-6 mt-4 text-xs font-medium text-ink-secondary">
                          <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm bg-emerald-500"></div> Conservative</div>
                          <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm bg-blue-500"></div> Balanced</div>
                          <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm bg-violet-500"></div> High Variance</div>
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* Conservative Angle */}
                        <div className="bg-white rounded-xl border-2 border-signal-orange shadow-[0_4px_12px_rgba(236,94,42,0.1)] overflow-hidden relative">
                          <div className="absolute top-0 left-0 right-0 h-1 bg-data-success"></div>
                      <div className="p-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <Star className="w-4 h-4 text-signal-orange fill-signal-orange" />
                            <h4 className="text-sm font-bold text-ink-primary">Core Statistical Angle</h4>
                            <span className="text-[10px] bg-focus-tint text-signal-orange px-2 py-0.5 rounded-full font-bold">
                              High Correlation
                            </span>
                          </div>
                          <span className="text-[10px] bg-emerald-50 text-data-success px-2 py-0.5 rounded-full border border-data-success/20 font-medium">
                            Data Match: Strong
                          </span>
                        </div>
                        <div className="space-y-2">
                          {result.conservativeAngle.map(angle => (
                            <div 
                              key={angle.id}
                              onClick={() => toggleAngle(angle, request.matchContext)}
                              className={`p-3 rounded-xl border transition-all cursor-pointer flex gap-3 ${
                                selectedAngles.has(`${request.matchContext}-${angle.id}`) 
                                  ? 'bg-focus-tint border-signal-orange' 
                                  : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <div className="mt-0.5">
                                {selectedAngles.has(`${request.matchContext}-${angle.id}`) 
                                  ? <CheckSquare className="w-4 h-4 text-signal-orange" />
                                  : <Square className="w-4 h-4 text-ink-secondary" />
                                }
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="font-medium text-sm text-ink-primary">{angle.market}: {angle.selection}</span>
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded uppercase tracking-wider font-medium ${
                                    angle.risk === 'Safe' ? 'bg-emerald-50 text-data-success' :
                                    angle.risk === 'Medium' ? 'bg-amber-50 text-data-warning' :
                                    'bg-red-50 text-data-risk'
                                  }`}>
                                    {angle.risk === 'Safe' ? 'Conservative' : angle.risk === 'Medium' ? 'Balanced' : 'High Variance'}
                                  </span>
                                </div>
                                <p className="text-xs text-ink-secondary">{angle.reasoning}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* High-Variance Experimental Angle */}
                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden relative">
                      <div className="absolute top-0 left-0 right-0 h-1 bg-data-risk/70"></div>
                      <div className="p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-sm font-bold text-ink-primary">High-Variance Experimental Angle</h4>
                          <span className="text-[10px] bg-red-50 text-data-risk px-2 py-0.5 rounded-full border border-data-risk/20 font-medium">
                            High Variance
                          </span>
                        </div>
                        <div className="space-y-2">
                          {result.highVarianceAngle.map(angle => (
                            <div 
                              key={angle.id}
                              onClick={() => toggleAngle(angle, request.matchContext)}
                              className={`p-3 rounded-xl border transition-all cursor-pointer flex gap-3 ${
                                selectedAngles.has(`${request.matchContext}-${angle.id}`) 
                                  ? 'bg-focus-tint border-signal-orange' 
                                  : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <div className="mt-0.5">
                                {selectedAngles.has(`${request.matchContext}-${angle.id}`) 
                                  ? <CheckSquare className="w-4 h-4 text-signal-orange" />
                                  : <Square className="w-4 h-4 text-ink-secondary" />
                                }
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="font-medium text-sm text-ink-primary">{angle.market}: {angle.selection}</span>
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded uppercase tracking-wider font-medium ${
                                    angle.risk === 'Safe' ? 'bg-emerald-50 text-data-success' :
                                    angle.risk === 'Medium' ? 'bg-amber-50 text-data-warning' :
                                    'bg-red-50 text-data-risk'
                                  }`}>
                                    {angle.risk === 'Safe' ? 'Conservative' : angle.risk === 'Medium' ? 'Balanced' : 'High Variance'}
                                  </span>
                                </div>
                                <p className="text-xs text-ink-secondary">{angle.reasoning}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Historical Anomalies */}
                    {result.historicalAnomalies && result.historicalAnomalies.length > 0 && (
                      <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden">
                        <div className="p-4">
                          <div className="flex items-center gap-2 mb-3">
                            <History className="w-4 h-4 text-indigo-500" />
                            <h4 className="text-sm font-bold text-ink-primary">Historical Patterns & Anomalies</h4>
                          </div>
                          <p className="text-[10px] text-ink-secondary mb-3 italic">
                            For context and pattern recognition only. These are interesting statistical patterns, not predictive guarantees.
                          </p>
                          <ul className="space-y-2">
                            {result.historicalAnomalies.map((anomaly, idx) => (
                              <li key={idx} className="text-xs text-ink-secondary flex items-start gap-2">
                                <span className="text-indigo-500 mt-0.5">•</span>
                                <span>{anomaly}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {/* AI Suggestions (Moved from Input Panel) */}
                    {(suggestingMarkets || suggestedMarketsInfo.length > 0) && (
                      <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden mt-6">
                        <div className="p-4">
                          <div className="flex items-center gap-2 mb-3">
                            {suggestingMarkets ? (
                              <Loader2 className="w-4 h-4 text-signal-orange animate-spin" />
                            ) : (
                              <Wand2 className="w-4 h-4 text-signal-orange" />
                            )}
                            <h4 className="text-sm font-bold text-ink-primary">
                              {suggestingMarkets ? 'Generating AI Suggestions...' : 'AI Suggestions'}
                            </h4>
                          </div>
                          {!suggestingMarkets && (
                            <div className="space-y-3">
                              {suggestedMarketsInfo.map((info, idx) => (
                                <div key={idx} className="text-xs text-ink-primary bg-white border border-slate-200 p-3 rounded-lg flex items-start gap-2">
                                  <Wand2 className="w-3.5 h-3.5 text-signal-orange shrink-0 mt-0.5" />
                                  <div className="flex-1">
                                    <div className="mb-1"><span className="font-semibold">{info.market}:</span> {info.reason}</div>
                                    {info.keyPlayers && info.keyPlayers.length > 0 && (
                                      <div className="flex flex-wrap gap-1 mt-1.5">
                                        {info.keyPlayers.map((player, pIdx) => (
                                          <span key={pIdx} className="text-[10px] bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded text-ink-secondary font-medium">
                                            {player}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    </>
                    )}
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-ink-secondary space-y-6 py-20 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50 px-6 text-center">
                    <div className="w-full max-w-sm space-y-4">
                      <div className="h-4 bg-slate-200 rounded w-3/4 mx-auto animate-pulse"></div>
                      <div className="h-24 bg-slate-200 rounded-xl w-full animate-pulse"></div>
                      <div className="h-24 bg-slate-200 rounded-xl w-full animate-pulse"></div>
                    </div>
                    <div>
                      <h3 className="font-medium text-ink-primary mb-1">Ready to analyze</h3>
                      <p className="text-sm">Enter match details to generate statistical insights. We'll provide a core analytical angle and a high-variance experimental alternative for your planning.</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      </main>

      {/* History Modal */}
      {showHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh] sm:max-h-[80vh]">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-semibold text-ink-primary flex items-center gap-2">
                <History className="w-4 h-4 text-signal-orange" />
                Recent Analysis History
              </h3>
              <button onClick={() => setShowHistory(false)} className="text-ink-secondary hover:text-ink-primary p-1">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              {recentSessions.length === 0 ? (
                <div className="text-center py-8 text-ink-secondary text-sm">
                  No recent analysis history found.
                </div>
              ) : (
                <div className="space-y-3">
                  {recentSessions.map((session, idx) => (
                    <div 
                      key={idx} 
                      className="p-3 border border-slate-200 rounded-xl hover:border-signal-orange hover:bg-focus-tint cursor-pointer transition-colors group"
                      onClick={async () => {
                        setRequest(session.request);
                        setResult(session.result);
                        setShowHistory(false);
                        if (session.suggestedMarketsInfo && session.suggestedMarketsInfo.length > 0) {
                          setSuggestedMarketsInfo(session.suggestedMarketsInfo);
                        } else {
                          setSuggestedMarketsInfo([]);
                          setSuggestingMarkets(true);
                          try {
                            const suggested = await suggestMarkets(session.request.matchContext);
                            setSuggestedMarketsInfo(suggested);
                            // Update the session in history so we don't fetch again
                            setRecentSessions(prev => prev.map(s => 
                              s.timestamp === session.timestamp ? { ...s, suggestedMarketsInfo: suggested } : s
                            ));
                          } catch (err) {
                            console.error(err);
                          } finally {
                            setSuggestingMarkets(false);
                          }
                        }
                      }}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="font-medium text-ink-primary text-sm group-hover:text-signal-orange transition-colors">
                          {session.request.matchContext || 'Unknown Match'}
                        </div>
                        {session.timestamp && (
                          <div className="text-[10px] text-ink-secondary bg-slate-100 px-1.5 py-0.5 rounded">
                            {new Date(session.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1 mb-2">
                        {session.request.markets.slice(0, 3).map(m => (
                          <span key={m} className="text-[10px] bg-slate-100 text-ink-secondary px-1.5 py-0.5 rounded">
                            {m}
                          </span>
                        ))}
                        {session.request.markets.length > 3 && (
                          <span className="text-[10px] bg-slate-100 text-ink-secondary px-1.5 py-0.5 rounded">
                            +{session.request.markets.length - 3}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-ink-secondary flex items-center justify-between">
                        <span>Risk: {session.request.riskLevel}</span>
                        <span className="text-signal-orange opacity-0 group-hover:opacity-100 transition-opacity">Load &rarr;</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Saved Angles Modal */}
      {showAcca && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] sm:max-h-[80vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
              <h3 className="font-bold text-ink-primary flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-signal-orange" />
                Saved Angles
              </h3>
              <button onClick={() => setShowAcca(false)} className="text-ink-secondary hover:text-ink-primary transition-colors">✕</button>
            </div>
            <div className="p-4 overflow-y-auto flex-1 flex flex-col gap-3">
              {savedAcca.length === 0 ? (
                <div className="text-sm text-ink-secondary text-center py-12 flex flex-col items-center gap-3">
                  <Square className="w-8 h-8 opacity-20" />
                  <p>No angles saved yet.</p>
                  <p className="text-xs">Click on any angle during analysis to add it here.</p>
                </div>
              ) : (
                savedAcca.map(item => (
                  <div key={item.id} className="p-3 bg-white rounded-xl border border-slate-200 shadow-sm relative pr-10">
                    <div className="text-[10px] font-bold text-signal-orange mb-1 uppercase tracking-wider">{item.matchContext}</div>
                    <div className="font-bold text-sm text-ink-primary">{item.angle.market}: {item.angle.selection}</div>
                    <div className="text-xs text-ink-secondary mt-1">{item.angle.reasoning}</div>
                    <button 
                      onClick={() => toggleAngle(item.angle, item.matchContext)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 hover:text-red-500 transition-colors"
                    >
                      ✕
                    </button>
                  </div>
                ))
              )}
            </div>
            {savedAcca.length > 0 && (
              <div className="p-4 border-t border-slate-200 bg-slate-50 flex gap-2">
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(savedAcca.map(a => `${a.matchContext}\n${a.angle.market}: ${a.angle.selection}\n${a.angle.reasoning}`).join('\n\n'));
                    setToastMessage("Angles copied to clipboard");
                    setTimeout(() => setToastMessage(null), 3000);
                  }}
                  className="flex-1 bg-white border border-slate-200 hover:border-signal-orange text-ink-primary font-medium py-2.5 rounded-xl transition-colors text-sm flex items-center justify-center gap-2"
                >
                  <Copy className="w-4 h-4" /> Copy Angles
                </button>
                <button 
                  onClick={() => {
                    setSavedAcca([]);
                    setSelectedAngles(new Set());
                  }}
                  className="px-4 bg-red-50 text-red-600 hover:bg-red-100 font-medium py-2.5 rounded-xl transition-colors text-sm"
                >
                  Clear
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
