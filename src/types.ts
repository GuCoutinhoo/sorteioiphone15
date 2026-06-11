/**
 * Types definition for the Sweepstakes (Sorteio) iPhone 15 Pro Max application.
 */

export interface Participant {
  id: string;
  name: string;
  cpfMasked: string; // e.g. "123.***.***-45" for secure display
  cpfHash: string;   // SHA-256 for duplicate check
  whatsapp: string;  // e.g. "(11) 99999-9999"
  email: string;     // e.g. "user@example.com"
  emailMasked: string; // e.g. "g***@gmail.com"
  birthDate: string; // YYYY-MM-DD
  city: string;
  state: string;
  ticketNumber: string; // e.g. "418302"
  createdAt: string;
  ipAddress: string;
}

export interface AdminActionLog {
  id: string;
  timestamp: string;
  action: string;      // e.g. "AUTH_LOGIN", "EXPORT_CSV", "DRAW_WINNER", "SEARCH_PARTICIPANTS"
  adminUser: string;   // e.g. "admin"
  ipAddress: string;
  details: string;     // Contextual info
}

export interface SweepstakesState {
  status: 'open' | 'drawn';
  drawDate: string; // ISO string 
  winner: Participant | null;
  totalParticipants: number;
}

export interface AdminStats {
  totalParticipants: number;
  totalToday: number;
  mostCommonStates: { state: string; count: number }[];
  ageDistribution: { range: string; count: number }[];
}
