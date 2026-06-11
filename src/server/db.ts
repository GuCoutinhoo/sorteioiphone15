import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { Participant, AdminActionLog, SweepstakesState } from '../types.js';

// Encryption config
const ENCRYPTION_ALGORITHM = 'aes-256-gcm';
// In a production server, this key would be loaded from process.env.DB_ENCRYPTION_KEY
// We set a fallback static key so that it persists safely and compiles cleanly
const ENCRYPTION_KEY = crypto.scryptSync(process.env.GEMINI_API_KEY || 'sorteio-secret-key-salt', 'salt-string', 32);

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'database.json');

// Interface for actual stored database on disk (simplified and fully visible in plain text format)
interface EncryptedParticipant {
  id: string;
  name: string;
  cpf: string;
  whatsapp: string;
  email: string;
  birthDate: string; // YYYY-MM-DD
  city: string;
  state: string;
  ticketNumber: string;
  createdAt: string;
  ipAddress: string;

  // Let's also leave optional keys for decrypting any existing database rows
  nameEncrypted?: string;
  nameIv?: string;
  nameAuthTag?: string;
  cpfEncrypted?: string;
  cpfIv?: string;
  cpfAuthTag?: string;
  cpfMasked?: string;
  cpfHash?: string;
  whatsappEncrypted?: string;
  whatsappIv?: string;
  whatsappAuthTag?: string;
  emailEncrypted?: string;
  emailIv?: string;
  emailAuthTag?: string;
  emailMasked?: string;
  emailHash?: string;
}

interface DatabaseStructure {
  participants: EncryptedParticipant[];
  logs: AdminActionLog[];
  state: SweepstakesState;
  adminCredentials: {
    username: string;
    passwordHash: string; // Scrypt hashed
    salt: string;
  };
}

// Ensure the data directory and database file exist with initial state
export async function initializeDatabase() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    
    try {
      await fs.access(DB_FILE);
    } catch {
      // Create initial DB structure
      const adminSalt = crypto.randomBytes(16).toString('hex');
      const adminPasswordHash = hashPassword('iphone15admin', adminSalt);

      const initialDB: DatabaseStructure = {
        participants: [],
        logs: [
          {
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            action: 'SYSTEM_INIT',
            adminUser: 'SYSTEM',
            ipAddress: '127.0.0.1',
            details: 'Banco de dados criptografado inicializado com administrador padrÃ£o.'
          }
        ],
        state: {
          status: 'open',
          drawDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days from now
          winner: null,
          totalParticipants: 0
        },
        adminCredentials: {
          username: 'admin',
          passwordHash: adminPasswordHash,
          salt: adminSalt
        }
      };
      
      await fs.writeFile(DB_FILE, JSON.stringify(initialDB, null, 2), 'utf-8');
      console.log('Database initialized successfully at:', DB_FILE);
    }
  } catch (error) {
    console.error('Error initializing database:', error);
  }
}

// Dynamic Helpers
function encrypt(text: string): { encrypted: string; iv: string; authTag: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ENCRYPTION_ALGORITHM, ENCRYPTION_KEY, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return {
    encrypted,
    iv: iv.toString('hex'),
    authTag
  };
}

function decrypt(encryptedText: string, ivHex: string, authTagHex: string): string {
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const decipher = crypto.createDecipheriv(ENCRYPTION_ALGORITHM, ENCRYPTION_KEY, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

export function hashString(value: string): string {
  return crypto.createHash('sha256').update(value.trim()).digest('hex');
}

// CPF Checksum Validation Algorithm
export function validateCPF(cpf: string): boolean {
  const cleanCPF = cpf.replace(/\D/g, '');
  if (cleanCPF.length !== 11) return false;
  
  // Reject known block CPF sequences
  if (/^(\d)\1{10}$/.test(cleanCPF)) return false;
  
  let sum = 0;
  let remainder;
  
  for (let i = 1; i <= 9; i++) {
    sum += parseInt(cleanCPF.substring(i - 1, i)) * (11 - i);
  }
  
  remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(cleanCPF.substring(9, 10))) return false;
  
  sum = 0;
  for (let i = 1; i <= 10; i++) {
    sum += parseInt(cleanCPF.substring(i - 1, i)) * (12 - i);
  }
  
  remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(cleanCPF.substring(10, 11))) return false;
  
  return true;
}

// SQL-Injection & XSS Protection: Sanitation helper
export function sanitizeHTML(str: string): string {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

// Database helper functions
async function readDB(): Promise<DatabaseStructure> {
  const content = await fs.readFile(DB_FILE, 'utf-8');
  const db: DatabaseStructure = JSON.parse(content);
  
  let needsRewrite = false;
  if (db.participants && db.participants.length > 0) {
    db.participants = db.participants.map(p => {
      // If the participant was stored using encrypted keys, decrypt them and convert to plain text style
      if (p.nameEncrypted && p.nameIv && p.nameAuthTag) {
        try {
          const decryptedName = decrypt(p.nameEncrypted, p.nameIv, p.nameAuthTag);
          const decryptedCPF = decrypt(p.cpfEncrypted!, p.cpfIv!, p.cpfAuthTag!);
          const decryptedWhatsapp = decrypt(p.whatsappEncrypted!, p.whatsappIv!, p.whatsappAuthTag!);
          const decryptedEmail = decrypt(p.emailEncrypted!, p.emailIv!, p.emailAuthTag!);
          
          needsRewrite = true;
          
          // Return as clear unencrypted object
          return {
            id: p.id,
            name: decryptedName,
            cpf: decryptedCPF,
            whatsapp: decryptedWhatsapp,
            email: decryptedEmail,
            birthDate: p.birthDate,
            city: p.city,
            state: p.state,
            ticketNumber: p.ticketNumber,
            createdAt: p.createdAt,
            ipAddress: p.ipAddress
          };
        } catch (err) {
          console.error('Error auto-migrating/decrypting participant standard record:', err);
        }
      }
      return p;
    });
  }
  
  if (needsRewrite) {
    // Save the simplified plain-text structure back directly to disk
    const tempPath = `${DB_FILE}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(db, null, 2), 'utf-8');
    await fs.rename(tempPath, DB_FILE);
  }
  
  return db;
}

async function writeDB(data: DatabaseStructure): Promise<void> {
  // Write securely using atomic replacement
  const tempPath = `${DB_FILE}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  await fs.rename(tempPath, DB_FILE);
}

// Masking helpers for display (disabled - returns original values uncensored)
function maskCPF(cpf: string): string {
  return cpf;
}

function maskEmail(email: string): string {
  return email;
}

// --- Public database functions ---

export async function addParticipant(data: {
  name: string;
  cpf: string;
  whatsapp: string;
  email: string;
  birthDate: string;
  city: string;
  state: string;
  ipAddress: string;
}): Promise<Participant> {
  const db = await readDB();
  
  // Validation checks
  const sanitizedName = sanitizeHTML(data.name.trim());
  const sanitizedEmail = data.email.trim().toLowerCase();
  const sanitizedWhatsapp = data.whatsapp.replace(/\D/g, '');
  const cleanCPF = data.cpf.replace(/\D/g, '');
  
  if (!validateCPF(cleanCPF)) {
    throw new Error('CPF invÃ¡lido. Verifique o dÃ­gito verificador.');
  }
  
  // SHA-256 inputs for unique duplicate lookup
  const cpfHash = hashString(cleanCPF);
  const emailHash = hashString(sanitizedEmail);
  
  // Detect duplicate CPF (checking both plain-text and encrypted records for robust compatibility)
  const existsCPF = db.participants.some(p => {
    if (p.cpf) {
      return p.cpf.replace(/\D/g, '') === cleanCPF;
    }
    return p.cpfHash === cpfHash;
  });
  if (existsCPF) {
    throw new Error('Este CPF já está cadastrado no sorteio.');
  }

  // Detect duplicate Email (checking both plain-text and encrypted records)
  const existsEmail = db.participants.some(p => {
    if (p.email) {
      return p.email.trim().toLowerCase() === sanitizedEmail;
    }
    return p.emailHash === emailHash;
  });
  if (existsEmail) {
    throw new Error('Este endereço de e-mail já está cadastrado.');
  }

  // Generate unique randomized Ticket Number (6-digit)
  let ticketNumber = '';
  let ticketAttempts = 0;
  while (true) {
    const randomNum = Math.floor(100000 + Math.random() * 900000).toString();
    const isTaken = db.participants.some(p => p.ticketNumber === randomNum);
    if (!isTaken || ticketAttempts > 100) {
      ticketNumber = randomNum;
      break;
    }
    ticketAttempts++;
  }

  const maskedCpf = maskCPF(data.cpf);
  const maskedEmail = maskEmail(sanitizedEmail);

  // Store variables visually clean and completely unencrypted
  const newEncParticipant: EncryptedParticipant = {
    id: crypto.randomUUID(),
    name: sanitizedName,
    cpf: data.cpf,
    whatsapp: data.whatsapp,
    email: sanitizedEmail,
    birthDate: data.birthDate,
    city: sanitizeHTML(data.city.trim()),
    state: sanitizeHTML(data.state.trim().toUpperCase()),
    ticketNumber,
    createdAt: new Date().toISOString(),
    ipAddress: data.ipAddress
  };

  db.participants.push(newEncParticipant);
  db.state.totalParticipants = db.participants.length;
  
  await writeDB(db);

  // Return unencrypted version for display to user on the confirmation step
  return {
    id: newEncParticipant.id,
    name: sanitizedName,
    cpfMasked: maskedCpf,
    cpfHash: cpfHash,
    whatsapp: data.whatsapp,
    email: sanitizedEmail,
    emailMasked: maskedEmail,
    birthDate: data.birthDate,
    city: newEncParticipant.city,
    state: newEncParticipant.state,
    ticketNumber,
    createdAt: newEncParticipant.createdAt,
    ipAddress: data.ipAddress
  };
}

// Get the unmasked participant details for Admin Panel (decrypting fields)
export async function getParticipants(adminUser: string, ipAddress: string): Promise<Participant[]> {
  const db = await readDB();
  
  // Log administrative access
  await logAdminAction('LIST_PARTICIPANTS', adminUser, ipAddress, 'Acessou a lista integral de cadastros.');

  return db.participants.map(p => {
    try {
      if (p.name !== undefined) {
        return {
          id: p.id,
          name: p.name,
          cpfMasked: p.cpf,
          cpfHash: p.cpfHash || hashString(p.cpf.replace(/\D/g, '')),
          whatsapp: p.whatsapp,
          email: p.email,
          emailMasked: p.email,
          birthDate: p.birthDate,
          city: p.city,
          state: p.state,
          ticketNumber: p.ticketNumber,
          createdAt: p.createdAt,
          ipAddress: p.ipAddress
        };
      }
      const decryptedCPF = decrypt(p.cpfEncrypted!, p.cpfIv!, p.cpfAuthTag!);
      const decryptedEmail = decrypt(p.emailEncrypted!, p.emailIv!, p.emailAuthTag!);
      return {
        id: p.id,
        name: decrypt(p.nameEncrypted!, p.nameIv!, p.nameAuthTag!),
        cpfMasked: decryptedCPF,
        cpfHash: p.cpfHash!,
        whatsapp: decrypt(p.whatsappEncrypted!, p.whatsappIv!, p.whatsappAuthTag!),
        email: decryptedEmail,
        emailMasked: decryptedEmail,
        birthDate: p.birthDate,
        city: p.city,
        state: p.state,
        ticketNumber: p.ticketNumber,
        createdAt: p.createdAt,
        ipAddress: p.ipAddress
      };
    } catch {
      // In case of integrity failure or stale key return masked contents safely
      return {
        id: p.id,
        name: '[ERRO AO DESCRIPTOGRAFAR]',
        cpfMasked: p.cpfMasked || '[RESTRITO]',
        cpfHash: p.cpfHash || '',
        whatsapp: '[RESTRITO]',
        email: p.emailMasked || '[RESTRITO]',
        emailMasked: p.emailMasked || '[RESTRITO]',
        birthDate: p.birthDate,
        city: p.city,
        state: p.state,
        ticketNumber: p.ticketNumber,
        createdAt: p.createdAt,
        ipAddress: p.ipAddress
      };
    }
  });
}

// Get basic state
export async function getSweepstakesState(): Promise<SweepstakesState> {
  const db = await readDB();
  return db.state;
}

// Log admin action
export async function logAdminAction(action: string, adminUser: string, ipAddress: string, details: string) {
  const db = await readDB();
  db.logs.push({
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    action,
    adminUser,
    ipAddress,
    details
  });
  // Cap logs at 1000 items to keep DB size compact
  if (db.logs.length > 1000) {
    db.logs.shift();
  }
  await writeDB(db);
}

// Get administrator system logs
export async function getAdminLogs(adminUser: string, ipAddress: string): Promise<AdminActionLog[]> {
  const db = await readDB();
  await logAdminAction('VIEW_LOGS', adminUser, ipAddress, 'Visualizou a trilha de auditoria do sistema.');
  return db.logs;
}

// Secure Login verification
export async function verifyAdminLogin(username: string, passwordPlain: string): Promise<boolean> {
  const db = await readDB();
  if (db.adminCredentials.username !== username) {
    return false;
  }
  const computedHash = hashPassword(passwordPlain, db.adminCredentials.salt);
  return computedHash === db.adminCredentials.passwordHash;
}

// Automatic Random Sorteio draw helper
export async function drawSweepstakesWinner(adminUser: string, ipAddress: string): Promise<Participant | null> {
  const db = await readDB();
  
  if (db.state.status === 'drawn' && db.state.winner) {
    throw new Error('Sorteio jÃ¡ foi realizado anteriormente!');
  }
  
  if (db.participants.length === 0) {
    throw new Error('Nenhum participante cadastrado para realizar o sorteio.');
  }

  // Multi-Step Secure Random index selector
  const randomIndex = Math.floor(crypto.randomInt(0, db.participants.length));
  const chosenEncrypted = db.participants[randomIndex];

  let decryptedWinner: Participant;
  try {
    if (chosenEncrypted.name !== undefined) {
      decryptedWinner = {
        id: chosenEncrypted.id,
        name: chosenEncrypted.name,
        cpfMasked: chosenEncrypted.cpf,
        cpfHash: chosenEncrypted.cpfHash || hashString(chosenEncrypted.cpf.replace(/\D/g, '')),
        whatsapp: chosenEncrypted.whatsapp,
        email: chosenEncrypted.email,
        emailMasked: chosenEncrypted.email,
        birthDate: chosenEncrypted.birthDate,
        city: chosenEncrypted.city,
        state: chosenEncrypted.state,
        ticketNumber: chosenEncrypted.ticketNumber,
        createdAt: chosenEncrypted.createdAt,
        ipAddress: chosenEncrypted.ipAddress
      };
    } else {
      const decryptedCPF = decrypt(chosenEncrypted.cpfEncrypted!, chosenEncrypted.cpfIv!, chosenEncrypted.cpfAuthTag!);
      const decryptedEmail = decrypt(chosenEncrypted.emailEncrypted!, chosenEncrypted.emailIv!, chosenEncrypted.emailAuthTag!);
      decryptedWinner = {
        id: chosenEncrypted.id,
        name: decrypt(chosenEncrypted.nameEncrypted!, chosenEncrypted.nameIv!, chosenEncrypted.nameAuthTag!),
        cpfMasked: decryptedCPF,
        cpfHash: chosenEncrypted.cpfHash!,
        whatsapp: decrypt(chosenEncrypted.whatsappEncrypted!, chosenEncrypted.whatsappIv!, chosenEncrypted.whatsappAuthTag!),
        email: decryptedEmail,
        emailMasked: decryptedEmail,
        birthDate: chosenEncrypted.birthDate,
        city: chosenEncrypted.city,
        state: chosenEncrypted.state,
        ticketNumber: chosenEncrypted.ticketNumber,
        createdAt: chosenEncrypted.createdAt,
        ipAddress: chosenEncrypted.ipAddress
      };
    }
  } catch {
    throw new Error('Erro crítico na integridade de dados ao descriptografar o vencendor.');
  }

  db.state.status = 'drawn';
  db.state.winner = decryptedWinner;
  
  await writeDB(db);
  
  await logAdminAction(
    'DRAW_WINNER', 
    adminUser, 
    ipAddress, 
    `Sorteio automático concluído. Vencedor: ${decryptedWinner.name} (Bilhete: ${decryptedWinner.ticketNumber})`
  );

  return decryptedWinner;
}

// Cancel / Reset sweepstakes
export async function resetSweepstakes(adminUser: string, ipAddress: string): Promise<SweepstakesState> {
  const db = await readDB();
  
  db.state.status = 'open';
  db.state.winner = null;
  
  await writeDB(db);
  await logAdminAction('RESET_SWEEPSTAKES', adminUser, ipAddress, 'Sorteio reiniciado para novas participações.');
  
  return db.state;
}
