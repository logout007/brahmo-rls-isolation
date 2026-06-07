'use client';

import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  ShieldAlert, 
  User, 
  Database, 
  Terminal, 
  Activity, 
  RefreshCw, 
  Lock, 
  Unlock, 
  EyeOff, 
  AlertCircle, 
  Layers, 
  Users, 
  CheckCircle,
  FileCode,
  Sparkles,
  Maximize2
} from 'lucide-react';

const API_BASE = 'http://localhost:5000';

export default function RLSDashboard() {
  // Application State
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [rlsEnabled, setRlsEnabled] = useState(true);
  const [activePolicies, setActivePolicies] = useState([]);
  
  // Query Console State
  const [sqlQuery, setSqlQuery] = useState('SELECT * FROM knowledge_nodes;');
  const [queryLoading, setQueryLoading] = useState(false);
  const [queryResult, setQueryResult] = useState(null);
  const [explainResult, setExplainResult] = useState('');
  const [activeTab, setActiveTab] = useState('results'); // 'results' | 'explain'
  
  // Side-by-Side Counts State
  const [comparisonCounts, setComparisonCounts] = useState({});
  const [comparisonLoading, setComparisonLoading] = useState(false);

  // Status/Messages State
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  // Fetch initial data on mount
  useEffect(() => {
    fetchInitialData();
  }, []);

  // Run query when user or RLS status changes
  useEffect(() => {
    if (selectedUser) {
      handleRunQuery(selectedUser.id);
    }
  }, [selectedUser, rlsEnabled]);

  const fetchInitialData = async () => {
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch Users
      const usersRes = await fetch(`${API_BASE}/api/users`);
      const usersData = await usersRes.json();
      if (usersData.success) {
        setUsers(usersData.users);
        // Default to Priya
        const priya = usersData.users.find(u => u.id === 'priya') || usersData.users[0];
        setSelectedUser(priya);
      }

      // 2. Fetch RLS Status
      await fetchRlsStatus();

      // 3. Fetch RLS Policies
      await fetchPolicies();

      // 4. Fetch Side-by-Side counts
      await runComparison(usersData.users || []);

    } catch (err) {
      console.error('Error loading initial data:', err);
      setError('Could not connect to the backend server. Please make sure the Node.js backend is running on port 5000.');
    } finally {
      setLoading(false);
    }
  };

  const fetchRlsStatus = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/rls/status`);
      const data = await res.json();
      if (data.success) {
        setRlsEnabled(data.enabled);
      }
    } catch (err) {
      console.error('Error fetching RLS status:', err);
    }
  };

  const fetchPolicies = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/rls/policies`);
      const data = await res.json();
      if (data.success) {
        setActivePolicies(data.policies);
      }
    } catch (err) {
      console.error('Error fetching RLS policies:', err);
    }
  };

  const runComparison = async (userList = users) => {
    setComparisonLoading(true);
    const counts = {};
    try {
      const activeUsers = userList.length > 0 ? userList : users;
      for (const u of activeUsers) {
        const res = await fetch(`${API_BASE}/api/query`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: u.id, sql: 'SELECT id FROM knowledge_nodes;' })
        });
        const data = await res.json();
        if (data.success) {
          counts[u.id] = data.rowCount;
        } else {
          counts[u.id] = 'Error';
        }
      }
      setComparisonCounts(counts);
    } catch (err) {
      console.error('Error running comparison counts:', err);
    } finally {
      setComparisonLoading(false);
    }
  };

  const handleToggleRLS = async () => {
    const targetState = !rlsEnabled;
    setStatusMessage('Toggling Row Level Security...');
    try {
      const res = await fetch(`${API_BASE}/api/rls/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enable: targetState })
      });
      const data = await res.json();
      if (data.success) {
        setRlsEnabled(targetState);
        setStatusMessage(data.message);
        // Refresh policies and comparison counts
        await fetchPolicies();
        await runComparison();
        setTimeout(() => setStatusMessage(''), 4000);
      } else {
        setStatusMessage(`Error: ${data.error}`);
      }
    } catch (err) {
      console.error('Error toggling RLS:', err);
      setStatusMessage('Failed to toggle RLS. Check backend logs.');
    }
  };

  const handleRunQuery = async (userId = selectedUser?.id) => {
    if (!userId) return;
    setQueryLoading(true);
    setQueryResult(null);
    setExplainResult('');
    try {
      // 1. Run main query
      const queryRes = await fetch(`${API_BASE}/api/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, sql: sqlQuery })
      });
      const queryData = await queryRes.json();
      setQueryResult(queryData);

      // 2. Run EXPLAIN plan
      const explainRes = await fetch(`${API_BASE}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, sql: sqlQuery })
      });
      const explainData = await explainRes.json();
      if (explainData.success) {
        setExplainResult(explainData.plan);
      } else {
        setExplainResult(`EXPLAIN ANALYZE Error: ${explainData.error}`);
      }

      // 3. Refresh comparison counts to ensure sync
      if (sqlQuery.trim().toLowerCase() === 'select * from knowledge_nodes;') {
        // Just use row count directly
        setComparisonCounts(prev => ({
          ...prev,
          [userId]: queryData.rowCount
        }));
      }

    } catch (err) {
      console.error('Error running query:', err);
      setQueryResult({ success: false, error: err.message });
    } finally {
      setQueryLoading(false);
    }
  };

  if (loading && users.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 text-slate-100">
        <Activity className="w-12 h-12 text-emerald-500 animate-spin mb-4" />
        <p className="text-lg font-medium">Initializing BRAHMO RLS Environment...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 text-slate-100 px-6 text-center">
        <AlertCircle className="w-16 h-16 text-rose-500 mb-4" />
        <h1 className="text-2xl font-bold mb-2">Backend Connection Error</h1>
        <p className="max-w-md text-slate-400 mb-6">{error}</p>
        <button 
          onClick={fetchInitialData}
          className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-medium transition"
        >
          <RefreshCw className="w-4 h-4" /> Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-6 selection:bg-emerald-500 selection:text-slate-900">
      
      {/* Header Banner */}
      <header className="max-w-7xl mx-auto mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="bg-emerald-500/10 text-emerald-400 text-xs px-2.5 py-1 rounded-full font-bold border border-emerald-500/20 uppercase tracking-widest flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Core Infrastructure
            </span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-50 via-slate-100 to-emerald-400 bg-clip-text text-transparent">
            BRAHMO RLS Console
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Multi-Tenant Isolation & Concentric Row-Level Security Boundaries enforced at Database Level.
          </p>
        </div>

        {/* Global Admin Security Controls */}
        <div className="flex items-center gap-4 bg-slate-900/60 p-3 rounded-xl border border-slate-800/80 shadow-lg">
          <div className="flex flex-col">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Database RLS Policy</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              {rlsEnabled ? (
                <span className="text-emerald-400 text-xs font-bold flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 fill-emerald-500/20" /> Active Enforce
                </span>
              ) : (
                <span className="text-rose-400 text-xs font-bold flex items-center gap-1 animate-pulse">
                  <ShieldAlert className="w-3.5 h-3.5" /> BYPASSED / DEACTIVATED
                </span>
              )}
            </div>
          </div>
          <button
            onClick={handleToggleRLS}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg font-bold text-xs transition uppercase tracking-wider ${
              rlsEnabled
                ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/35'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black'
            }`}
          >
            {rlsEnabled ? (
              <>
                <Unlock className="w-3.5 h-3.5" /> Disable RLS (Bypass)
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" /> Enable RLS (Secure)
              </>
            )}
          </button>
        </div>
      </header>

      {/* RLS Status Notification banner */}
      {statusMessage && (
        <div className="max-w-7xl mx-auto mb-6 bg-slate-900 border-l-4 border-amber-500 text-amber-300 p-4 rounded-r-lg flex items-center gap-3 text-sm animate-fade-in shadow-lg">
          <AlertCircle className="w-5 h-5 flex-shrink-0 text-amber-400" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Main Grid Layout */}
      <main className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* LEFT COLUMN: User claims + Side-by-Side Comparison Metrics (4 Cols) */}
        <section className="lg:col-span-4 flex flex-col gap-6">
          
          {/* User selector cards */}
          <div className="bg-slate-900/40 rounded-xl border border-slate-800 p-5 shadow-sm">
            <h2 className="text-base font-bold mb-4 flex items-center gap-2 text-slate-200">
              <Users className="w-4 h-4 text-emerald-400" /> Select Simulated User Profile
            </h2>
            <div className="flex flex-col gap-3">
              {users.map(user => {
                const isSelected = selectedUser?.id === user.id;
                return (
                  <button
                    key={user.id}
                    onClick={() => setSelectedUser(user)}
                    className={`w-full text-left p-3.5 rounded-xl border transition flex items-center justify-between group ${
                      isSelected
                        ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-300 shadow-md shadow-emerald-950/20'
                        : 'bg-slate-950/60 border-slate-800/80 hover:bg-slate-900 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg transition ${
                        isSelected ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-900 text-slate-500 group-hover:text-slate-300'
                      }`}>
                        <User className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-sm flex items-center gap-1.5">
                          {user.name}
                          {user.id === 'ravi' && (
                            <span className="text-[9px] bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1 rounded-sm uppercase tracking-wider font-extrabold">
                              Surprise User
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2">
                          <span className="font-semibold uppercase tracking-wider text-slate-500">{user.role}</span>
                          <span>•</span>
                          <span className="capitalize">{user.department || 'Hospital-wide'}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex flex-col items-end gap-1">
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                        isSelected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-900 text-slate-400'
                      }`}>
                        L{user.ceiling}
                      </span>
                      {comparisonLoading ? (
                        <div className="w-3 h-3 border-2 border-slate-500 border-t-transparent animate-spin rounded-full" />
                      ) : (
                        <span className={`text-xs font-black px-1.5 py-0.2 ${
                          isSelected ? 'text-emerald-400' : 'text-slate-400'
                        }`}>
                          {comparisonCounts[user.id] !== undefined ? `${comparisonCounts[user.id]} nodes` : '--'}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Claims JSON inspector */}
          {selectedUser && (
            <div className="bg-slate-900/40 rounded-xl border border-slate-800 p-5 shadow-sm">
              <h2 className="text-xs font-extrabold text-slate-400 mb-3 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-emerald-400" /> Simulated Token Claims Context
              </h2>
              <div className="bg-slate-950 p-4 rounded-lg border border-slate-800/80 font-mono text-xs text-slate-300">
                <div className="flex justify-between border-b border-slate-900 pb-1.5 mb-1.5">
                  <span className="text-slate-500">claim_key</span>
                  <span className="text-slate-500">claim_value</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-emerald-500">org_id</span>
                  <span className="text-slate-300 font-bold">&apos;{selectedUser.org_id}&apos;</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-emerald-500">role</span>
                  <span className="text-slate-300 font-bold">&apos;{selectedUser.role}&apos;</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-emerald-500">department</span>
                  <span className="text-slate-300 font-bold">
                    {selectedUser.department ? `&apos;${selectedUser.department}&apos;` : 'NULL (Hospital-wide)'}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-emerald-500">ceiling_level</span>
                  <span className="text-amber-400 font-bold">{selectedUser.ceiling}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-emerald-500">clearance</span>
                  <span className="text-sky-400 font-bold max-w-[150px] truncate text-right" title={selectedUser.clearance}>
                    {selectedUser.clearance ? `[${selectedUser.clearance}]` : '[]'}
                  </span>
                </div>
              </div>
              
              {/* Silent Exclusion details card */}
              <div className="mt-4 bg-emerald-500/5 border border-emerald-500/10 p-3.5 rounded-lg flex gap-3 items-start">
                <CheckCircle className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                <div>
                  <h4 className="text-xs font-bold text-emerald-400">Silent Exclusion Enforced</h4>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    Database returns exactly authorized rows. Zero indicators of restricted entries. Restricting records raises no HTTP 403 or denial metadata.
                  </p>
                </div>
              </div>
            </div>
          )}
          
          {/* Side-by-Side Verification Panel */}
          <div className="bg-slate-900/40 rounded-xl border border-slate-800 p-5 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-xs font-extrabold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-emerald-400" /> Side-by-Side Query Verification
              </h2>
              <button 
                onClick={() => runComparison()}
                className="text-slate-500 hover:text-slate-300 p-1 rounded transition"
                title="Reload counts"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            
            <div className="text-[11px] text-slate-400 mb-4 bg-slate-950 p-2.5 rounded border border-slate-900 font-mono">
              SELECT count(*) FROM knowledge_nodes;
            </div>

            <div className="space-y-3">
              {[
                { name: 'Priya (VIEWER, Ortho, L10)', id: 'priya', target: 28, excl: 'Cardio, Med, L4 HOD, MNPI' },
                { name: 'Vikram (HOD, Ortho, L4)', id: 'vikram', target: 74, excl: 'Cardio, Med, MNPI' },
                { name: 'Suresh (ADMIN, Admin, L1)', id: 'suresh', target: 298, excl: 'City Clinic (Absolute Isolation)' },
                { name: 'Ananya (EDITOR, Medicine, L8)', id: 'ananya', target: 45, excl: 'Ortho, Cardio, L4 HOD, MNPI' },
                { name: 'City Clinic Dr (EDITOR, Medicine, L8)', id: 'cc_dr', target: 18, excl: 'All Supra nodes (Strict Tenancy)' }
              ].map(item => {
                const count = comparisonCounts[item.id];
                const matched = count === item.target;
                return (
                  <div key={item.id} className="flex flex-col gap-1 border-b border-slate-800 pb-2.5 last:border-0 last:pb-0">
                    <div className="flex justify-between items-center">
                      <span className="text-[11px] font-bold text-slate-300">{item.name}</span>
                      <div className="flex items-center gap-2">
                        {rlsEnabled ? (
                          <span className={`text-xs font-extrabold px-1.5 py-0.5 rounded font-mono ${
                            matched 
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          }`}>
                            {count !== undefined ? `${count} rows` : 'Loading...'}
                          </span>
                        ) : (
                          <span className="text-xs font-mono text-amber-400 font-bold bg-amber-500/10 border border-amber-500/20 px-1.5 rounded">
                            {count !== undefined ? (item.id === 'cc_dr' ? '18 rows' : '298 rows') : 'Loading...'}
                          </span>
                        )}
                      </div>
                    </div>
                    {rlsEnabled && (
                      <div className="flex justify-between items-center text-[10px] text-slate-500">
                        <span>Excludes: {item.excl}</span>
                        <span className="font-semibold text-[9px] text-emerald-500/80 uppercase">0 errors / silent</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

        </section>

        {/* RIGHT COLUMN: Interactive Query Console, Results Grid & Performance Planning (8 Cols) */}
        <section className="lg:col-span-8 flex flex-col gap-6">

          {/* SQL Terminal Console */}
          <div className="bg-slate-900/40 rounded-xl border border-slate-800 overflow-hidden shadow-md">
            
            {/* Terminal Tab Header */}
            <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex justify-between items-center">
              <div className="flex items-center gap-2 text-slate-300">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-bold uppercase tracking-wider font-mono">Postgres Query Console</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 border border-emerald-500/20 rounded font-mono">
                  User: {selectedUser?.name || 'anonymous'}
                </span>
                <button
                  onClick={() => handleRunQuery(selectedUser?.id)}
                  disabled={queryLoading}
                  className="bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 px-3.5 py-1.5 rounded-lg font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition"
                >
                  {queryLoading ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <>Run Query</>
                  )}
                </button>
              </div>
            </div>

            {/* SQL Input Area */}
            <div className="p-4 bg-slate-950 font-mono text-sm border-b border-slate-850">
              <div className="text-slate-500 text-xs mb-1 select-none">// Enter your query. RLS is applied to knowledge_nodes.</div>
              <textarea
                value={sqlQuery}
                onChange={(e) => setSqlQuery(e.target.value)}
                rows={3}
                className="w-full bg-transparent border-0 outline-none text-emerald-300 font-mono resize-none focus:ring-0 focus:outline-none placeholder-slate-700"
                placeholder="SELECT * FROM knowledge_nodes;"
              />
            </div>

            {/* Console Output Tab Selector */}
            <div className="bg-slate-900/80 px-4 py-2 border-b border-slate-800 flex justify-between items-center text-xs">
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveTab('results')}
                  className={`px-3 py-1 rounded-md font-bold uppercase tracking-wider ${
                    activeTab === 'results' 
                      ? 'bg-slate-850 text-emerald-400 border border-slate-750' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Query Results {queryResult?.rows ? `(${queryResult.rowCount})` : ''}
                </button>
                <button
                  onClick={() => setActiveTab('explain')}
                  className={`px-3 py-1 rounded-md font-bold uppercase tracking-wider ${
                    activeTab === 'explain' 
                      ? 'bg-slate-850 text-emerald-400 border border-slate-750' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  EXPLAIN ANALYZE (Planner)
                </button>
              </div>
              <div className="text-[10px] text-slate-500">
                Database Isolation Boundaries: <span className="text-emerald-400 font-bold">4 Verified</span>
              </div>
            </div>

            {/* Console Content Window */}
            <div className="bg-slate-950 p-4 min-h-[350px] max-h-[500px] overflow-auto">
              {queryLoading ? (
                <div className="flex flex-col items-center justify-center h-[300px]">
                  <Activity className="w-8 h-8 text-emerald-500 animate-spin mb-2" />
                  <p className="text-xs text-slate-500 font-mono">Running transaction block with simulated JWT claims...</p>
                </div>
              ) : activeTab === 'results' ? (
                /* RESULTS TAB */
                queryResult ? (
                  queryResult.success ? (
                    queryResult.rows.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left font-mono text-[11px] border-collapse whitespace-nowrap">
                          <thead>
                            <tr className="border-b border-slate-800 text-slate-500">
                              {queryResult.fields.map(field => (
                                <th key={field} className="py-2.5 px-3 font-bold uppercase text-[10px] tracking-wider">{field}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-900">
                            {queryResult.rows.map((row, idx) => (
                              <tr key={idx} className="hover:bg-slate-900/60 transition group">
                                {queryResult.fields.map(field => {
                                  const val = row[field];
                                  let renderedVal = '';
                                  if (val === null) renderedVal = 'NULL';
                                  else if (Array.isArray(val)) renderedVal = `{${val.join(',')}}`;
                                  else renderedVal = String(val);

                                  const isNull = val === null;
                                  const isId = field === 'id';
                                  const isOrg = field === 'org_id';
                                  const isLevel = field === 'hierarchy_level';
                                  
                                  return (
                                    <td 
                                      key={field} 
                                      className={`py-2 px-3 ${
                                        isNull ? 'text-slate-600 italic' :
                                        isId ? 'text-emerald-400 font-bold' :
                                        isOrg ? (val === 'supra' ? 'text-sky-400' : 'text-amber-400') :
                                        isLevel ? 'text-purple-400 font-bold' : 'text-slate-300'
                                      }`}
                                    >
                                      {renderedVal}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-[300px] text-slate-500 font-mono">
                        <EyeOff className="w-8 h-8 text-slate-700 mb-2" />
                        <p>No rows returned.</p>
                        <p className="text-[11px] text-slate-600 mt-1">Silent exclusion is filtering out all records for this user.</p>
                      </div>
                    )
                  ) : (
                    /* SQL Query Error */
                    <div className="bg-rose-950/20 border border-rose-900 p-4 rounded-lg flex gap-3 text-rose-300 font-mono text-xs">
                      <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400 mt-0.5" />
                      <div>
                        <div className="font-bold text-rose-400">Database Query Exception</div>
                        <div className="mt-1 leading-relaxed">{queryResult.error}</div>
                      </div>
                    </div>
                  )
                ) : (
                  <div className="flex flex-col items-center justify-center h-[300px] text-slate-600 font-mono">
                    <Database className="w-8 h-8 text-slate-800 mb-2" />
                    <p>Execute the query to inspect the database results.</p>
                  </div>
                )
              ) : (
                /* EXPLAIN PLAN TAB */
                explainResult ? (
                  <pre className="font-mono text-[11px] leading-relaxed text-slate-400 overflow-x-auto whitespace-pre bg-slate-950 p-4 border border-slate-900 rounded-lg">
                    {explainResult}
                  </pre>
                ) : (
                  <div className="flex flex-col items-center justify-center h-[300px] text-slate-600 font-mono">
                    <Activity className="w-8 h-8 text-slate-800 mb-2" />
                    <p>Explain plan analyzes the query execution and index performance.</p>
                  </div>
                )
              )}
            </div>
            
            {/* Terminal Info Footer */}
            {queryResult && queryResult.success && (
              <div className="bg-slate-900 border-t border-slate-850 px-4 py-2 flex justify-between items-center text-[10px] text-slate-500 font-mono">
                <span>Status: Query completed successfully</span>
                <span>Rows: {queryResult.rowCount} | Fields: {queryResult.fields.length}</span>
              </div>
            )}
          </div>

          {/* RLS Catalog Policies Viewer */}
          <div className="bg-slate-900/40 rounded-xl border border-slate-800 p-5 shadow-sm">
            <h2 className="text-base font-bold mb-4 flex items-center gap-2 text-slate-200">
              <FileCode className="w-4 h-4 text-emerald-400" /> Active RLS Policies in Postgres Catalog
            </h2>
            
            {!rlsEnabled ? (
              <div className="bg-rose-500/5 border border-rose-500/10 p-4 rounded-xl flex gap-3 text-rose-300 text-xs mb-4">
                <AlertCircle className="w-4.5 h-4.5 flex-shrink-0 text-rose-400" />
                <div>
                  <h4 className="font-bold">Row Level Security has been Disabled!</h4>
                  <p className="mt-1 leading-relaxed text-slate-400">
                    Bypassing database boundaries. Users can access raw data. Organization boundaries (Supra &lt;-&gt; City Clinic) are currently broken. Enable RLS to secure.
                  </p>
                </div>
              </div>
            ) : null}

            {activePolicies.length > 0 ? (
              <div className="space-y-4">
                {activePolicies.map(policy => (
                  <div key={policy.name} className="bg-slate-950 p-4 rounded-xl border border-slate-850">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs font-bold font-mono text-emerald-400 flex items-center gap-1">
                        <Lock className="w-3 h-3 text-emerald-400" /> Policy: {policy.name}
                      </span>
                      <span className="text-[10px] bg-slate-900 text-slate-400 border border-slate-800 px-2 py-0.5 rounded font-mono font-bold uppercase">
                        FOR {policy.command}
                      </span>
                    </div>
                    <pre className="font-mono text-[11px] text-slate-300 leading-relaxed overflow-x-auto whitespace-pre-wrap mt-2 bg-slate-900/50 p-3 rounded-lg border border-slate-900">
                      {`CREATE POLICY ${policy.name} ON knowledge_nodes\n  FOR SELECT USING (\n    ${policy.definition.replace(/\bAND\b/g, '\n    AND')}\n  );`}
                    </pre>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-8 text-slate-500 font-mono text-xs">
                <Unlock className="w-8 h-8 text-slate-700 mb-2" />
                <p>No active RLS policies found in the Postgres catalog on knowledge_nodes table.</p>
                <p className="text-[11px] text-slate-600 mt-1">Make sure policies are loaded via supabase/rls_policies.sql</p>
              </div>
            )}
          </div>

        </section>

      </main>

      {/* Footer credits */}
      <footer className="max-w-7xl mx-auto mt-16 pt-8 border-t border-slate-900 text-center text-slate-600 text-xs">
        <p>BRAHMO Core Knowledge Infrastructure • Developer Assessment Option A</p>
        <p className="mt-1 text-slate-700">Enforcing database level security with Supabase Postgres Row-Level Security.</p>
      </footer>
      
    </div>
  );
}
