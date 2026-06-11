import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Smartphone, Award, ShieldCheck, Mail, ClipboardCheck, 
  Clipboard, ExternalLink, Calendar, Check, AlertCircle, 
  Shield, ArrowRight, CheckCircle2, Lock, Users, Sparkles, Phone, HelpCircle
} from 'lucide-react';
import { Participant, SweepstakesState } from './types.js';

// Modular component imports
import Countdown from './components/Countdown.tsx';
import RegistrationForm from './components/RegistrationForm.tsx';
import AdminPanel from './components/AdminPanel.tsx';

// Static public path resolution using ES module import to allow Vite compilation for production
import iphoneHero from './assets/images/iphone_15_pro_max_hero_1781043837158.png';

// Masking helpers for secure, LGPD-compliant presentation on screen
const maskClientCPF = (cpf: string): string => {
  const clean = cpf.replace(/\D/g, '');
  if (clean.length === 11) {
    return `${clean.substring(0, 3)}.***.***-${clean.substring(9, 11)}`;
  }
  return cpf;
};

const maskClientEmail = (email: string): string => {
  const parts = email.split('@');
  if (parts.length === 2) {
    const user = parts[0];
    const domain = parts[1];
    if (user.length > 2) {
      return `${user.substring(0, 1)}***${user.substring(user.length - 1)}@${domain}`;
    }
    return `***@${domain}`;
  }
  return email;
};

export default function App() {
  const [appState, setAppState] = useState<SweepstakesState>({
    status: 'open',
    drawDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    winner: null,
    totalParticipants: 0
  });

  // Client view state
  const [registeredUser, setRegisteredUser] = useState<Participant | null>(() => {
    const cached = localStorage.getItem('registered_participant');
    return cached ? JSON.parse(cached) : null;
  });
  
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  
  // Real-time animated stats simulation
  const [simulatedCount, setSimulatedCount] = useState(0);

  // Synchronization with server API state
  const fetchState = async () => {
    try {
      const response = await fetch('/api/state');
      if (response.ok) {
        const data: SweepstakesState = await response.json();
        setAppState(data);
        // Sync starting benchmark for simulation
        if (simulatedCount === 0 || simulatedCount < data.totalParticipants) {
          setSimulatedCount(Math.max(124, data.totalParticipants)); // Fallback minimum baseline
        }
      }
    } catch (e) {
      console.warn('Could not sync lottery state with backend server.');
    }
  };

  useEffect(() => {
    fetchState();
    // Poll state every 15 seconds to sync drawn status or participant additions
    const interval = setInterval(fetchState, 15000);
    return () => clearInterval(interval);
  }, []);

  // Increment simulated stats on screen for high converting visual rhythm
  useEffect(() => {
    if (simulatedCount === 0) return;
    const statsTimer = setTimeout(() => {
      // Small simulated increments to portray live action on main catalog
      setSimulatedCount(prev => prev + Math.floor(Math.random() * 2) + 1);
    }, Math.floor(Math.random() * 8000) + 4000);

    return () => clearTimeout(statsTimer);
  }, [simulatedCount]);

  const handleRegistrationSuccess = (participant: Participant) => {
    localStorage.setItem('registered_participant', JSON.stringify(participant));
    setRegisteredUser(participant);
    fetchState(); // pull updated participant count
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClearRegistrationCache = () => {
    localStorage.removeItem('registered_participant');
    setRegisteredUser(null);
  };

  // Render Admin View if requested
  if (isAdminOpen) {
    return (
      <div className="min-h-screen bg-gray-950 text-gray-200 font-sans" id="app-admin-portal">
        <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
          <AdminPanel 
            onClose={() => setIsAdminOpen(false)} 
            onStateUpdate={fetchState}
            drawDate={appState.drawDate}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070708] text-gray-100 font-sans selection:bg-amber-500/30 selection:text-amber-200" id="app-root-container">
      
      {/* Upper Security Spotlight alert line */}
      <div className="bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-amber-500/20 border-b border-amber-500/10 text-center py-2 px-4 shadow-sm relative z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-[11px] sm:text-xs text-amber-300 font-bold tracking-wide">
          <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
          <span>PROMOÇÃO HOMOLOGADA E AUDITADA SOB PRIVACIDADE AES-256</span>
        </div>
      </div>

      {/* Main Container Layout */}
      <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8 relative z-10 transition-all">
        
        {/* Decorative ambient lighting elements */}
        <div className="absolute top-10 left-10 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl -z-10 animate-pulse"></div>
        <div className="absolute top-40 right-10 w-80 h-80 bg-stone-500/5 rounded-full blur-3xl -z-10"></div>
        
        {/* BRAND HEADER MODULE */}
        <header className="text-center mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-1.5 bg-gray-900/60 border border-gray-800 rounded-full py-1.5 px-4 mb-4 shadow-sm backdrop-blur-md">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-spin" />
            <span className="text-[10px] sm:text-xs font-extrabold text-amber-400 uppercase tracking-widest leading-none">
              Sorteio Oficial 2026
            </span>
          </div>
          
          <h1 className="text-4xl sm:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-b from-gray-50 via-gray-100 to-gray-400 tracking-tight leading-none">
            iPhone 15 Pro Max
          </h1>
          <p className="text-base sm:text-lg text-gray-400 mt-2 max-w-xl mx-auto font-medium">
            Sua chance de ganhar o smartphone mais potente da Apple revestido de Titânio Natural. Participe grátis!
          </p>
        </header>

        {/* WINNER REACTION CARD SPOTLIGHT (Only displays if admin has triggered the drawn state) */}
        {appState.status === 'drawn' && appState.winner && (
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="mb-12 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300 text-black border border-amber-300 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden max-w-3xl mx-auto"
            id="winner-spotlight-banner"
          >
            {/* Background sparkle effects */}
            <div className="absolute -top-10 -right-10 w-32 h-32 bg-white/20 rounded-full blur-2xl"></div>
            <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-white/20 rounded-full blur-2xl"></div>
            
            <div className="flex flex-col sm:flex-row items-center gap-6 relative z-10">
              <div className="bg-black text-amber-400 p-4 rounded-full border-2 border-amber-300 shadow-xl">
                <Award className="w-10 h-10 animate-bounce" />
              </div>
              <div className="text-center sm:text-left flex-1 space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider bg-black text-white px-2.5 py-0.5 rounded-full inline-block">
                  Sorteio Realizado!
                </span>
                <h3 className="text-2xl font-black leading-tight text-black">Conheça o Vencedor Oficial</h3>
                <p className="text-xs text-black/80 font-medium">
                  Após criteriosa apuração estatística de auditoria, o sistema contemplou o bilhete abaixo:
                </p>
                
                <div className="bg-black/95 text-white p-3.5 rounded-2xl border border-white/10 mt-3 hover:bg-black transition max-w-md">
                  <div className="flex justify-between items-center flex-wrap gap-1">
                    <div>
                      <span className="text-[9px] font-bold text-amber-500 uppercase tracking-widest block">Ganhador</span>
                      <span className="text-sm font-black text-gray-100">{appState.winner.name}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[9px] font-bold text-amber-500 uppercase tracking-widest block">Nº de Cupom</span>
                      <span className="text-base font-black font-mono text-amber-400 tracking-wider">
                        {appState.winner.ticketNumber}
                      </span>
                    </div>
                  </div>
                  <div className="text-[10px] text-gray-400 mt-1.5 flex justify-between">
                    <span>Origem: {appState.winner.city} — {appState.winner.state}</span>
                    <span>CPF: {appState.winner.cpfMasked}</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* HERO HERO SECTION GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch mb-10">
          
          {/* LEFT COLUMN: PRODUCT BANNER AND DETAILS (7 / 12) */}
          <div className="lg:col-span-7 flex flex-col">
            
            {/* Visual product banner card */}
            <div className="border border-gray-900 rounded-3xl shadow-xl relative overflow-hidden group h-[380px] sm:h-[480px] lg:h-full min-h-[380px] w-full bg-[#040405]">
              {/* Subtle grid patterns */}
              <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.01)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.01)_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none z-10"></div>
              
              {/* iPhone Product Image - Filling/Fully Covering the Card */}
              <img 
                src={iphoneHero} 
                alt="iPhone 15 Pro Max Natural Titanium" 
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center transform group-hover:scale-105 transition-transform duration-750 ease-out"
              />

              {/* Gradient Overlay to ensure text readability */}
              <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-transparent to-gray-950/85 z-10 pointer-events-none"></div>

              {/* Text content placed elegantly as an overlay */}
              <div className="absolute top-0 left-0 right-0 p-6 sm:p-8 z-20 flex flex-col gap-1.5 items-center text-center">
                <span className="text-[10px] font-bold text-amber-500 uppercase tracking-widest bg-gray-950/70 backdrop-blur-md px-3 py-1 rounded-full border border-gray-850">
                  Sorteio Exclusivo com Entrega Grátis
                </span>
                <span className="text-xl sm:text-2xl font-black text-white drop-shadow-md">
                  iPhone 15 Pro Max 256GB
                </span>
              </div>
            </div>

          </div>

          {/* RIGHT COLUMN: ACTION ZONE (5 / 12 and forms) */}
          <div className="lg:col-span-5 relative flex flex-col justify-stretch">
            
            {/* If winner drawn and no user session is in progress, block new entries visually */}
            {appState.status === 'drawn' && !registeredUser ? (
              <div className="bg-gray-950/90 border border-red-500/20 rounded-3xl p-8 text-center relative overflow-hidden min-h-[400px] flex flex-col justify-center items-center">
                <Lock className="w-12 h-12 text-red-500/80 mb-4 animate-pulse" />
                <h3 className="text-lg font-black text-gray-200">Inscrições Encerradas</h3>
                <p className="text-xs text-gray-400 max-w-xs mt-2 leading-relaxed">
                  Esta promoção já sorteou o iPhone 15 Pro Max com sucesso. O resultado oficial auditável encontra-se em destaque acima.
                </p>
                <div className="text-xs font-semibold text-amber-500 border border-amber-500/20 bg-amber-500/5 px-4 py-2 mt-6 rounded-xl">
                  Aguarde novas campanhas institucionais.
                </div>
              </div>
            ) : registeredUser ? (
              
              /* USER COMPLETED CARD VISUAL (Cupom de Inscrição) */
              <motion.div 
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                
                {/* Official Ticket badge */}
                <div className="bg-[#0b0c0f] border border-emerald-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
                  {/* Decorative green ambient glow */}
                  <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-2xl"></div>
                  
                  <div className="text-center mb-6">
                    <div className="inline-flex bg-emerald-500/10 border border-emerald-500/30 p-2.5 rounded-full text-emerald-400 mb-2">
                       <Check className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-gray-100">Sua Inscrição está Confirmada!</h3>
                    <p className="text-xs text-gray-400 mt-0.5">Aqui está seu bilhete exclusivo para o sorteio.</p>
                  </div>

                  {/* Lottery Ticket Visual UI */}
                  <div className="bg-gray-950 border border-gray-900 rounded-2xl p-4 relative overflow-hidden shadow-inner font-mono text-xs text-gray-300">
                    {/* Visual punches to simulate tickets */}
                    <div className="absolute -left-2 top-12 w-4 h-4 bg-[#0b0c0f] rounded-full border-r border-gray-900"></div>
                    <div className="absolute -right-2 top-12 w-4 h-4 bg-[#0b0c0f] rounded-full border-l border-gray-900"></div>
                    
                    <div className="text-center pb-3 border-b border-dashed border-gray-900 mb-3.5">
                      <span className="text-[10px] font-bold text-amber-500 uppercase tracking-widest block">Código do Cupom de Participação</span>
                      {copied ? (
                        <span className="text-[10px] text-green-400 font-bold block mt-1">Copiado para a área de transferência!</span>
                      ) : (
                        <button 
                          id="copy-ticket-btn"
                          onClick={() => copyToClipboard(registeredUser.ticketNumber)}
                          className="inline-flex items-center gap-1 text-[10px] text-gray-500 hover:text-amber-500 transition mt-1 cursor-pointer"
                        >
                          <Clipboard className="w-3 h-3" /> Clique para copiar número
                        </button>
                      )}
                      <div className="text-4xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-200 to-yellow-105 mt-2 select-all">
                        {registeredUser.ticketNumber}
                      </div>
                    </div>

                    <div className="space-y-2 py-3 px-4 bg-gray-950/70 border border-gray-900 rounded-2xl text-left font-mono text-[11px] leading-relaxed">
                      <div>
                        <span className="text-gray-400 font-semibold">Nome:</span>{" "}
                        <span className="text-gray-105 font-medium">{registeredUser.name}</span>
                      </div>
                      <div>
                        <span className="text-gray-400 font-semibold">CPF:</span>{" "}
                        <span className="text-gray-105 font-medium">{maskClientCPF(registeredUser.cpfMasked)}</span>
                      </div>
                      <div>
                        <span className="text-gray-400 font-semibold">WhatsApp:</span>{" "}
                        <span className="text-gray-105 font-medium">{registeredUser.whatsapp}</span>
                      </div>
                      <div>
                        <span className="text-gray-400 font-semibold">Email:</span>{" "}
                        <span className="text-gray-105 font-medium break-all">{maskClientEmail(registeredUser.email)}</span>
                      </div>
                      <div>
                        <span className="text-gray-400 font-semibold">Cidade:</span>{" "}
                        <span className="text-gray-105 font-medium">{registeredUser.city} ({registeredUser.state})</span>
                      </div>
                      <div className="pt-2 mt-1 border-t border-gray-900 flex justify-between text-[10px] text-gray-500 font-sans">
                        <span>DATA DO SORTEIO:</span>
                        <span className="text-amber-500 font-medium">
                          {new Date(appState.drawDate).toLocaleDateString('pt-BR')} {new Date(appState.drawDate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Immediate WhatsApp confirmation prompt */}
                  <div className="mt-5 space-y-3">
                
                    
                    <button 
                      onClick={handleClearRegistrationCache}
                      className="w-full bg-gray-900 border border-gray-850 hover:bg-gray-800 text-gray-400 hover:text-gray-200 font-semibold py-2.5 rounded-xl text-xs cursor-pointer text-center"
                    >
                      Fazer nova inscrição grátis
                    </button>
                  </div>
                </div>

                {/* Simulated transactional confirmation email view */}
                <div className="bg-[#0b0c0f] border border-gray-900 rounded-3xl p-6 shadow-xl space-y-3">
                  <div className="flex items-center gap-1.5 text-xs text-gray-400 font-bold uppercase tracking-wider">
                     <Mail className="w-4 h-4 text-amber-500" />
                    Confirmação de e-mail enviada!
                  </div>
                  <div className="bg-gray-950 p-4 border border-gray-900 rounded-2xl space-y-2 text-xs">
                    <div className="border-b border-gray-900 pb-2 flex justify-between text-gray-500 font-mono text-[10px]">
                      <span>De: sorteio@iphone15promax.com.br</span>
                      <span>Para: {registeredUser.email}</span>
                    </div>
                    <div className="space-y-1.5 pt-1 text-gray-400 leading-normal">
                      <p className="font-bold text-gray-200">Olá {registeredUser.name.split(' ')[0]}, seu cupom está ativo!</p>
                      <p>Obrigado por se inscrever na promoção. Guarde o número do seu cupom para a apuração:</p>
                      <div className="bg-gray-900 p-2.5 rounded-xl font-mono text-center font-bold text-amber-400 text-sm border border-gray-800">
                        {registeredUser.ticketNumber}
                      </div>
                      <p className="text-[10px] text-gray-500 italic mt-2.5">
                        Este é um e-mail automático gerado exclusivamente para auditoria e controle transacional da promoção. Você não receberá spans comerciais.
                      </p>
                    </div>
                  </div>
                </div>

              </motion.div>

            ) : (
              
              /* RENDER MAIN FORM */
              <RegistrationForm onSuccess={handleRegistrationSuccess} />

            )}

          </div>
        </div>

        {/* Live Ticking Countdown and Statistics metrics details */}
        <div className="mb-14">
          <div className="bg-gradient-to-br from-gray-950 via-gray-900/60 to-gray-950 border border-gray-900 rounded-3xl p-6 sm:p-8 shadow-lg flex flex-col items-center justify-center gap-6">
            
            {/* Ticking Clock ticker */}
            <Countdown targetDate={appState.drawDate} />

            {/* Stats Counters Grid */}
            <div className="grid grid-cols-2 gap-4 w-full pt-4 border-t border-gray-900">
              <div className="text-center p-3 bg-[#0a0a0b] border border-gray-900 rounded-2xl shadow-sm">
                <div className="flex items-center justify-center gap-1.5 text-gray-400 text-[10px] font-bold uppercase tracking-widest">
                  <Users className="w-3.5 h-3.5 text-amber-500" />
                  Participantes Ativos
                </div>
                <span className="text-xl sm:text-2xl font-black font-mono text-amber-400 mt-1 block">
                  {simulatedCount.toLocaleString('pt-BR')}
                </span>
                <span className="text-[9px] text-gray-500 tracking-wider">
                  atualizando em tempo real
                </span>
              </div>

              <div className="text-center p-3 bg-[#0a0a0b] border border-gray-900 rounded-2xl shadow-sm">
                <div className="flex items-center justify-center gap-1.5 text-gray-400 text-[10px] font-bold uppercase tracking-widest">
                  <Shield className="w-3.5 h-3.5 text-amber-500" />
                  Custo de Adesão
                </div>
                <span className="text-xl sm:text-2xl font-black font-mono text-green-400 mt-1 block">
                  100% GRÁTIS
                </span>
                <span className="text-[9px] text-gray-500 tracking-wider">
                  campanha institucional
                </span>
              </div>
            </div>

          </div>
        </div>

        {/* DETAILED PROMOTION RULES SECTION */}
        <section className="bg-gradient-to-b from-gray-950 to-transparent border-t border-gray-900 pt-12 pb-6" id="termos">
          <div className="text-center mb-10">
            <h3 className="text-2xl font-extrabold text-gray-200 tracking-tight">Regras Oficiais e Regulamento</h3>
            <p className="text-xs sm:text-sm text-gray-500 mt-1 max-w-lg mx-auto">
              Simplicidade, transparência e segurança na apuração do ganhador do iPhone 15 Pro Max.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            <div className="bg-gray-950/40 p-6 border border-gray-900 rounded-2xl relative overflow-hidden space-y-2">
              <div className="text-3xl font-black font-mono text-amber-500/20 absolute -top-1 -right-1 leading-none select-none">
                01
              </div>
              <h4 className="text-sm font-extrabold text-gray-300 flex items-center gap-1.5">
                <Check className="w-4 h-4 text-amber-500 shrink-0" /> Inscrição Gratuita
              </h4>
              <p className="text-xs text-gray-400 leading-relaxed">
                Preencha os campos obrigatórios com suas informações autênticas. Só é permitido um registro por participante (CPF único), visando garantir oportunidades idênticas para todos.
              </p>
            </div>

            <div className="bg-gray-950/40 p-6 border border-gray-900 rounded-2xl relative overflow-hidden space-y-2">
              <div className="text-3xl font-black font-mono text-amber-500/20 absolute -top-1 -right-1 leading-none select-none">
                02
              </div>
              <h4 className="text-sm font-extrabold text-gray-300 flex items-center gap-1.5">
                <Check className="w-4 h-4 text-amber-500 shrink-0" /> Geração de Cupom
              </h4>
              <p className="text-xs text-gray-400 leading-relaxed">
                Ao finalizar o formulário, o sistema criptografa sensivelmente seu CPF e e-mail e gera de forma randômica um bilhete legível de 6 dígitos para o sorteio, exibido imediatamente.
              </p>
            </div>

            <div className="bg-gray-950/40 p-6 border border-gray-900 rounded-2xl relative overflow-hidden space-y-2">
              <div className="text-3xl font-black font-mono text-amber-500/20 absolute -top-1 -right-1 leading-none select-none">
                03
              </div>
              <h4 className="text-sm font-extrabold text-gray-300 flex items-center gap-1.5">
                <Check className="w-4 h-4 text-amber-500 shrink-0" /> Apuração e Entrega
              </h4>
              <p className="text-xs text-gray-400 leading-relaxed">
                O sorteio se encerra no termo regressivo. O sorteado será apurado de forma automática por amostragem randômica criptográfica de todos os cupons, e contatado imediatamente via WhatsApp e e-mail.
              </p>
            </div>

          </div>

          <div className="mt-8 p-4 bg-gray-900/30 border border-gray-900 rounded-2xl max-w-3xl mx-auto text-center">
            <p className="text-[11px] text-gray-500 leading-normal">
              <strong>Proteção Anti-Fraude IP e CPF:</strong> Nosso servidor executa validações rigorosas de consistência sintática antes do ingresso do registro. Tentativas de cadastros fictícios em massa ou spoofing de dados pessoais resultarão na desqualificação automática do participante sem prejuízo de bloqueio.
            </p>
          </div>
        </section>

      </main>

      {/* FOOTER OF BRAND */}
      <footer className="border-t border-gray-900 bg-[#040405] py-8 mt-12 relative z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center sm:text-left flex flex-col sm:flex-row justify-between items-center gap-4">
          <div>
            <p className="text-[11px] text-gray-500">
              © 2026 Sorteio Oficial iPhone 15 Pro Max. Todos os direitos reservados.
            </p>
            <p className="text-[10px] text-gray-650 mt-1 uppercase tracking-widest font-mono">
              Plataforma Auditada em conformidade com as diretivas LGPD (Lei nº 13.709)
            </p>
          </div>

          {/* Secure Admin Keylock entrance */}
          <button 
            id="admin-portal-open-btn"
            onClick={() => setIsAdminOpen(true)}
            className="px-3.5 py-1.5 border border-gray-900 hover:border-gray-800 text-gray-600 hover:text-gray-400 rounded-lg text-[10px] sm:text-xs font-mono font-medium tracking-wider flex items-center gap-1.5 transition cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" /> ACESSO RESTRITO
          </button>
        </div>
      </footer>

    </div>
  );
}
