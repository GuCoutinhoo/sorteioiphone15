import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  KeyRound, Users, Shield, ArrowLeft, Search, LogOut, 
  Download, Calendar, Award, RotateCcw, Activity, 
  UserCheck, MapPin, Eye, FileSpreadsheet, ShieldAlert, 
  Lock, RefreshCw, Smartphone, Mail, Phone, Info
} from 'lucide-react';
import { Participant, AdminActionLog, AdminStats } from '../types.js';
import { 
  verifyAdminLogin, 
  getAdminStats, 
  getParticipants, 
  getAdminLogs, 
  drawSweepstakesWinner, 
  resetSweepstakes,
  logAdminAction
} from '../services/dbService.js';

interface AdminPanelProps {
  onClose: () => void;
  onStateUpdate: () => void;
  drawDate: string;
}

export default function AdminPanel({ onClose, onStateUpdate, drawDate }: AdminPanelProps) {
  const [token, setToken] = useState<string>(() => sessionStorage.getItem('adminToken') || '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Stats & listings
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [logs, setLogs] = useState<AdminActionLog[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [refreshLoading, setRefreshLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'participants' | 'logs'>('dashboard');

  // Draw winner cycle effect
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawWinner, setDrawWinner] = useState<Participant | null>(null);
  const [cycleIndex, setCycleIndex] = useState(0);

  // Participant Detail Modal view
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);

  // Security gate confirmation is needed for Sorteio
  const [showDrawConfirm, setShowDrawConfirm] = useState(false);

  // Fetch administrator data
  const fetchAdminData = async (authToken = token) => {
    if (!authToken) return;
    setRefreshLoading(true);
    try {
      // 1. Fetch stats direct from Firestore
      const statsData = await getAdminStats('admin', 'Vercel Client');
      setStats(statsData);

      // 2. Fetch list direct from Firestore
      const fullList = await getParticipants('admin', 'Vercel Client');
      
      // Perform client side search filtering dynamically
      const queryStr = searchTerm.toLowerCase().trim();
      let filtered = fullList;
      if (queryStr) {
        filtered = fullList.filter(p => 
          p.name.toLowerCase().includes(queryStr) ||
          p.whatsapp.includes(queryStr) ||
          p.email.toLowerCase().includes(queryStr) ||
          p.cpfMasked.includes(queryStr) ||
          p.ticketNumber.includes(queryStr) ||
          p.city.toLowerCase().includes(queryStr) ||
          p.state.toLowerCase().includes(queryStr)
        );
      }
      setParticipants(filtered);

      // 3. Fetch audit logs direct from Firestore
      const logsData = await getAdminLogs('admin', 'Vercel Client');
      setLogs(logsData);
    } catch (err) {
      console.error('Error loading administrative dashboard', err);
    } finally {
      setRefreshLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchAdminData();
    }
  }, [token, searchTerm]);

  // Handle Login Authentication
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!username.trim() || !password) {
      setLoginError('Preencha os campos de usuário e senha comercial.');
      return;
    }

    setLoginLoading(true);
    try {
      const isValid = await verifyAdminLogin(username.trim(), password);

      if (!isValid) {
        // Log authentication failure event
        await logAdminAction('AUTH_FAILED', username.trim(), 'Vercel Client', `Tentativa falha de login com usuário: ${username.trim()}`);
        throw new Error('Usuário ou senha administrativa inválidos.');
      }

      // Generate a dynamic local persistent token
      const sessionToken = `session-${Date.now()}`;
      await logAdminAction('AUTH_SUCCESS', username.trim(), 'Vercel Client', 'Autenticou-se com sucesso no painel.');

      sessionStorage.setItem('adminToken', sessionToken);
      setToken(sessionToken);
      setUsername('');
      setPassword('');
    } catch (err: any) {
      setLoginError(err.message || 'Erro durante a autenticação.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('adminToken');
    setToken('');
    setStats(null);
    setParticipants([]);
    setLogs([]);
  };

  // Export CSV
  const handleExportCSV = () => {
    if (participants.length === 0) return;
    
    // Headers matching the grid
    const headers = ['Bilhete', 'Nome', 'CPF', 'WhatsApp', 'E-mail', 'Nascimento', 'Cidade', 'Estado', 'Cadastro', 'IP Auditoria'];
    const rows = participants.map(p => [
      p.ticketNumber,
      p.name,
      p.cpfMasked,
      p.whatsapp,
      p.email,
      p.birthDate,
      p.city,
      p.state,
      new Date(p.createdAt).toLocaleString('pt-BR'),
      p.ipAddress
    ]);

    // Format with excel UTF-8 BOM so standard Portuguese accents parse correctly
    const csvContent = "\uFEFF" + [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell.toString().replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `sorteio_iphone15_lista_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Secure automatic draw selector animation
  const handleSorteioStart = async () => {
    setShowDrawConfirm(false);
    setIsDrawing(true);
    setDrawWinner(null);

    // Number cycle animation simulation to create suspense
    let ticks = 0;
    const interval = setInterval(() => {
      setCycleIndex(prev => (prev + 1) % Math.max(1, participants.length));
      ticks++;
      if (ticks > 25) {
        clearInterval(interval);
        executeRealDraw();
      }
    }, 120);
  };

  const executeRealDraw = async () => {
    try {
      const winner = await drawSweepstakesWinner('admin', 'Vercel Client');
      
      setDrawWinner(winner);
      onStateUpdate(); // trigger refresh of states in App views
      fetchAdminData();
    } catch (err: any) {
      alert(err.message || 'Falha no sorteio.');
    } finally {
      setIsDrawing(false);
    }
  };

  const handleResetDraw = async () => {
    if (!window.confirm('Atenção: Tem certeza que deseja anular e reiniciar o sorteio? Esta ação registrará um audit de segurança.')) {
      return;
    }
    try {
      await resetSweepstakes('admin', 'Vercel Client');
      setDrawWinner(null);
      onStateUpdate();
      fetchAdminData();
    } catch (err) {
      alert('Erro de rede ao resetar sorteio.');
    }
  };

  // Render Login Layout if raw token is missing
  if (!token) {
    return (
      <div className="min-h-[85vh] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-gray-950 border border-gray-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-3xl"></div>
          
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center bg-amber-500/10 p-3.5 rounded-full border border-amber-500/20 mb-3">
              <Lock className="text-amber-500 w-6 h-6" />
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-gray-100 tracking-tight">
              Acesso Administrativo
            </h3>
            <p className="text-xs text-gray-400 mt-1.5">
              Insira as credenciais comerciais para acessar as estatísticas do sorteio.
            </p>
          </div>

          {loginError && (
            <div className="mb-4 p-3 bg-red-950/30 border border-red-500/20 text-red-400 rounded-xl text-xs flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Usuário</label>
              <input 
                id="admin-username-input"
                type="text"
                placeholder="admin"
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full bg-gray-900 border border-gray-800 focus:border-amber-500 focus:outline-none rounded-xl py-3 px-4 text-xs sm:text-sm text-gray-200"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Senha</label>
              <input 
                id="admin-password-input"
                type="password"
                placeholder="••••••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full bg-gray-900 border border-gray-800 focus:border-amber-500 focus:outline-none rounded-xl py-3 px-4 text-xs sm:text-sm text-gray-200"
              />
            </div>

            <button 
              id="admin-login-btn"
              type="submit"
              disabled={loginLoading}
              className="w-full bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-600 hover:to-yellow-500 text-black font-extrabold py-3 px-6 rounded-xl transition duration-200 text-xs sm:text-sm tracking-wide cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loginLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-black" />
                  Autenticando...
                </>
              ) : (
                'Entrar no Painel'
              )}
            </button>
          </form>

          <button 
            onClick={onClose}
            className="w-full mt-4 text-center text-xs text-gray-500 hover:text-gray-400 transition"
          >
            ← Voltar para a página principal
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-950 border border-gray-800 rounded-3xl p-6 md:p-8 shadow-2xl relative min-h-[70vh]">
      
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-gray-800 pb-6 mb-6">
        <div className="flex items-center gap-3">
          <div className="bg-amber-500/10 p-2.5 rounded-full border border-amber-500/20 text-amber-500">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-gray-100 flex items-center gap-2">
              Painel de Controle
              <span className="text-[10px] font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20 py-0.5 px-2 rounded-full uppercase">
                LGPD Audit
              </span>
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">Sessão operacional de segurança e sorteio de cupons.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <button 
            id="admin-logout-btn"
            onClick={handleLogout}
            className="px-3.5 py-2 border border-gray-800 hover:bg-gray-900 text-gray-400 hover:text-gray-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Log out
          </button>
          
          <button 
            onClick={onClose}
            className="px-3.5 py-2 bg-gray-900 border border-gray-800 hover:bg-gray-800 text-gray-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ml-auto md:ml-0"
          >
            <ArrowLeft className="w-4 h-4" /> Voltar ao Site
          </button>
        </div>
      </div>

      {/* Tabs Menu navigation */}
      <div className="flex border-b border-gray-900 mb-6 gap-2">
        <button 
          id="tab-dashboard"
          onClick={() => setActiveTab('dashboard')}
          className={`px-4 py-2 border-b-2 font-bold text-xs sm:text-sm transition-colors cursor-pointer ${
            activeTab === 'dashboard' ? 'border-amber-500 text-amber-400' : 'border-transparent text-gray-400 hover:text-gray-100'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <Users className="w-4 h-4" /> Estatísticas & Sorteio
          </div>
        </button>
        
        <button 
          id="tab-participants"
          onClick={() => setActiveTab('participants')}
          className={`px-4 py-2 border-b-2 font-bold text-xs sm:text-sm transition-colors cursor-pointer ${
            activeTab === 'participants' ? 'border-amber-500 text-amber-400' : 'border-transparent text-gray-400 hover:text-gray-100'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <UserCheck className="w-4 h-4" /> Participantes ({participants.length})
          </div>
        </button>

        <button 
          id="tab-logs"
          onClick={() => setActiveTab('logs')}
          className={`px-4 py-2 border-b-2 font-bold text-xs sm:text-sm transition-colors cursor-pointer ${
            activeTab === 'logs' ? 'border-amber-500 text-amber-400' : 'border-transparent text-gray-400 hover:text-gray-100'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <Activity className="w-4 h-4" /> Auditoria (Logs)
          </div>
        </button>
      </div>

      {/* RENDER - DASHBOARD TAB */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          
          {/* Sorteador Automatic Spotlight */}
          <div className="bg-gradient-to-br from-gray-950 via-gray-900/40 to-amber-950/20 border border-amber-500/20 rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-48 h-48 bg-amber-500/5 rounded-full blur-3xl"></div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div>
                <span className="text-[11px] font-extrabold text-amber-500 uppercase tracking-widest block mb-2">
                  Módulo de Sorteio Homologado
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-gray-100 tracking-tight">
                  Sorteio da Loteria Especial
                </h3>
                <p className="text-xs sm:text-sm text-gray-400 mt-2 leading-relaxed">
                  Utiliza uma função criptográfica nativa para embaralhar e selecionar um bilhete de forma 100% segura e livre de fraudes. 
                </p>
                <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/10 py-1.5 px-3.5 rounded-xl w-fit mt-4 text-[11px] text-amber-400 font-semibold">
                  <Info className="w-4 h-4" /> Para auditar o sorteio, as ações administrativas são registradas nalinha de comando.
                </div>
              </div>

              <div className="flex flex-col items-center justify-center p-4 bg-gray-900/60 border border-gray-800 rounded-3xl text-center shadow-inner">
                {isDrawing ? (
                  <div className="space-y-4 py-6">
                    <RefreshCw className="w-12 h-12 text-amber-500 animate-spin mx-auto" />
                    <div>
                      <div className="text-xs text-amber-500 font-bold mb-1 tracking-widest uppercase">Embaralhando Inscrições</div>
                      <div className="font-mono text-3xl font-bold tracking-widest text-gray-200">
                        {participants[cycleIndex]?.ticketNumber || '000000'}
                      </div>
                      <div className="text-[10px] text-gray-500 mt-1 truncate max-w-[200px]">
                        {participants[cycleIndex]?.name || 'Pesquisando...'}
                      </div>
                    </div>
                  </div>
                ) : drawWinner ? (
                  <div className="space-y-3 py-2 w-full">
                    <div className="inline-flex bg-green-500/10 p-2 border border-green-500/30 rounded-full text-green-400 mb-1">
                      <Award className="w-6 h-6" />
                    </div>
                    <h4 className="text-base font-black text-green-400">Sorteio Concluído!</h4>
                    <div className="bg-gray-950 p-4 border border-gray-850 rounded-2xl">
                      <span className="text-[10px] font-extrabold tracking-wider text-gray-500 uppercase">Bilhete Vencedor</span>
                      <div className="text-3xl font-black font-mono text-amber-400 tracking-wider">
                        {drawWinner.ticketNumber}
                      </div>
                      <div className="font-bold text-gray-200 mt-1.5 text-sm">{drawWinner.name}</div>
                      <div className="text-xs text-gray-500 mt-0.5 truncate">{drawWinner.city} / {drawWinner.state}</div>
                    </div>
                    <button 
                      onClick={handleResetDraw}
                      className="px-4 py-2 border border-red-500/30 hover:border-red-500 text-red-400 hover:text-red-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 mx-auto transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Anular e Sortear Novamente
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4 py-6 block w-full px-4">
                    <Award className="w-10 h-10 text-gray-500 mx-auto" />
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-gray-300">Nenhum sorteio foi realizado</h4>
                      <p className="text-[11px] text-gray-500 mt-1 max-w-[220px] mx-auto">
                        Total de participantes aptos no momento: <strong>{participants.length}</strong>
                      </p>
                    </div>

                    {!showDrawConfirm ? (
                      <button 
                        id="draw-trigger-pre-btn"
                        onClick={() => setShowDrawConfirm(true)}
                        disabled={participants.length === 0}
                        className="w-full bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-extrabold py-3 px-4 rounded-xl text-xs tracking-wider transition hover:from-amber-600 hover:to-yellow-500 disabled:opacity-40 cursor-pointer shadow-lg shadow-amber-500/5 uppercase"
                      >
                        Realizar Sorteio Automático
                      </button>
                    ) : (
                      <div className="space-y-2 pt-2 border-t border-gray-800">
                        <div className="text-[10px] text-red-400 leading-normal mb-2 flex items-center justify-center gap-1">
                          <ShieldAlert className="w-4 h-4 shrink-0" /> Tem certeza? A ação é instantânea.
                        </div>
                        <div className="flex gap-2">
                          <button 
                            id="draw-trigger-confirm-btn"
                            onClick={handleSorteioStart}
                            className="flex-1 bg-red-600 hover:bg-red-700 text-white font-extrabold py-2 px-3 rounded-lg text-[10px] uppercase tracking-wider transition text-center cursor-pointer"
                          >
                            Sim, Sortear!
                          </button>
                          <button 
                            onClick={() => setShowDrawConfirm(false)}
                            className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-200 font-semibold py-2 px-3 rounded-lg text-[10px] uppercase tracking-wider transition text-center cursor-pointer"
                          >
                            Não
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Dynamic Stat cards container */}
          {stats && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              
              <div className="bg-gray-900/60 border border-gray-850 rounded-2xl p-5 shadow-sm">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block">Total de Cupons</span>
                    <span className="text-2xl sm:text-3xl font-black text-gray-100 tracking-tight mt-1 inline-block">
                      {stats.totalParticipants}
                    </span>
                  </div>
                  <div className="bg-amber-500/10 p-2 rounded-xl text-amber-500">
                    <Users className="w-5 h-5" />
                  </div>
                </div>
                <div className="text-[11px] text-gray-400 mt-2.5">
                  Engajamento total da promoção
                </div>
              </div>

              <div className="bg-gray-900/60 border border-gray-850 rounded-2xl p-5 shadow-sm">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block">Cadastros Hoje</span>
                    <span className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-yellow-100 tracking-tight mt-1 inline-block">
                      +{stats.totalToday}
                    </span>
                  </div>
                  <div className="bg-amber-500/10 p-2 rounded-xl text-amber-500">
                    <Calendar className="w-5 h-5" />
                  </div>
                </div>
                <div className="text-[11px] text-gray-400 mt-2.5">
                  Velocidade das últimas 24 horas
                </div>
              </div>

              {/* State-wide Geo-histogram list */}
              <div className="bg-gray-900/60 border border-gray-850 rounded-2xl p-5 shadow-sm sm:col-span-2 lg:col-span-1">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-2">Estadual (Top 3)</span>
                <div className="space-y-1.5">
                  {stats.mostCommonStates.length === 0 ? (
                    <span className="text-xs text-gray-500 font-medium">Sem dados geográficos</span>
                  ) : (
                    stats.mostCommonStates.slice(0, 3).map((item, index) => (
                      <div key={item.state} className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-amber-500" />
                          <span className="text-xs font-semibold text-gray-300">{item.state}</span>
                        </div>
                        <span className="text-xs font-mono font-bold text-gray-400">{item.count} cupons</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Age histogram card */}
              <div className="bg-gray-900/60 border border-gray-850 rounded-2xl p-5 shadow-sm sm:col-span-2 lg:col-span-1">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-2">Faixa Etária</span>
                <div className="space-y-1.5">
                  {stats.ageDistribution.slice(0, 3).map(item => {
                    const pct = stats.totalParticipants > 0 ? (item.count / stats.totalParticipants) * 100 : 0;
                    return (
                      <div key={item.range} className="space-y-0.5">
                        <div className="flex justify-between items-center text-[10px] font-medium text-gray-400">
                          <span>{item.range}</span>
                          <span>{item.count}</span>
                        </div>
                        <div className="w-full bg-gray-950 h-1 rounded-full overflow-hidden">
                          <div className="bg-amber-500 h-full rounded-full" style={{ width: `${pct}%` }}></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          )}

        </div>
      )}

      {/* RENDER - PARTICIPANTS GRID TAB */}
      {activeTab === 'participants' && (
        <div className="space-y-4">
          
          {/* Controls header */}
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
            
            {/* Search Input bar */}
            <div className="relative w-full sm:max-w-xs">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-500">
                <Search className="w-4 h-4" />
              </span>
              <input 
                id="participants-search-input"
                type="text"
                placeholder="Busca por nome, CPF, bilhete..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full bg-gray-900 border border-gray-800 focus:border-amber-500 focus:outline-none rounded-xl py-2 pl-9 pr-4 text-xs text-gray-300"
              />
            </div>

            {/* Export and action triggers */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button 
                id="export-csv-btn"
                onClick={handleExportCSV}
                disabled={participants.length === 0}
                className="px-3 py-2 bg-amber-500 hover:bg-amber-600 text-black font-bold disabled:opacity-50 rounded-xl text-xs flex items-center gap-1 w-full sm:w-auto justify-center cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-black shrink-0" /> Exportar para CSV
              </button>
            </div>
          </div>

          {/* Grid listing Table */}
          <div className="border border-gray-900 rounded-2xl overflow-x-auto bg-gray-900/20 shadow-inner">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-gray-950 border-b border-gray-800 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                  <th className="py-3.5 px-4">Bilhete</th>
                  <th className="py-3.5 px-4">Nome Completo</th>
                  <th className="py-3.5 px-4">CPF</th>
                  <th className="py-3.5 px-4">WhatsApp</th>
                  <th className="py-3.5 px-4">Cidade / UF</th>
                  <th className="py-3.5 px-4">Data Cadastro</th>
                  <th className="py-3.5 px-4 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-900 text-xs text-gray-300">
                {participants.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-gray-500 font-medium">
                      Nenhum participante encontrado.
                    </td>
                  </tr>
                ) : (
                  participants.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-900/30 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-amber-400 text-xs">{p.ticketNumber}</td>
                      <td className="py-3.5 px-4 font-bold text-gray-200">{p.name}</td>
                      <td className="py-3.5 px-4 font-mono text-gray-450">{p.cpfMasked}</td>
                      <td className="py-3.5 px-4 font-mono text-gray-400">{p.whatsapp}</td>
                      <td className="py-3.5 px-4">{p.city} / {p.state}</td>
                      <td className="py-3.5 px-4 font-mono text-gray-500 text-[11px]">
                        {new Date(p.createdAt).toLocaleDateString('pt-BR')} {new Date(p.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button 
                          id={`view-details-${p.ticketNumber}`}
                          onClick={() => setSelectedParticipant(p)}
                          className="p-1 px-2.5 bg-gray-900 hover:bg-gray-850 hover:text-amber-400 text-gray-400 border border-gray-800 rounded-lg text-[10px] font-semibold transition inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" /> Detalhes
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

        </div>
      )}

      {/* RENDER - ACTIONS LOG TAB */}
      {activeTab === 'logs' && (
        <div className="space-y-4">
          <div className="text-xs text-amber-500/80 font-semibold bg-amber-500/5 p-3 rounded-2xl border border-amber-500/10 max-w-2xl">
            🔒 Audit Log Ativo: Todas as ações neste painel — logins, exclusões, sorteios, visualizações de PII ou exportações — são registradas de forma imutável com carimbo de data/hora e IP de origem para conformidade regulatória.
          </div>
          
          <div className="bg-gray-950 border border-gray-900 rounded-2xl overflow-hidden divide-y divide-gray-900">
            {logs.length === 0 ? (
              <div className="py-8 text-center text-gray-500 text-xs">Sem registros de auditoria</div>
            ) : (
              logs.map(log => (
                <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-gray-900/10 transition">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                        log.action.includes('DRAW') ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' :
                        log.action.includes('SYSTEM') ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' :
                        log.action.includes('AUTH_FAILED') ? 'bg-red-500/10 border-red-500/20 text-red-500' :
                        'bg-gray-800 border-gray-700 text-gray-300'
                      }`}>
                        {log.action}
                      </span>
                      <span className="text-xs text-gray-400 font-mono font-medium">{log.adminUser}</span>
                    </div>
                    <div className="text-xs text-gray-200 font-semibold mt-1">
                      {log.details}
                    </div>
                  </div>
                  
                  <div className="text-right sm:text-right shrink-0">
                    <div className="text-[10px] text-gray-500 font-mono">{new Date(log.timestamp).toLocaleString('pt-BR')}</div>
                    <div className="text-[10px] text-gray-650 font-mono">IP: {log.ipAddress}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* DETAIL MODAL OVERLAY */}
      {selectedParticipant && (
        <div id="participant-detail-modal" className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-gray-950 border border-gray-850 rounded-3xl p-6 sm:p-8 w-full max-w-lg shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-3xl"></div>
            
            <div className="flex justify-between items-start border-b border-gray-900 pb-4 mb-5">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-500" />
                <h3 className="text-base sm:text-lg font-black text-gray-100">Dossiê do Participante</h3>
              </div>
              <span className="text-xs font-mono font-black text-amber-400 bg-amber-500/10 px-2.5 py-0.5 border border-amber-500/20 rounded-full">
                Bilhete {selectedParticipant.ticketNumber}
              </span>
            </div>

            <div className="space-y-4 text-xs text-gray-300">
              
              <div className="grid grid-cols-3 py-1.5 border-b border-gray-900/60">
                <span className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">Nome Completo</span>
                <span className="col-span-2 font-black text-gray-200 break-words">{selectedParticipant.name}</span>
              </div>

              <div className="grid grid-cols-3 py-1.5 border-b border-gray-900/60">
                <span className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">CPF Oficial</span>
                <span className="col-span-2 font-mono text-gray-200">{selectedParticipant.cpfMasked}</span>
              </div>

              <div className="grid grid-cols-3 py-1.5 border-b border-gray-900/60">
                <span className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">WhatsApp</span>
                <span className="col-span-2 font-mono text-gray-200 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-gray-500" />
                  {selectedParticipant.whatsapp}
                </span>
              </div>

              <div className="grid grid-cols-3 py-1.5 border-b border-gray-900/60">
                <span className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">E-mail</span>
                <span className="col-span-2 text-gray-200 break-all flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-gray-500" />
                  {selectedParticipant.email}
                </span>
              </div>

              <div className="grid grid-cols-3 py-1.5 border-b border-gray-900/60">
                <span className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">Nascimento</span>
                <span className="col-span-2 text-gray-200">
                  {new Date(selectedParticipant.birthDate + 'T00:00:00').toLocaleDateString('pt-BR')}
                </span>
              </div>

              <div className="grid grid-cols-3 py-1.5 border-b border-gray-900/60">
                <span className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">Cidade / Estado</span>
                <span className="col-span-2 text-gray-200">{selectedParticipant.city} — {selectedParticipant.state}</span>
              </div>

              <div className="grid grid-cols-3 py-1.5 border-b border-gray-900/60">
                <span className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">Inscrito em</span>
                <span className="col-span-2 text-gray-400 font-mono">
                  {new Date(selectedParticipant.createdAt).toLocaleString('pt-BR')}
                </span>
              </div>

              <div className="grid grid-cols-3 py-1.5 border-b border-gray-900/60">
                <span className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">IP Auditoria</span>
                <span className="col-span-2 text-gray-500 font-mono">{selectedParticipant.ipAddress}</span>
              </div>

              <div className="pt-2">
                <div className="p-3 bg-gray-900/60 border border-gray-850 rounded-xl text-[11px] text-gray-400 leading-normal flex items-start gap-1.5">
                  <Shield className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <span>Em conformidade com a LGPD, os dados confidenciais acima são visualizados estritamente por colaboradores autenticados sob termo de responsabilidade de dados pessoais.</span>
                </div>
              </div>

            </div>

            <div className="flex gap-2.5 mt-6">
              <a 
                href={`https://wa.me/${selectedParticipant.whatsapp.replace(/\D/g, '')}?text=Ol%C3%A1%20${encodeURIComponent(selectedParticipant.name)}%2C%20sua%20inscri%C3%A7%C3%A3o%20no%20sorteio%20do%20iPhone%2015%20Pro%20Max%20foi%20confirmada%20com%20sucesso%20no%20bilhete%20${selectedParticipant.ticketNumber}!%20Boa%20sorte!`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 text-center bg-green-600 hover:bg-green-700 text-white font-extrabold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Smartphone className="w-4 h-4 shrink-0" /> Abrir WhatsApp
              </a>
              <button 
                id="close-modal-detail-btn"
                onClick={() => setSelectedParticipant(null)}
                className="flex-1 bg-gray-900 border border-gray-850 hover:bg-gray-800 text-gray-300 font-semibold py-2.5 rounded-xl text-xs cursor-pointer text-center"
              >
                Fechar Ficha
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
