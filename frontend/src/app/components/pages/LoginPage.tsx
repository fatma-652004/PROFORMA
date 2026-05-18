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
   LOGO
───────────────────────────────────────────── */
function AmineLogo({ width = 160 }: { width?: number }) {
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
          <button
            type="button"
            onClick={() => setVisible(v => !v)}
            style={{
              position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
              background: 'none', border: 'none', cursor: 'pointer',
              color: B.gray400, fontSize: 12, fontFamily: "'DM Sans', sans-serif",
            }}
          >
            {visible ? 'Masquer' : 'Afficher'}
          </button>
        )}
      </div>
      {error && <p style={{ marginTop: 5, fontSize: 12, color: B.red }}>{error}</p>}
    </div>
  );
}

/* ─────────────────────────────────────────────
   LOGIN PAGE
───────────────────────────────────────────── */
export function LoginPage() {
  const { login } = useAuth();
  const navigate   = useNavigate();

  const [email,   setEmail]   = useState('');
  const [pass,    setPass]    = useState('');
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  const handle = useCallback(async () => {
    if (!email || !pass) { setError('Veuillez remplir tous les champs.'); return; }
    setError(''); setLoading(true);
    try {
      await login(email, pass);
      navigate('/rappels', { replace: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      setError(msg === 'INVALID_CREDENTIALS' ? 'Vérifiez vos données.' : 'Une erreur est survenue. Réessayez.');
      setShakeKey(k => k + 1);
    } finally {
      setLoading(false);
    }
  }, [email, pass, login, navigate]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', fontFamily: "'DM Sans', sans-serif" }}>

      {/* ── LEFT: brand panel ── */}
      <div style={{
        flex: '0 0 42%', background: B.red,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        padding: 48, position: 'relative', overflow: 'hidden',
      }}>
        {/* Yellow accent */}
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 6, background: B.yellow }} />
        {/* Watermark */}
        <div style={{
          position: 'absolute', bottom: -20, right: -30,
          fontWeight: 600, fontSize: 120, color: '#ffffff0d',
          userSelect: 'none', lineHeight: 1, letterSpacing: -4,
        }}>AMINE</div>

        <div style={{ position: 'relative', zIndex: 1, textAlign: 'center' }}>
          <AmineLogo width={180} />
          <p style={{
            marginTop: 36, fontSize: 13, color: '#ffffff99',
            fontWeight: 300, lineHeight: 1.7, maxWidth: 220, margin: '36px auto 0',
          }}>
            Portail de gestion interne.<br />Accès réservé au personnel autorisé.
          </p>
        </div>
      </div>

      {/* ── RIGHT: form ── */}
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: B.white, padding: '40px 48px',
      }}>
        <div style={{ width: '100%', maxWidth: 360 }}>

          <p style={{ fontSize: 11, fontWeight: 500, color: B.gray400, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 8 }}>
            Authentification
          </p>
          <h1 style={{ fontSize: 26, fontWeight: 400, color: B.black, marginBottom: 6 }}>Connexion</h1>
          <p style={{ fontSize: 13, color: B.gray600, marginBottom: 32 }}>
            Entrez vos identifiants pour accéder à votre espace.
          </p>

          {/* Error banner */}
          {error && (
            <div key={shakeKey} style={{
              background: '#fff5f5', border: '1px solid #fecaca',
              borderRadius: 6, padding: '11px 14px', marginBottom: 20,
              fontSize: 13, color: '#b91c1c',
              animation: 'shake 0.4s ease',
            }}>
              {error}
            </div>
          )}

          <Field label="Adresse email" type="email" value={email}
            onChange={setEmail} placeholder="vous@amine.dz" onEnter={handle} autoFocus />
          <Field label="Mot de passe" type="password" value={pass}
            onChange={setPass} placeholder="••••••••" onEnter={handle} />

          <div style={{ textAlign: 'right', marginTop: -8, marginBottom: 24 }}>
            <button style={{
              background: 'none', border: 'none', fontSize: 12,
              color: B.gray400, cursor: 'pointer', fontFamily: "'DM Sans', sans-serif",
            }}>
              Mot de passe oublié ?
            </button>
          </div>

          <button
            onClick={handle}
            disabled={loading}
            style={{
              width: '100%', padding: '12px 20px',
              background: loading ? B.gray200 : B.red,
              color: loading ? B.gray400 : B.white,
              border: 'none', borderRadius: 6,
              fontSize: 14, fontWeight: 500, cursor: loading ? 'default' : 'pointer',
              transition: 'background 0.2s', fontFamily: "'DM Sans', sans-serif",
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}
            onMouseEnter={e => { if (!loading) (e.currentTarget as HTMLButtonElement).style.background = B.redHover; }}
            onMouseLeave={e => { if (!loading) (e.currentTarget as HTMLButtonElement).style.background = B.red; }}
          >
            {loading
              ? <span style={{ width: 16, height: 16, border: `2px solid ${B.gray400}`, borderTopColor: B.gray600, borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />
              : 'Se connecter'}
          </button>

          <p style={{ textAlign: 'center', marginTop: 24, fontSize: 13, color: B.gray400 }}>
            Pas encore de compte ?{' '}
            <button
              onClick={() => navigate('/signup')}
              style={{ background: 'none', border: 'none', color: B.red, cursor: 'pointer', fontSize: 13, fontWeight: 500, fontFamily: "'DM Sans', sans-serif" }}
            >
              Créer un compte
            </button>
          </p>

          <div style={{
            marginTop: 48, paddingTop: 20, borderTop: `1px solid ${B.gray100}`,
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <span style={{ fontSize: 11, color: B.gray400 }}>© {new Date().getFullYear()} AMINE</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e' }} />
              <span style={{ fontSize: 11, color: B.gray400 }}>Système opérationnel</span>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&display=swap');
        @keyframes spin  { to { transform: rotate(360deg); } }
        @keyframes shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-6px)} 40%{transform:translateX(6px)} 60%{transform:translateX(-4px)} 80%{transform:translateX(4px)} }
        input:-webkit-autofill { -webkit-box-shadow:0 0 0 1000px #fff inset!important; -webkit-text-fill-color:#333!important; }
      `}</style>
    </div>
  );
}