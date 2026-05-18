import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

/* ─────────────────────────────────────────────
   BRAND
───────────────────────────────────────────── */
const B = {
  red:      '#CC1719',
  redHover: '#e8191c',
  yellow:   '#F5D200',
  white:    '#FFFFFF',
  gray100:  '#F2F2F2',
  gray200:  '#E4E4E4',
  gray400:  '#AAAAAA',
  gray600:  '#666666',
  gray800:  '#333333',
  black:    '#111111',
};

/* ─────────────────────────────────────────────
   TYPES
───────────────────────────────────────────── */
type Step = 'verify' | 'create' | 'success';

interface VerifiedEmployee {
  id: string;
  name: string;
}

/* ─────────────────────────────────────────────
   LOGO
───────────────────────────────────────────── */
function AmineLogo({ width = 120 }: { width?: number }) {
  const h = Math.round(width * 0.375);
  return (
    <svg width={width} height={h} viewBox="0 0 300 113" xmlns="http://www.w3.org/2000/svg">
      <rect width="300" height="88" fill="#CC1719" rx="2" />
      <rect width="36"  height="88" fill="#F5D200" rx="2" />
      <text x="42" y="72" fontFamily="'DM Sans',sans-serif" fontWeight="600"
        fontSize="70" fill="#FFFFFF" fontStyle="italic">AMINE</text>
      <text x="262" y="20" fontFamily="'DM Sans',sans-serif" fontWeight="400"
        fontSize="17" fill="#FFFFFF">®</text>
      <rect y="88" width="300" height="25" fill="#111111" />
      <text x="150" y="105" fontFamily="'DM Sans',sans-serif" fontWeight="300"
        fontSize="11" fill="#FFFFFF" textAnchor="middle" letterSpacing="5">LA FORCE DU PNEU</text>
    </svg>
  );
}

/* ─────────────────────────────────────────────
   FIELD
───────────────────────────────────────────── */
interface FieldProps {
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string;
  onEnter?: () => void;
  autoFocus?: boolean;
}

function Field({ label, type = 'text', value, onChange, placeholder, error, onEnter, autoFocus }: FieldProps) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <div style={{ marginBottom: 18 }}>
      <label style={{ display: 'block', marginBottom: 6, fontSize: 12, fontWeight: 500, color: B.gray600 }}>
        {label}
      </label>
      <div style={{ position: 'relative' }}>
        <input
          autoFocus={autoFocus}
          type={isPassword ? (visible ? 'text' : 'password') : type}
          value={value}
          onChange={e => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={e => e.key === 'Enter' && onEnter?.()}
          placeholder={placeholder}
          style={{
            width: '100%',
            padding: isPassword ? '11px 80px 11px 14px' : '11px 14px',
            border: `1.5px solid ${error ? B.red : focused ? B.red : B.gray200}`,
            borderRadius: 6, fontSize: 14, color: B.gray800,
            background: B.white, outline: 'none', transition: 'border-color 0.2s',
            fontFamily: "'DM Sans', sans-serif",
          }}
        />
        {isPassword && (
          <button type="button" onClick={() => setVisible(v => !v)} style={{
            position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
            background: 'none', border: 'none', cursor: 'pointer',
            color: B.gray400, fontSize: 12, fontFamily: "'DM Sans', sans-serif",
          }}>
            {visible ? 'Masquer' : 'Afficher'}
          </button>
        )}
      </div>
      {error && <p style={{ marginTop: 5, fontSize: 12, color: B.red }}>{error}</p>}
    </div>
  );
}

/* ─────────────────────────────────────────────
   PRIMARY BUTTON
───────────────────────────────────────────── */
function PrimaryBtn({ label, onClick, loading }: { label: string; onClick: () => void; loading?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      style={{
        width: '100%', padding: '12px 20px',
        background: loading ? B.gray200 : B.red,
        color: loading ? B.gray400 : B.white,
        border: 'none', borderRadius: 6,
        fontSize: 14, fontWeight: 500,
        cursor: loading ? 'default' : 'pointer',
        transition: 'background 0.2s',
        fontFamily: "'DM Sans', sans-serif",
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
      }}
      onMouseEnter={e => { if (!loading) (e.currentTarget as HTMLButtonElement).style.background = B.redHover; }}
      onMouseLeave={e => { if (!loading) (e.currentTarget as HTMLButtonElement).style.background = B.red; }}
    >
      {loading
        ? <span style={{ width: 16, height: 16, border: `2px solid ${B.gray400}`, borderTopColor: B.gray600, borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />
        : label}
    </button>
  );
}

/* ─────────────────────────────────────────────
   STEP INDICATOR
───────────────────────────────────────────── */
function Steps({ current }: { current: number }) {
  return (
    <div style={{ display: 'flex', gap: 6, marginBottom: 28 }}>
      {[0, 1].map(i => (
        <div key={i} style={{
          flex: 1, height: 3, borderRadius: 2,
          background: i <= current ? B.red : B.gray200,
          transition: 'background 0.3s',
        }} />
      ))}
    </div>
  );
}

/* ─────────────────────────────────────────────
   CARD
───────────────────────────────────────────── */
function Card({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      background: B.white, borderRadius: 10,
      boxShadow: '0 2px 16px rgba(0,0,0,0.08), 0 1px 4px rgba(0,0,0,0.04)',
      padding: '36px 36px 32px', position: 'relative', overflow: 'hidden',
    }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: B.red }} />
      {children}
    </div>
  );
}

/* ─────────────────────────────────────────────
   STEP 1 — VERIFY EMPLOYEE ID
───────────────────────────────────────────── */
function StepVerify({ onVerified }: { onVerified: (emp: VerifiedEmployee) => void }) {
  const { verifyEmployeeId } = useAuth();
  const [id, setId]         = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError]   = useState('');

  const handle = useCallback(async () => {
    if (!id.trim()) { setError('Ce champ est requis.'); return; }
    setError(''); setLoading(true);
    try {
      const emp = await verifyEmployeeId(id.trim());
      onVerified({ id: emp.id_emp, name: emp.name_emp ?? '' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'NOT_FOUND') {
        setError("Identifiant introuvable. Vérifiez et réessayez.");
      } else if (msg === 'ALREADY_HAS_ACCOUNT') {
        setError("Un compte existe déjà pour cet identifiant.");
      } else {
        setError("Une erreur est survenue. Réessayez.");
      }
    } finally {
      setLoading(false);
    }
  }, [id, verifyEmployeeId]);

  return (
    <>
      <Steps current={0} />
      <p style={{ fontSize: 11, fontWeight: 500, color: B.gray400, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 6 }}>Étape 1 sur 2</p>
      <h2 style={{ fontSize: 22, fontWeight: 400, color: B.black, marginBottom: 6 }}>Vérification d'identité</h2>
      <p style={{ fontSize: 13, color: B.gray600, marginBottom: 28, lineHeight: 1.6 }}>
        Saisissez votre identifiant employé pour continuer.
      </p>
      <Field label="Identifiant employé" value={id} onChange={setId}
        placeholder="EMP-2024-001" error={error} onEnter={handle} autoFocus />
      <PrimaryBtn label="Continuer" onClick={handle} loading={loading} />
    </>
  );
}

/* ─────────────────────────────────────────────
   STEP 2 — CREATE CREDENTIALS
───────────────────────────────────────────── */
function StepCreate({ employee, onDone }: { employee: VerifiedEmployee; onDone: () => void }) {
  const { register } = useAuth();

  const [email,   setEmail]   = useState('');
  const [pass,    setPass]    = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors,  setErrors]  = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState('');

  /* Password strength */
  const strength = pass.length === 0 ? 0 : pass.length < 6 ? 1 : pass.length < 10 ? 2 : 3;
  const strengthMeta = [
    { label: '',       color: B.gray200 },
    { label: 'Faible', color: B.red },
    { label: 'Moyen',  color: '#eab308' },
    { label: 'Fort',   color: '#22c55e' },
  ][strength];

  const validate = () => {
    const e: Record<string, string> = {};
    if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Adresse email invalide.';
    if (pass.length < 8)             e.pass   = '8 caractères minimum.';
    if (pass !== confirm)            e.confirm = 'Les mots de passe ne correspondent pas.';
    return e;
  };

  const handle = useCallback(async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({}); setGlobalError(''); setLoading(true);
    try {
      await register({ id: employee.id, name: employee.name, email, password: pass });
      onDone();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'EMAIL_TAKEN') setErrors({ email: 'Cette adresse email est déjà utilisée.' });
      else                       setGlobalError('Une erreur est survenue. Réessayez.');
    } finally {
      setLoading(false);
    }
  }, [email, pass, confirm, employee, register]);

  return (
    <>
      <Steps current={1} />
      <p style={{ fontSize: 11, fontWeight: 500, color: B.gray400, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 6 }}>Étape 2 sur 2</p>
      <h2 style={{ fontSize: 22, fontWeight: 400, color: B.black, marginBottom: 6 }}>Créer votre compte</h2>
      <p style={{ fontSize: 13, color: B.gray600, marginBottom: 24 }}>
        Identifiant confirmé : <strong style={{ color: B.black, fontWeight: 500 }}>{employee.name}</strong>
      </p>

      {globalError && (
        <div style={{ background: '#fff5f5', border: '1px solid #fecaca', borderRadius: 6, padding: '10px 14px', marginBottom: 18, fontSize: 13, color: '#b91c1c' }}>
          {globalError}
        </div>
      )}

      <Field label="Adresse email" type="email" value={email} onChange={setEmail}
        placeholder="vous@amine.dz" error={errors.email} autoFocus />
      <Field label="Mot de passe" type="password" value={pass} onChange={setPass}
        placeholder="••••••••" error={errors.pass} />

      {pass.length > 0 && (
        <div style={{ marginTop: -10, marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
            {[1, 2, 3].map(l => (
              <div key={l} style={{ flex: 1, height: 2.5, borderRadius: 2, background: l <= strength ? strengthMeta.color : B.gray200, transition: 'background 0.3s' }} />
            ))}
          </div>
          <span style={{ fontSize: 11, color: strengthMeta.color }}>{strengthMeta.label}</span>
        </div>
      )}

      <Field label="Confirmer le mot de passe" type="password" value={confirm} onChange={setConfirm}
        placeholder="••••••••" error={errors.confirm} onEnter={handle} />
      <PrimaryBtn label="Enregistrer" onClick={handle} loading={loading} />
    </>
  );
}

/* ─────────────────────────────────────────────
   SUCCESS
───────────────────────────────────────────── */
function Success({ onLogin }: { onLogin: () => void }) {
  useState(() => { setTimeout(onLogin, 3500); });

  return (
    <div style={{ textAlign: 'center', padding: '16px 0' }}>
      <div style={{
        width: 56, height: 56, borderRadius: '50%',
        background: '#f0fdf4', border: '1.5px solid #bbf7d0',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        margin: '0 auto 20px', fontSize: 22, color: '#16a34a',
      }}>✓</div>
      <h2 style={{ fontSize: 20, fontWeight: 400, color: B.black, marginBottom: 8 }}>Compte créé avec succès</h2>
      <p style={{ fontSize: 13, color: B.gray600, marginBottom: 28, lineHeight: 1.6 }}>
        Vous allez être redirigé vers la page de connexion.
      </p>
      <div style={{ height: 2, background: B.gray100, borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ height: '100%', background: B.red, animation: 'fillBar 3.5s linear both' }} />
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   SIGNUP PAGE
───────────────────────────────────────────── */
export  function SignupPage() {
  const navigate = useNavigate();

  const [step, setStep]       = useState<Step>('verify');
  const [employee, setEmployee] = useState<VerifiedEmployee | null>(null);

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: B.gray100, padding: 20, fontFamily: "'DM Sans', sans-serif",
    }}>
      <div style={{ width: '100%', maxWidth: 420 }}>

        <div style={{ marginBottom: 28 }}>
          <AmineLogo width={120} />
        </div>

        <Card>
          {step === 'verify' && (
            <StepVerify onVerified={emp => { setEmployee(emp); setStep('create'); }} />
          )}
          {step === 'create' && employee && (
            <StepCreate employee={employee} onDone={() => setStep('success')} />
          )}
          {step === 'success' && (
            <Success onLogin={() => navigate('/login', { replace: true })} />
          )}
        </Card>

        {step !== 'success' && (
          <p style={{ textAlign: 'center', marginTop: 18, fontSize: 13, color: B.gray400 }}>
            Déjà un compte ?{' '}
            <button
              onClick={() => navigate('/login')}
              style={{ background: 'none', border: 'none', color: B.red, cursor: 'pointer', fontSize: 13, fontWeight: 500, fontFamily: "'DM Sans', sans-serif" }}
            >
              Se connecter
            </button>
          </p>
        )}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&display=swap');
        @keyframes spin    { to { transform: rotate(360deg); } }
        @keyframes fillBar { from { width: 0%; } to { width: 100%; } }
        input:-webkit-autofill { -webkit-box-shadow:0 0 0 1000px #fff inset!important; -webkit-text-fill-color:#333!important; }
      `}</style>
    </div>
  );
}