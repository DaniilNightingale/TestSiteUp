import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const inp = {
  width: '100%', padding: '9px 13px',
  background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 8, color: '#fff', fontSize: 14, outline: 'none', boxSizing: 'border-box',
};
const label = { color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block', fontWeight: 500 };
const card = {
  background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)',
  borderRadius: 14, padding: '22px', marginBottom: 18,
};
const Btn = ({ children, onClick, color, small }) => (
  <button onClick={onClick} style={{
    padding: small ? '6px 14px' : '9px 20px',
    background: color || 'rgba(26,58,107,0.6)',
    border: '1px solid rgba(74,122,181,0.3)', borderRadius: 8, color: '#fff',
    fontSize: small ? 12 : 14, cursor: 'pointer', fontWeight: 500,
  }}>{children}</button>
);

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const fileRef = useRef(null);
  const [form, setForm] = useState({ username: '', city: '', newPassword: '', confirmPassword: '' });
  const [notes, setNotes] = useState('');
  const [blacklist, setBlacklist] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    setForm(f => ({ ...f, username: user.username || '', city: user.city || '' }));
    setNotes(user.notes || '');
    // Загрузка черного списка
    api.get('/users/blacklist').then(r => setBlacklist(r.data?.blacklist || [])).catch(() => {});
  }, [user]);

  const showMsg = (m, isErr = false) => {
    if (isErr) setErr(m); else setMsg(m);
    setTimeout(() => { setMsg(''); setErr(''); }, 3000);
  };

  const handleSave = async () => {
    if (form.newPassword && form.newPassword !== form.confirmPassword) {
      return showMsg('Пароли не совпадают', true);
    }
    setLoading(true);
    try {
      const payload = { username: form.username, city: form.city };
      if (form.newPassword) payload.password = form.newPassword;
      const { data } = await api.put('/auth/profile', payload);
      setUser(data.user);
      localStorage.setItem('user', JSON.stringify(data.user));
      showMsg('✅ Профиль обновлён');
      setForm(f => ({ ...f, newPassword: '', confirmPassword: '' }));
    } catch (e) { showMsg(e.response?.data?.error || 'Ошибка', true); }
    setLoading(false);
  };

  const handleSaveNotes = async () => {
    try {
      await api.put('/auth/profile', { notes });
      showMsg('✅ Заметки сохранены');
    } catch { showMsg('Ошибка сохранения', true); }
  };

  const handleAvatar = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) return showMsg('Размер фото не более 3 МБ', true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result;
      try {
        const { data } = await api.post('/upload/avatar', { data: base64 });
        setUser(u => ({ ...u, avatar_url: data.url }));
        localStorage.setItem('user', JSON.stringify({ ...user, avatar_url: data.url }));
        showMsg('✅ Фото обновлено');
      } catch { showMsg('Ошибка загрузки фото', true); }
    };
    reader.readAsDataURL(file);
  };

  const removeFromBlacklist = async (userId) => {
    try {
      await api.delete(`/users/blacklist/${userId}`);
      setBlacklist(bl => bl.filter(u => u.id !== userId));
    } catch { showMsg('Ошибка', true); }
  };

  const roleLabel = { admin: 'Администратор', buyer: 'Покупатель', executor: 'Исполнитель', dealer: 'Диллер' };
  const roleColor = { admin: '#4a7ab5', buyer: '#22c55e', executor: '#f59e0b', dealer: '#a855f7' };

  if (!user) return <div style={{ color: '#6b7280', padding: 40, textAlign: 'center' }}>Загрузка...</div>;

  return (
    <div style={{ maxWidth: 700 }}>
      <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 700, marginBottom: 24 }}>👤 Профиль</h1>

      {msg && <div style={{ background: 'rgba(26,58,107,0.3)', border: '1px solid rgba(74,122,181,0.4)', borderRadius: 8, padding: '10px 14px', color: '#93c5fd', fontSize: 13, marginBottom: 14 }}>{msg}</div>}
      {err && <div style={{ background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 8, padding: '10px 14px', color: '#f87171', fontSize: 13, marginBottom: 14 }}>⚠️ {err}</div>}

      {/* Аватар + системные данные */}
      <div style={{ ...card, display: 'flex', gap: 22, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 90, height: 90, borderRadius: '50%', background: '#1a3a6b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 36, overflow: 'hidden', border: `3px solid ${roleColor[user.role] || '#4a7ab5'}` }}>
            {user.avatar_url ? <img src={user.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '👤'}
          </div>
          <button onClick={() => fileRef.current?.click()} style={{ padding: '5px 12px', background: 'rgba(74,122,181,0.2)', border: '1px solid rgba(74,122,181,0.4)', borderRadius: 7, color: '#93c5fd', cursor: 'pointer', fontSize: 12 }}>
            📷 Изменить фото
          </button>
          <div style={{ color: '#6b7280', fontSize: 10 }}>не более 3 МБ</div>
          <input type="file" ref={fileRef} accept="image/*" style={{ display: 'none' }} onChange={handleAvatar} />
        </div>

        <div style={{ flex: 1, minWidth: 200 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {[
              ['ID пользователя', `#${user.id}`],
              ['Роль', roleLabel[user.role] || user.role],
              ['Дата регистрации', user.created_at ? user.created_at.slice(0, 10) : '—'],
              ['Никнейм при регистрации', user.registration_username || user.username],
              ...(user.role !== 'admin' ? [
                ['Потрачено всего', user.spent_total ? `${user.spent_total} ₽` : '0 ₽'],
                ['Последний заказ', user.last_order_at ? user.last_order_at.slice(0, 10) : '—'],
              ] : []),
            ].map(([k, v]) => (
              <div key={k}>
                <div style={{ color: '#6b7280', fontSize: 11 }}>{k}</div>
                <div style={{ color: user.role === k ? roleColor[user.role] : '#e5e7eb', fontSize: 13, fontWeight: 500 }}>{v}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Редактируемые данные */}
      <div style={card}>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 18, fontSize: 15 }}>✏️ Редактировать данные</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div>
            <label style={label}>Никнейм</label>
            <input style={inp} value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} placeholder="Никнейм" />
          </div>
          <div>
            <label style={label}>Город</label>
            <input style={inp} value={form.city} onChange={e => setForm(f => ({ ...f, city: e.target.value }))} placeholder="Ваш город" />
          </div>
          <div>
            <label style={label}>Новый пароль</label>
            <input type="password" style={inp} value={form.newPassword} onChange={e => setForm(f => ({ ...f, newPassword: e.target.value }))} placeholder="Оставьте пустым, если не менять" />
          </div>
          <div>
            <label style={label}>Подтверждение пароля</label>
            <input type="password" style={inp} value={form.confirmPassword} onChange={e => setForm(f => ({ ...f, confirmPassword: e.target.value }))} placeholder="Повторите пароль" />
          </div>
        </div>
        <div style={{ marginTop: 16 }}>
          <Btn onClick={handleSave}>{loading ? '⏳ Сохранение...' : '💾 Сохранить изменения'}</Btn>
        </div>
      </div>

      {/* Черный список */}
      <div style={card}>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 14, fontSize: 15 }}>🚫 Черный список</h3>
        {blacklist.length === 0
          ? <div style={{ color: '#6b7280', fontSize: 13 }}>Черный список пуст</div>
          : blacklist.map(u => (
            <div key={u.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <div>
                <span style={{ color: '#e5e7eb', fontSize: 14 }}>{u.username}</span>
                <span style={{ color: '#6b7280', fontSize: 12, marginLeft: 8 }}>#{u.id}</span>
              </div>
              <Btn small onClick={() => removeFromBlacklist(u.id)} color="rgba(220,38,38,0.15)">Убрать</Btn>
            </div>
          ))
        }
      </div>

      {/* Личные заметки */}
      <div style={card}>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 12, fontSize: 15 }}>📝 Личные заметки</h3>
        <textarea
          value={notes}
          onChange={e => e.target.value.length <= 3000 && setNotes(e.target.value)}
          placeholder="Здесь можно хранить личные заметки (до 3000 символов)..."
          style={{ ...inp, height: 140, resize: 'vertical', fontFamily: 'inherit' }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
          <span style={{ color: '#6b7280', fontSize: 12 }}>{notes.length} / 3000</span>
          <Btn small onClick={handleSaveNotes}>💾 Сохранить заметки</Btn>
        </div>
      </div>

      {/* Выход */}
      <div style={{ marginTop: 8 }}>
        <button
          onClick={() => { localStorage.removeItem('token'); localStorage.removeItem('user'); window.location.href = '/login'; }}
          style={{ padding: '9px 22px', background: 'rgba(220,38,38,0.1)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 9, color: '#f87171', fontSize: 14, cursor: 'pointer', fontWeight: 500 }}>
          🚪 Выйти из аккаунта
        </button>
      </div>
    </div>
  );
}