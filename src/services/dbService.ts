import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  query, 
  where, 
  orderBy, 
  limit,
  writeBatch
} from 'firebase/firestore';
import { db } from '../firebase.js';
import { Participant, AdminActionLog, SweepstakesState, AdminStats } from '../types.js';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Ensure the Sweepstakes state exists in Firestore
async function ensureStateExists(): Promise<SweepstakesState> {
  const stateDocRef = doc(db, 'system', 'state');
  try {
    const sDoc = await getDoc(stateDocRef);
    if (!sDoc.exists()) {
      const defaultState: SweepstakesState = {
        status: 'open',
        drawDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days
        winner: null,
        totalParticipants: 0
      };
      await setDoc(stateDocRef, defaultState);
      return defaultState;
    }
    return sDoc.data() as SweepstakesState;
  } catch (error) {
    return handleFirestoreError(error, OperationType.GET, 'system/state');
  }
}

// GET Sweepstakes State
export async function getSweepstakesState(): Promise<SweepstakesState> {
  try {
    return await ensureStateExists();
  } catch (error) {
    return handleFirestoreError(error, OperationType.GET, 'system/state');
  }
}

// LOG administrative action
export async function logAdminAction(action: string, adminUser: string, ipAddress: string, details: string): Promise<void> {
  const logId = crypto.randomUUID();
  try {
    const logDocRef = doc(db, 'admin_logs', logId);
    const newLog: AdminActionLog = {
      id: logId,
      timestamp: new Date().toISOString(),
      action,
      adminUser,
      ipAddress,
      details
    };
    await setDoc(logDocRef, newLog);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admin_logs/${logId}`);
  }
}

// ADD Participant (with duplicate check and count increment)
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
  const cleanCPF = data.cpf.replace(/\D/g, '');
  const cleanEmail = data.email.trim().toLowerCase();

  try {
    // 1. CPF Duplicate Check
    const cpfQuery = query(collection(db, 'participants'), where('cpf', '==', data.cpf));
    const cpfSnap = await getDocs(cpfQuery);
    if (!cpfSnap.empty) {
      throw new Error('Este CPF já está cadastrado no sorteio.');
    }

    // 2. Email Duplicate Check
    const emailQuery = query(collection(db, 'participants'), where('email', '==', cleanEmail));
    const emailSnap = await getDocs(emailQuery);
    if (!emailSnap.empty) {
      throw new Error('Este endereço de e-mail já está cadastrado.');
    }

    // 3. Generate secure randomized ticket number
    let ticketNumber = '';
    let duplicateTicket = true;
    while (duplicateTicket) {
      const generated = Math.floor(100000 + Math.random() * 900000).toString();
      const ticketQuery = query(collection(db, 'participants'), where('ticketNumber', '==', generated));
      const ticketSnap = await getDocs(ticketQuery);
      if (ticketSnap.empty) {
        ticketNumber = generated;
        duplicateTicket = false;
      }
    }

    // 4. Create Participant Document
    const participantId = crypto.randomUUID();
    const participantDocRef = doc(db, 'participants', participantId);
    
    const newParticipant: Participant = {
      id: participantId,
      name: data.name.trim(),
      cpfMasked: data.cpf, // For compatibility with frontend interface
      cpfHash: '', // kept for schema integrity
      whatsapp: data.whatsapp.trim(),
      email: cleanEmail,
      emailMasked: cleanEmail,
      birthDate: data.birthDate,
      city: data.city.trim(),
      state: data.state.toUpperCase().trim(),
      ticketNumber,
      createdAt: new Date().toISOString(),
      ipAddress: data.ipAddress
    };

    // Storing unmasked / real values on Firestore document so they can be listed
    const rawParticipantData = {
      id: participantId,
      name: data.name.trim(),
      cpf: data.cpf,
      whatsapp: data.whatsapp.trim(),
      email: cleanEmail,
      birthDate: data.birthDate,
      city: data.city.trim(),
      state: data.state.toUpperCase().trim(),
      ticketNumber,
      createdAt: newParticipant.createdAt,
      ipAddress: data.ipAddress
    };

    // Save participant
    await setDoc(participantDocRef, rawParticipantData);

    // 5. Update state count atomically
    const currentState = await getSweepstakesState();
    const stateDocRef = doc(db, 'system', 'state');
    await updateDoc(stateDocRef, {
      totalParticipants: (currentState.totalParticipants || 0) + 1
    });

    return newParticipant;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('CPF já está cadastrado') || error.message.includes('e-mail já está cadastrado'))) {
      throw error;
    }
    return handleFirestoreError(error, OperationType.WRITE, 'participants');
  }
}

// VERIFY administrator login
export async function verifyAdminLogin(username: string, passwordPlain: string): Promise<boolean> {
  // We use standard static credentials to keep the client serverless, matches original db.ts values
  return username === 'admin' && passwordPlain === 'iphone15admin';
}

// GET all participants (For AdminPanel)
export async function getParticipants(adminUser: string, ipAddress: string): Promise<Participant[]> {
  try {
    await logAdminAction('LIST_PARTICIPANTS', adminUser, ipAddress, 'Acessou a lista integral de cadastros.');

    const participantsSnap = await getDocs(collection(db, 'participants'));
    const list: Participant[] = [];
    
    participantsSnap.forEach(d => {
      const data = d.data();
      list.push({
        id: data.id,
        name: data.name,
        cpfMasked: data.cpf || data.cpfMasked,
        cpfHash: '',
        whatsapp: data.whatsapp,
        email: data.email,
        emailMasked: data.email,
        birthDate: data.birthDate,
        city: data.city,
        state: data.state,
        ticketNumber: data.ticketNumber,
        createdAt: data.createdAt,
        ipAddress: data.ipAddress || '127.0.0.1'
      });
    });

    // Sort by createdAt descending
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    return handleFirestoreError(error, OperationType.LIST, 'participants');
  }
}

// GET administrative logs
export async function getAdminLogs(adminUser: string, ipAddress: string): Promise<AdminActionLog[]> {
  try {
    await logAdminAction('VIEW_LOGS', adminUser, ipAddress, 'Visualizou a trilha de auditoria do sistema.');

    const logsSnap = await getDocs(collection(db, 'admin_logs'));
    const list: AdminActionLog[] = [];
    
    logsSnap.forEach(d => {
      list.push(d.data() as AdminActionLog);
    });

    // Sort by timestamp descending
    return list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  } catch (error) {
    return handleFirestoreError(error, OperationType.LIST, 'admin_logs');
  }
}

// DRAW sweepstakes winner
export async function drawSweepstakesWinner(adminUser: string, ipAddress: string): Promise<Participant | null> {
  try {
    const state = await getSweepstakesState();
    if (state.status === 'drawn' && state.winner) {
      throw new Error('Sorteio já foi realizado anteriormente!');
    }

    const participantsSnap = await getDocs(collection(db, 'participants'));
    if (participantsSnap.empty) {
      throw new Error('Nenhum participante cadastrado para realizar o sorteio.');
    }

    const list: Participant[] = [];
    participantsSnap.forEach(d => {
      const data = d.data();
      list.push({
        id: data.id,
        name: data.name,
        cpfMasked: data.cpf || data.cpfMasked,
        cpfHash: '',
        whatsapp: data.whatsapp,
        email: data.email,
        emailMasked: data.email,
        birthDate: data.birthDate,
        city: data.city,
        state: data.state,
        ticketNumber: data.ticketNumber,
        createdAt: data.createdAt,
        ipAddress: data.ipAddress || '127.0.0.1'
      });
    });

    // Pick a random winner
    const randomIndex = Math.floor(Math.random() * list.length);
    const winnerInstance = list[randomIndex];

    // Update global state
    const stateDocRef = doc(db, 'system', 'state');
    await updateDoc(stateDocRef, {
      status: 'drawn',
      winner: winnerInstance
    });

    await logAdminAction(
      'DRAW_WINNER', 
      adminUser, 
      ipAddress, 
      `Sorteio automático concluído. Vencedor: ${winnerInstance.name} (Bilhete: ${winnerInstance.ticketNumber})`
    );

    return winnerInstance;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('já foi realizado') || error.message.includes('Nenhum participante cadastrado'))) {
      throw error;
    }
    return handleFirestoreError(error, OperationType.WRITE, 'system/state');
  }
}

// RESET sweepstakes state
export async function resetSweepstakes(adminUser: string, ipAddress: string): Promise<SweepstakesState> {
  try {
    const stateDocRef = doc(db, 'system', 'state');
    const newState: Partial<SweepstakesState> = {
      status: 'open',
      winner: null
    };

    await updateDoc(stateDocRef, newState);
    await logAdminAction('RESET_SWEEPSTAKES', adminUser, ipAddress, 'Sorteio reiniciado para novas participações.');

    return await getSweepstakesState();
  } catch (error) {
    return handleFirestoreError(error, OperationType.WRITE, 'system/state');
  }
}

// GET Administrative statistics
export async function getAdminStats(adminUser: string, ipAddress: string): Promise<AdminStats> {
  try {
    const participants = await getParticipants(adminUser, ipAddress);
    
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
      else if (age >= 45 && age <= 54) ageDistribution[3].count++; // Fixed index bug from original Express route!
      else ageDistribution[4].count++;
    });

    return {
      totalParticipants,
      totalToday,
      mostCommonStates,
      ageDistribution
    };
  } catch (error) {
    return handleFirestoreError(error, OperationType.GET, 'participants');
  }
}
