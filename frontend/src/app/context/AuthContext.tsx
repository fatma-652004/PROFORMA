import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

/* ─────────────────────────────────────────────
   TYPES
───────────────────────────────────────────── */
export type UserRole = '1' | '2' | '3' | '4';

export interface User {
  id: string;
  role: UserRole;
  email: string;
  name?: string;
}


// Shape returned by POST /api/auth/login
interface LoginApiResponse {
  access_token: string;
  token_type: string;
  id_emp: string;
  role_emp: UserRole;
  email_emp: string;
}

// Shape returned by GET /employee/verify/{id_emp}
interface VerifyIdApiResponse {
  id_emp: string;
  name_emp: string;
  role_emp: UserRole;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  /** Step 1 of signup: verify employee ID exists and has no account yet */
  verifyEmployeeId: (id: string) => Promise<VerifyIdApiResponse>;
  /** Step 2 of signup: check email not taken, then create account */
  register: (payload: { id: string; name: string; email: string; password: string }) => Promise<void>;
  /** Login: fetch JWT, decode role, store in context */
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  hasAccess: (feature: Feature) => boolean;
}

type Feature =  'f004' | 'f008' | 'f001' | 'all_trainings' | 'dashboards' | 'manage_trainings' | 'manage_forms' | 'manage_employees'


/* ─────────────────────────────────────────────
   API BASE URL — change once here
───────────────────────────────────────────── */
export const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';
/* ─────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────── */
const TOKEN_KEY = 'amine_jwt';

function saveToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function loadToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

/** Decode the JWT payload without verifying the signature (client-side only). */
function decodeJwt(token: string): Record<string, unknown> {
  try {
    const payload = token.split('.')[1];
    return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
  } 
  catch {
    return {};
  }
}

/* ─────────────────────────────────────────────
   CONTEXT
───────────────────────────────────────────── */
const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Restore session from localStorage on first render
  const [token, setToken] = useState<string | null>(loadToken);
  const [user, setUser] = useState<User | null>(() => {
    const t = loadToken();
    if (!t) return null;
    const payload = decodeJwt(t);
    return {
      id:    String(payload.id_emp ?? payload.id ?? ''),
      role:  (payload.role as UserRole) ?? '1',
      email: String(payload.email ?? ''),
    };
  });

  /* ── VERIFY EMPLOYEE ID ─────────────────────
     GET /api/employees/verify/{id}
     Returns: { id, name, has_account }
     Throws:  Error('NOT_FOUND') if 404
              Error('ALREADY_HAS_ACCOUNT') if has_account === true
  ─────────────────────────────────────────── */
  const verifyEmployeeId = useCallback(async (id: string): Promise<VerifyIdApiResponse> => {
    const res = await fetch(`${API}/employee/verify/${encodeURIComponent(id)}`);

    if (res.status === 404) throw new Error('NOT_FOUND');
    if (res.status === 409) throw new Error('ALREADY_HAS_ACCOUNT');
    if (!res.ok) throw new Error('SERVER_ERROR');

    const data: VerifyIdApiResponse = await res.json();
    return data;
  }, []);

  /* ── REGISTER ───────────────────────────────
     Step 2a: POST /api/auth/check-email   { email }
              → 409 if already taken
     Step 2b: POST /api/auth/register      { id, email, password }
              → 201 on success
     Throws:  Error('EMAIL_TAKEN')
              Error('SERVER_ERROR')
  ─────────────────────────────────────────── */
  const register = useCallback(async (payload: { id: string; name: string; email: string; password: string }) => {
    // 1. Check email availability
    const emailCheck = await fetch(
      `${API}/employee/check-email/${encodeURIComponent(payload.email)}`
    );

    if (!emailCheck.ok) throw new Error('SERVER_ERROR');

    const result = await emailCheck.json();
    if (result === true) throw new Error('EMAIL_TAKEN');

    // 2. Create the account
    const registerRes = await fetch(`${API}/employee/`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        id_emp: payload.id,
        email_emp: payload.email,
        password: payload.password,
      }),
    });

    if (!registerRes.ok) throw new Error('SERVER_ERROR');
  }, []);

  /* ── LOGIN ──────────────────────────────────
     POST /api/auth/login   { email, password }
     Returns: { token, id_emp, role, email, name? }
     Stores JWT in localStorage and user in context.
     Throws:  Error('INVALID_CREDENTIALS') on 401
              Error('SERVER_ERROR') otherwise
  ─────────────────────────────────────────── */
  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch(`${API}/employee/login`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email_emp: email, password }),
    });

    if (res.status === 401) throw new Error('INVALID_CREDENTIALS');
    if (!res.ok)            throw new Error('SERVER_ERROR');

    const data: LoginApiResponse = await res.json();

    saveToken(data.access_token);
    setToken(data.access_token);
    setUser({
      id:    data.id_emp,
      role:  data.role_emp,
      email: data.email_emp,
    });
  }, []);

  /* ── LOGOUT ─────────────────────────────── */
  const logout = useCallback(() => {
    clearToken();
    setToken(null);
    setUser(null);
  }, []);

  /* ── ACCESS CONTROL ─────────────────────── */
  const hasAccess = useCallback((feature: Feature): boolean => {
    if (!user) return false;

    switch (feature) {
      case 'f004':
        return true; // all roles

      case 'f008':
      return ['2', '3', '4'].includes(user.role);

      case 'f001':
        return ['2', '3', '4'].includes(user.role);

      case 'all_trainings':
        return ['3', '4'].includes(user.role);

      case 'dashboards':
        return ['3', '4'].includes(user.role);

      case 'manage_trainings':
        return ['3', '4'].includes(user.role);

      case 'manage_forms':
        return ['4'].includes(user.role);

      case 'manage_employees':
        return user.role === '4';

      default:
        return false;
    }
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, token, verifyEmployeeId, register, login, logout, hasAccess }}>
      {children}
    </AuthContext.Provider>
  );
}

/* ─────────────────────────────────────────────
   HOOKS
───────────────────────────────────────────── */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

/* ─────────────────────────────────────────────
   UTILS
───────────────────────────────────────────── */
export function getRoleLabel(role: UserRole): string {
  const labels: Record<UserRole, string> = {
    '1': 'Participant',
    '2': 'Directeur',
    '3': 'Équipe Gestion Formulaires',
    '4': 'Chef RH',
  };
  return labels[role] ?? role;
}