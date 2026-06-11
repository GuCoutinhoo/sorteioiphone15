import express from 'express';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { 
  initializeDatabase,
  addParticipant,
  getParticipants,
  getSweepstakesState,
  getAdminLogs,
  verifyAdminLogin,
  drawSweepstakesWinner,
  resetSweepstakes,
  logAdminAction,
  sanitizeHTML
} from './src/server/db.js';

const app = express();
const PORT = 3000;
const SESSION_SECRET = process.env.GEMINI_API_KEY || 'sorteio-token-signing-secret';

app.use(express.json());

// Resolve client IP address
function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    const ip = Array.isArray(forwarded) ? forwarded[0] : forwarded.split(',')[0];
    return ip.trim();
  }
  return req.socket.remoteAddress || '127.0.0.1';
}

// Custom Stateless JWT-like Authentication
function generateSessionToken(username: string): string {
  const payload = {
    username,
    role: 'admin',
    exp: Date.now() + 4 * 60 * 60 * 1000 // 4 Hours Session
  };
  const payloadStr = JSON.stringify(payload);
  const payloadB64 = Buffer.from(payloadStr).toString('base64url');
  
  const hmac = crypto.createHmac('sha256', SESSION_SECRET);
  hmac.update(payloadB64);
  const signature = hmac.digest('base64url');
  
  return `${payloadB64}.${signature}`;
}

function verifySessionToken(tokenString: string | undefined): string | null {
  if (!tokenString) return null;
  const parts = tokenString.split('.');
  if (parts.length !== 2) return null;
  
  const [payloadB64, signature] = parts;
  
  const hmac = crypto.createHmac('sha256', SESSION_SECRET);
  hmac.update(payloadB64);
  const expectedSignature = hmac.digest('base64url');
  
  if (signature !== expectedSignature) return null;
  
  try {
    const payloadStr = Buffer.from(payloadB64, 'base64url').toString('utf8');
    const payload = JSON.parse(payloadStr);
    
    if (payload.exp < Date.now()) {
      return null; // Expired
    }
    
    return payload.username;
  } catch {
    return null;
  }
}

// Authentication middleware
function adminAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'NÃ£o autorizado: Token de sessÃ£o nÃ£o preenchido.' });
  }
  
  const token = authHeader.substring(7);
  const username = verifySessionToken(token);
  
  if (!username) {
    return res.status(401).json({ error: 'Sessão administrativa expirada ou inválida.' });
  }
  
  // Attach user to context
  (req as any).adminUser = username;
  next();
}

async function startServer() {
  // Setup database structure & directories on server bootup
  await initializeDatabase();

  // --- PUBLIC ENDPOINTS ---

  // Get Sweepstakes State
  app.get('/api/state', async (req, res) => {
    try {
      const state = await getSweepstakesState();
      res.json(state);
    } catch (e: any) {
      res.status(500).json({ error: 'Falha ao buscar estado do sorteio' });
    }
  });

  // Submit entry registration
  app.post('/api/register', async (req, res) => {
    try {
      const { name, cpf, whatsapp, email, birthDate, city, state, termsAccepted, lgpdConsent } = req.body;
      const ipAddress = getClientIp(req);
      const finalBirthDate = birthDate || '2000-01-01';

      // Backend security validations
      if (!name || name.trim().length < 3) {
        return res.status(400).json({ error: 'O nome completo deve conter pelo menos 3 caracteres.' });
      }
      if (!cpf || cpf.replace(/\D/g, '').length !== 11) {
        return res.status(400).json({ error: 'CPF deve conter exatamente 11 dígitos.' });
      }
      if (!whatsapp || whatsapp.replace(/\D/g, '').length < 10) {
        return res.status(400).json({ error: 'Número de WhatsApp incompleto.' });
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Formato de e-mail inválido.' });
      }
      if (!finalBirthDate || !/^\d{4}-\d{2}-\d{2}$/.test(finalBirthDate)) {
        return res.status(400).json({ error: 'Data de nascimento inválida. Use YYYY-MM-DD.' });
      }
      if (!city || city.trim().length < 2) {
        return res.status(400).json({ error: 'Preencha o campo de cidade corretamente.' });
      }
      if (!state || state.trim().length !== 2) {
        return res.status(400).json({ error: 'Selecione ou preencha o estado com 2 sigla (EX: SP).' });
      }
      if (!termsAccepted) {
        return res.status(400).json({ error: 'Você deve aceitar os termos e condições para participar.' });
      }
      if (!lgpdConsent) {
        return res.status(400).json({ error: 'O consentimento de dados (LGPD) é obrigatório.' });
      }

      // Check age limit (must be 18+ for sweepstakes generally)
      const dob = new Date(finalBirthDate);
      const today = new Date();
      let age = today.getFullYear() - dob.getFullYear();
      const m = today.getMonth() - dob.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
        age--;
      }
      if (age < 18) {
        return res.status(400).json({ error: 'Apenas maiores de 18 anos podem participar desta promoção.' });
      }

      // Add to secure DB (also performs duplicate checks)
      const participant = await addParticipant({
        name,
        cpf,
        whatsapp,
        email,
        birthDate: finalBirthDate,
        city,
        state,
        ipAddress
      });

      res.status(201).json({
        success: true,
        message: 'Inscrição realizada com sucesso!',
        participant
      });

    } catch (error: any) {
      console.warn('Registration attempt failed:', error.message);
      res.status(400).json({ error: error.message });
    }
  });

  // --- PROTECTED ADMINISTRATIVE ENDPOINTS ---

  // Admin login endpoint
  app.post('/api/admin/login', async (req, res) => {
    try {
      const { username, password } = req.body;
      const ip = getClientIp(req);
      
      const success = await verifyAdminLogin(username || '', password || '');
      
      if (!success) {
        await logAdminAction('AUTH_FAILED', username || 'unknown', ip, `Tentativa falha de login administrativo com usuário: ${username}`);
        return res.status(401).json({ error: 'Usuário ou senha administrativa inválidos.' });
      }
      
      // Create session web token
      const token = generateSessionToken(username);
      await logAdminAction('AUTH_SUCCESS', username, ip, 'Autenticou-se com sucesso no painel.');
      
      res.json({
        success: true,
        token,
        admin: { username, role: 'admin' }
      });
      
    } catch (e: any) {
      res.status(500).json({ error: 'Erro no servidor durante login' });
    }
  });

  // Fetch administrator statistics
  app.get('/api/admin/stats', adminAuth, async (req, res) => {
    try {
      const ip = getClientIp(req);
      const user = (req as any).adminUser;
      
      const participants = await getParticipants(user, ip);
      
      const totalParticipants = participants.length;
      
      // Calculate registrations today
      const startOfToday = new Date();
      startOfToday.setHours(0,0,0,0);
      const totalToday = participants.filter(p => new Date(p.createdAt) >= startOfToday).length;
      
      // Common States distribution
      const statesMap: { [key: string]: number } = {};
      participants.forEach(p => {
        const s = p.state.toUpperCase();
        statesMap[s] = (statesMap[s] || 0) + 1;
      });
      const mostCommonStates = Object.entries(statesMap)
        .map(([state, count]) => ({ state, count }))
        .sort((a,b) => b.count - a.count)
        .slice(0, 5);
        
      // Age group ranges
      const ageDistribution = [
        { range: '18-24 anos', count: 0 },
        { range: '25-34 anos', count: 0 },
        { range: '35-44 anos', count: 0 },
        { range: '45-54 anos', count: 0 },
        { range: '55+ anos', count: 0 }
      ];
      
      participants.forEach(p => {
        const dob = new Date(p.birthDate);
        const today = new Date();
        let age = today.getFullYear() - dob.getFullYear();
        const m = today.getMonth() - dob.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
          age--;
        }
        
        if (age >= 18 && age <= 24) ageDistribution[0].count++;
        else if (age >= 25 && age <= 34) ageDistribution[1].count++;
        else if (age >= 35 && age <= 44) ageDistribution[2].count++;
        else if (age >= 45 && age <= 54) ageDistribution[1].count++;
        else ageDistribution[4].count++;
      });

      res.json({
        totalParticipants,
        totalToday,
        mostCommonStates,
        ageDistribution
      });

    } catch (e: any) {
      res.status(500).json({ error: 'Falha ao processar estatísticas' });
    }
  });

  // Fetch full list of decrypted participants (Search included)
  app.get('/api/admin/participants', adminAuth, async (req, res) => {
    try {
      const ip = getClientIp(req);
      const user = (req as any).adminUser;
      const search = (req.query.search as string || '').toLowerCase().trim();
      
      const list = await getParticipants(user, ip);
      
      let filtered = list;
      if (search) {
        filtered = list.filter(p => 
          p.name.toLowerCase().includes(search) ||
          p.whatsapp.includes(search) ||
          p.email.toLowerCase().includes(search) ||
          p.cpfMasked.includes(search) ||
          p.ticketNumber.includes(search) ||
          p.city.toLowerCase().includes(search) ||
          p.state.toLowerCase().includes(search)
        );
      }
      
      res.json(filtered);
    } catch (e: any) {
      res.status(500).json({ error: 'Erro ao listar participantes' });
    }
  });

  // Fetch activity audit log
  app.get('/api/admin/logs', adminAuth, async (req, res) => {
    try {
      const ip = getClientIp(req);
      const user = (req as any).adminUser;
      
      const logs = await getAdminLogs(user, ip);
      res.json(logs.reverse()); // latest first
    } catch (e: any) {
      res.status(500).json({ error: 'Erro ao buscar logs de auditoria' });
    }
  });

  // Trigger sweepstakes winner
  app.post('/api/admin/draw', adminAuth, async (req, res) => {
    try {
      const ip = getClientIp(req);
      const user = (req as any).adminUser;
      
      const winner = await drawSweepstakesWinner(user, ip);
      res.json({ success: true, winner });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Reset sweepstakes state
  app.post('/api/admin/reset', adminAuth, async (req, res) => {
    try {
      const ip = getClientIp(req);
      const user = (req as any).adminUser;
      
      const state = await resetSweepstakes(user, ip);
      res.json({ success: true, state });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Serve static UI / Dev setup
  if (process.env.NODE_ENV !== "production") {
    // Vite middleware for lightning fast development feedback loop
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Fullstack Server] rodando na porta ${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Fatal Server Boot Error:', err);
});
