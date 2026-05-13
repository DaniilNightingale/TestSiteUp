import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';

// Топ городов России + возможность ввести любой
const CITIES = [
  'Москва','Санкт-Петербург','Новосибирск','Екатеринбург','Казань','Нижний Новгород',
  'Челябинск','Самара','Омск','Ростов-на-Дону','Уфа','Красноярск','Воронеж','Пермь',
  'Волгоград','Краснодар','Саратов','Тюмень','Тольятти','Ижевск','Барнаул','Ульяновск',
  'Иркутск','Хабаровск','Ярославль','Владивосток','Махачкала','Томск','Оренбург','Кемерово',
  'Новокузнецк','Рязань','Астрахань','Набережные Челны','Пенза','Киров','Липецк','Тула',
  'Чебоксары','Калининград','Курск','Улан-Удэ','Ставрополь','Магнитогорск','Тверь',
  'Сочи','Симферополь','Севастополь','Белгород','Сургут',
];

function generateCaptcha() {
  const ops = ['+', '-', '×'];
  const op = ops[Math.floor(Math.random() * 2)]; // только + и -
  const a = Math.floor(Math.random() * 12) + 1;
  const b = Math.floor(Math.random() * 10) + 1;
  let answer;
  if (op === '+') answer = a + b;
  else if (op === '-') answer = Math.abs(a - b);
  else answer = a * b;
  const q = op === '-' ? `${Math.max(a,b)} - ${Math.min(a,b)} = ?` : `${a} ${op} ${b} = ?`;
  return { question: q, answer: String(answer) };
}

// ── City Autocomplete ────────────────────────────────────────────────────────
function CityInput({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value || '');
  const ref = useRef(null);

  const suggestions = query.length >= 1
    ? CITIES.filter(c => c.toLowerCase().startsWith(query.toLowerCase())).slice(0, 8)
    : [];

  useEffect(() => {
    const handler = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const pick = (city) => { setQuery(city); onChange(city); setOpen(false); };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <input
        value={query}
        placeholder="Москва (необязательно)"
        onChange={e => { setQuery(e.target.value); onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        style={inputSt}
      />
      {open && suggestions.length > 0 && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 999,
          background: '#0d1b2e', border: '1px solid rgba(74,122,181,0.4)',
          borderRadius: 8, marginTop: 2, overflow: 'hidden', boxShadow: '0 8px 24px rgba(0,0,0,0.5)'
        }}>
          {suggestions.map(city => (
            <div key={city} onMouseDown={() => pick(city)}
              style={{ padding: '9px 14px', color: '#e5e7eb', fontSize: 14, cursor: 'pointer', transition: 'background 0.15s' }}
              onMouseEnter={e => e.target.style.background = 'rgba(74,122,181,0.2)'}
              onMouseLeave={e => e.target.style.background = 'transparent'}>
              📍 {city}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const inputSt = {
  width: '100%', padding: '10px 14px', background: 'rgba(255,255,255,0.05)',
  border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff',
  fontSize: 14, outline: 'none', boxSizing: 'border-box',
};

// ── Components ───────────────────────────────────────────────────────────────
function Input({ label, type = 'text', value, onChange, placeholder, note }) {
  const [show, setShow] = useState(false);
  const isPass = type === 'password';
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block', fontWeight: 500 }}>{label}</label>
      <div style={{ position: 'relative' }}>
        <input
          type={isPass && show ? 'text' : type}
          value={value} placeholder={placeholder}
          onChange={e => onChange(e.target.value)}
          style={{ ...inputSt, paddingRight: isPass ? 40 : 14 }}
          onFocus={e => e.target.style.borderColor = 'rgba(74,122,181,0.6)'}
          onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.1)'}
        />
        {isPass && (
          <button type="button" onClick={() => setShow(s => !s)}
            style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', fontSize: 14, padding: 0 }}>
            {show ? '🙈' : '👁️'}
          </button>
        )}
      </div>
      {note && <div style={{ color: '#6b7280', fontSize: 11, marginTop: 4 }}>{note}</div>}
    </div>
  );
}

function CaptchaField({ question, value, onChange }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block', fontWeight: 500 }}>
        🤖 Капча: <span style={{ color: '#93c5fd', fontWeight: 700 }}>{question}</span>
      </label>
      <input type="text" value={value} placeholder="Введите ответ" onChange={e => onChange(e.target.value)}
        style={{ ...inputSt, borderColor: 'rgba(74,122,181,0.3)' }} />
    </div>
  );
}

function Btn({ children, onClick, loading, color }) {
  return (
    <button onClick={onClick} disabled={loading}
      style={{
        width: '100%', padding: '11px', marginTop: 4,
        background: loading ? 'rgba(26,58,107,0.5)' : (color || 'linear-gradient(135deg,#1a3a6b,#0d2444)'),
        border: '1px solid rgba(74,122,181,0.3)', borderRadius: 9, color: '#fff', fontSize: 15,
        fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer', transition: 'all 0.2s',
      }}>
      {loading ? '⏳ ...' : children}
    </button>
  );
}

// ── Main Component ───────────────────────────────────────────────────────────
export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ username: '', password: '', confirmPassword: '', email: '', city: '' });
  const [captcha, setCaptcha] = useState(generateCaptcha());
  const [captchaInput, setCaptchaInput] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [devCode, setDevCode] = useState('');

  const resetCaptcha = () => { setCaptcha(generateCaptcha()); setCaptchaInput(''); };
  const upd = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleLogin = async () => {
    if (captchaInput !== captcha.answer) { setError('Неверная капча'); resetCaptcha(); return; }
    setError(''); setLoading(true);
    try {
      const { data } = await api.post('/auth/login', { username: form.username, password: form.password });
      login(data.token, data.user);
      navigate('/');
    } catch (e) {
      const err = e.response?.data;
      if (err?.requireVerification) { setUserId(err.userId); setMode('verify'); }
      else setError(err?.error || 'Ошибка входа');
      resetCaptcha();
    } finally { setLoading(false); }
  };

  const handleRegister = async () => {
    if (!form.username || !form.email || !form.password) { setError('Заполните обязательные поля'); return; }
    if (form.password !== form.confirmPassword) { setError('Пароли не совпадают'); return; }
    if (form.password.length < 6) { setError('Пароль минимум 6 символов'); return; }
    if (captchaInput !== captcha.answer) { setError('Неверная капча'); resetCaptcha(); return; }
    setError(''); setLoading(true);
    try {
      const { data } = await api.post('/auth/register', { username: form.username, email: form.email, password: form.password, city: form.city });
      if (data.requireVerification) {
        setUserId(data.userId);
        setDevCode(data._devCode || '');
        setMode('verify');
      } else {
        // первый пользователь (admin) — сразу входим
        const loginRes = await api.post('/auth/login', { username: form.username, password: form.password });
        login(loginRes.data.token, loginRes.data.user);
        navigate('/');
      }
    } catch (e) {
      setError(e.response?.data?.error || 'Ошибка регистрации');
      resetCaptcha();
    } finally { setLoading(false); }
  };

  const handleVerify = async () => {
    setError(''); setLoading(true);
    try {
      const { data } = await api.post('/auth/verify-email', { userId, code: verifyCode });
      login(data.token, data.user);
      navigate('/');
    } catch (e) {
      setError(e.response?.data?.error || 'Неверный код');
    } finally { setLoading(false); }
  };

  const resendCode = async () => {
    try { const { data } = await api.post('/auth/resend-code', { userId }); setDevCode(data._devCode || ''); }
    catch { setError('Ошибка отправки'); }
  };

  return (
    <div style={{
      minHeight: '100vh', background: '#0a0a0f',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: "'Segoe UI', sans-serif", padding: '20px'
    }}>
      <div style={{ position: 'fixed', inset: 0, backgroundImage: 'radial-gradient(ellipse at 20% 50%, rgba(15,40,80,0.4) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(5,15,40,0.5) 0%, transparent 50%)', pointerEvents: 'none' }} />

      <div style={{ width: '100%', maxWidth: 440, position: 'relative', zIndex: 1 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 44, height: 44, borderRadius: 10, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.15)' }}><img src="/logo.jpg" alt="NIGHTINGALE" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>
            <div>
              <div style={{ color: '#fff', fontSize: 18, fontWeight: 700, letterSpacing: 1 }}>NIGHTINGALE</div>
              <div style={{ color: '#4a7ab5', fontSize: 11, letterSpacing: 3 }}>EMPIRE · ЦИФРА</div>
            </div>
          </div>
        </div>

        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: '28px', backdropFilter: 'blur(20px)' }}>

          {/* Tabs */}
          {mode !== 'verify' && (
            <div style={{ display: 'flex', marginBottom: 24, background: 'rgba(0,0,0,0.3)', borderRadius: 10, padding: 3 }}>
              {['login', 'register'].map(m => (
                <button key={m} onClick={() => { setMode(m); setError(''); resetCaptcha(); }}
                  style={{
                    flex: 1, padding: '9px 0', border: 'none', borderRadius: 8, cursor: 'pointer',
                    background: mode === m ? 'rgba(26,58,107,0.8)' : 'transparent',
                    color: mode === m ? '#fff' : '#6b7280', fontSize: 14, fontWeight: mode === m ? 600 : 400
                  }}>
                  {m === 'login' ? '🔑 Вход' : '✨ Регистрация'}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div style={{ background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 8, padding: '9px 14px', color: '#f87171', fontSize: 13, marginBottom: 14 }}>
              ⚠️ {error}
            </div>
          )}

          {/* ── Verify ── */}
          {mode === 'verify' && (
            <>
              <div style={{ color: '#9ca3af', fontSize: 14, marginBottom: 18, textAlign: 'center', lineHeight: 1.6 }}>
                📧 Введите код подтверждения,<br/>отправленный на ваш email
              </div>
              {devCode && (
                <div style={{ background: 'rgba(26,58,107,0.3)', border: '1px solid rgba(74,122,181,0.4)', borderRadius: 8, padding: '10px 14px', color: '#93c5fd', fontSize: 13, marginBottom: 14, textAlign: 'center' }}>
                  🔧 Демо-код: <strong style={{ fontSize: 18 }}>{devCode}</strong>
                </div>
              )}
              <Input label="Код из email" value={verifyCode} onChange={v => setVerifyCode(v)} placeholder="123456" />
              <Btn onClick={handleVerify} loading={loading}>✅ Подтвердить</Btn>
              <button onClick={resendCode} style={{ width: '100%', background: 'none', border: 'none', color: '#4a7ab5', cursor: 'pointer', fontSize: 13, marginTop: 12, padding: 6 }}>
                🔄 Отправить код повторно
              </button>
            </>
          )}

          {/* ── Login ── */}
          {mode === 'login' && (
            <>
              <Input label="Никнейм" value={form.username} onChange={v => upd('username', v)} placeholder="your_nickname" />
              <Input label="Пароль" type="password" value={form.password} onChange={v => upd('password', v)} placeholder="••••••••" />
              <CaptchaField question={captcha.question} value={captchaInput} onChange={setCaptchaInput} />
              <Btn onClick={handleLogin} loading={loading}>🔑 Войти</Btn>
            </>
          )}

          {/* ── Register ── */}
          {mode === 'register' && (
            <>
              <Input label="Никнейм *" value={form.username} onChange={v => upd('username', v)} placeholder="your_nickname" />
              <Input label="Email *" type="email" value={form.email} onChange={v => upd('email', v)} placeholder="you@example.com" />
              <Input label="Пароль *" type="password" value={form.password} onChange={v => upd('password', v)} placeholder="Минимум 6 символов" />
              <Input label="Подтверждение пароля *" type="password" value={form.confirmPassword} onChange={v => upd('confirmPassword', v)} placeholder="••••••••" />

              <div style={{ marginBottom: 14 }}>
                <label style={{ color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block', fontWeight: 500 }}>📍 Город (необязательно)</label>
                <CityInput value={form.city} onChange={v => upd('city', v)} />
              </div>

              <CaptchaField question={captcha.question} value={captchaInput} onChange={setCaptchaInput} />
              <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 14, lineHeight: 1.5 }}>
                ℹ️ Новые пользователи регистрируются как покупатели. Первый зарегистрировавшийся становится администратором.
              </div>
              <Btn onClick={handleRegister} loading={loading}>✨ Зарегистрироваться</Btn>
            </>
          )}
        </div>
      </div>
    </div>
  );
}