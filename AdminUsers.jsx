import React, { useState, useEffect, useRef } from 'react';
import api from '../../utils/api';

/* ── Полный список страниц/разделов по ролям ───────────────────── */
const ALL_PAGES = [
  { key: 'catalog',        label: '📦 Каталог услуг',            roles: ['buyer','executor','dealer'] },
  { key: 'orders',         label: '🛒 Заказы',                   roles: ['buyer','executor','dealer','admin'] },
  { key: 'measurements',  label: '📐 Замеры',                    roles: ['buyer','executor','dealer','admin'] },
  { key: 'requests',      label: '📋 Запросы',                   roles: ['buyer','executor','admin'] },
  { key: 'chats',         label: '💬 Чаты',                      roles: ['buyer','executor','dealer','admin'] },
  { key: 'favorites',     label: '❤️ Избранное',                  roles: ['buyer','executor','dealer'] },
  { key: 'cart',          label: '🛍 Корзина',                    roles: ['buyer','executor','dealer'] },
  { key: 'profile',       label: '👤 Профиль',                   roles: ['buyer','executor','dealer','admin'] },
  { key: 'models',        label: '🗂 База моделей',               roles: ['buyer','executor','admin'] },
  { key: 'portfolio',     label: '🖼 Портфолио',                  roles: ['executor'] },
  { key: 'services',      label: '⚙️ Управление услугами',        roles: ['executor'] },
  { key: 'executors',     label: '👷 Заказ исполнителей',         roles: ['buyer'] },
  { key: 'custom_order',  label: '🔧 Конструктор заказа',         roles: ['buyer'] },
  { key: 'my_reviews',    label: '⭐ Мои отзывы',                 roles: ['buyer'] },
  { key: 'my_models',     label: '📐 Мои модели',                 roles: ['buyer'] },
  { key: 'inventory',     label: '📊 Наличие товара',             roles: ['dealer'] },
  { key: 'dealer_requests',label: '📬 Запросы товаров',           roles: ['dealer'] },
  { key: 'admin_users',   label: '👥 Управление пользователями',  roles: ['admin'] },
  { key: 'admin_orders',  label: '📦 Управление заказами',        roles: ['admin'] },
  { key: 'admin_prices',  label: '💰 Цены / Акции',               roles: ['admin'] },
  { key: 'admin_models',  label: '✅ База проверенных моделей',   roles: ['admin'] },
];

/* ── Модал выборочного доступа ──────────────────────────────────── */
function AccessModal({ user, onClose, onSave }) {
  let initialBlocked = [];
  try {
    if (user.blocked_pages) {
      initialBlocked = typeof user.blocked_pages === 'string' ? JSON.parse(user.blocked_pages) : user.blocked_pages;
    }
  } catch {}
  const [blocked, setBlocked] = useState(initialBlocked);
  const [globalBlock, setGlobalBlock] = useState(!!user.is_blocked);

  const pages = ALL_PAGES.filter(p => p.roles.includes(user.role));

  const toggle = (key) => {
    setBlocked(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const handleSave = () => {
    onSave(user.id, { is_blocked: globalBlock ? 1 : 0, blocked_pages: JSON.stringify(blocked) });
    onClose();
  };

  const inp = { accentColor: '#4a7ab5' };
  const row = (active) => ({
    display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px',
    borderRadius: 8, cursor: 'pointer', marginBottom: 4,
    background: active ? 'rgba(239,68,68,0.10)' : 'rgba(255,255,255,0.03)',
    border: `1px solid ${active ? 'rgba(239,68,68,0.25)' : 'rgba(255,255,255,0.06)'}`,
    transition: 'all .15s',
  });

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.8)', zIndex:1100,
      display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}
      onClick={e => e.target===e.currentTarget && onClose()}>
      <div style={{ background:'#0d1420', border:'1px solid rgba(74,122,181,0.35)',
        borderRadius:16, width:'100%', maxWidth:520, maxHeight:'90vh',
        overflowY:'auto', padding:28, position:'relative' }}>

        <button onClick={onClose} style={{ position:'absolute', top:12, right:12,
          background:'rgba(220,38,38,0.15)', border:'1px solid rgba(220,38,38,0.3)',
          borderRadius:6, color:'#f87171', cursor:'pointer', padding:'4px 10px' }}>✕</button>

        <h3 style={{ color:'#fff', marginTop:0, marginBottom:6, fontSize:17 }}>
          🔒 Управление доступом
        </h3>
        <p style={{ color:'#6b7280', fontSize:12, marginTop:0, marginBottom:18 }}>
          Пользователь: <strong style={{color:'#93c5fd'}}>#{user.id} {user.username}</strong>
          &nbsp;·&nbsp;
          <span style={{ color: user.role==='admin'?'#4a7ab5':user.role==='executor'?'#f59e0b':user.role==='dealer'?'#a855f7':'#22c55e' }}>
            {({admin:'Администратор',buyer:'Покупатель',executor:'Исполнитель',dealer:'Диллер'})[user.role]||user.role}
          </span>
        </p>

        {/* Глобальная блокировка */}
        <label style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 14px',
          background: globalBlock ? 'rgba(239,68,68,0.12)':'rgba(255,255,255,0.04)',
          border:`1px solid ${globalBlock?'rgba(239,68,68,0.4)':'rgba(255,255,255,0.08)'}`,
          borderRadius:10, cursor:'pointer', marginBottom:16, transition:'all .15s' }}>
          <input type="checkbox" style={inp} checked={globalBlock} onChange={e=>setGlobalBlock(e.target.checked)} />
          <div>
            <div style={{ color: globalBlock?'#f87171':'#e5e7eb', fontWeight:600, fontSize:13 }}>🚫 Полная блокировка аккаунта</div>
            <div style={{ color:'#6b7280', fontSize:11, marginTop:2 }}>Пользователь не сможет войти в систему</div>
          </div>
        </label>

        {/* Заголовок списка */}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10 }}>
          <span style={{ color:'#9ca3af', fontSize:12, fontWeight:600 }}>ВЫБОРОЧНАЯ БЛОКИРОВКА СТРАНИЦ</span>
          <div style={{ display:'flex', gap:6 }}>
            <button onClick={()=>setBlocked(pages.map(p=>p.key))}
              style={{ padding:'3px 10px', background:'rgba(239,68,68,0.15)', border:'1px solid rgba(239,68,68,0.3)',
              borderRadius:6, color:'#f87171', fontSize:11, cursor:'pointer' }}>Все</button>
            <button onClick={()=>setBlocked([])}
              style={{ padding:'3px 10px', background:'rgba(34,197,94,0.12)', border:'1px solid rgba(34,197,94,0.3)',
              borderRadius:6, color:'#4ade80', fontSize:11, cursor:'pointer' }}>Снять</button>
          </div>
        </div>

        {/* Список страниц */}
        <div style={{ display:'grid', gap:4 }}>
          {pages.map(p => {
            const isBlocked = blocked.includes(p.key);
            return (
              <label key={p.key} style={row(isBlocked)}>
                <input type="checkbox" style={inp} checked={isBlocked} onChange={()=>toggle(p.key)} />
                <span style={{ color: isBlocked?'#f87171':'#d1d5db', fontSize:13, flex:1 }}>{p.label}</span>
                {isBlocked && <span style={{ color:'#ef4444', fontSize:10, fontWeight:700 }}>БЛОК</span>}
              </label>
            );
          })}
        </div>

        <div style={{ display:'flex', gap:8, marginTop:20 }}>
          <button onClick={handleSave}
            style={{ padding:'9px 20px', background:'linear-gradient(135deg,#1a3a6b,#4a7ab5)',
            border:'none', borderRadius:9, color:'#fff', fontSize:13, cursor:'pointer', fontWeight:600 }}>
            💾 Сохранить настройки
          </button>
          <button onClick={onClose}
            style={{ padding:'9px 16px', background:'rgba(255,255,255,0.05)',
            border:'1px solid rgba(255,255,255,0.1)', borderRadius:9, color:'#9ca3af', fontSize:13, cursor:'pointer' }}>
            Отмена
          </button>
        </div>
      </div>
    </div>
  );
}

const S = {
  hdr: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 10 },
  title: { color: '#fff', fontSize: 22, fontWeight: 700, margin: 0 },
  row: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  inp: { padding: '7px 12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 7, color: '#fff', fontSize: 13, outline: 'none', width: 220 },
  sel: { padding: '7px 11px', background: '#0d1b2a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 7, color: '#fff', fontSize: 13, cursor: 'pointer' },
  btn: (c) => ({ padding: '7px 14px', background: c || 'rgba(26,58,107,0.6)', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 7, color: '#fff', fontSize: 13, cursor: 'pointer', fontWeight: 500 }),
};

const ROLE_LABELS = { admin: 'Администратор', buyer: 'Покупатель', executor: 'Исполнитель', dealer: 'Диллер' };
const ROLE_COLORS = { admin: '#4a7ab5', buyer: '#22c55e', executor: '#f59e0b', dealer: '#a855f7' };

/* ── Модал редактирования пользователя ──────────────────────────────── */
function UserModal({ user, onClose, onSave }) {
  const [form, setForm] = useState({
    username: user?.username || '',
    email: user?.email || '',
    password: '',
    role: user?.role || 'buyer',
    city: user?.city || '',
    is_blocked: user?.is_blocked || 0
  });
  const inp = { width: '100%', padding: '9px 13px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' };
  const lbl = { color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block' };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 16, maxWidth: 500, width: '100%', padding: 28, position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 6, color: '#f87171', cursor: 'pointer', padding: '4px 10px' }}>✕</button>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 20 }}>{user ? `Редактировать #${user.id}` : 'Новый пользователь'}</h3>
        <div style={{ display: 'grid', gap: 12 }}>
          {!user && (
            <div>
              <label style={lbl}>Email *</label>
              <input style={inp} type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="user@example.com" />
            </div>
          )}
          <div>
            <label style={lbl}>Никнейм</label>
            <input style={inp} value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} />
          </div>
          {!user && (
            <div>
              <label style={lbl}>Пароль *</label>
              <input type="password" style={inp} value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder="Минимум 6 символов" />
            </div>
          )}
          <div>
            <label style={lbl}>Роль</label>
            <select style={inp} value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
              {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label style={lbl}>Город</label>
            <input style={inp} value={form.city} onChange={e => setForm(f => ({ ...f, city: e.target.value }))} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', color: '#d1d5db', fontSize: 13 }}>
            <input type="checkbox" checked={!!form.is_blocked} onChange={e => setForm(f => ({ ...f, is_blocked: e.target.checked ? 1 : 0 }))} style={{ accentColor: '#ef4444' }} />
            Заблокирован
          </label>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
          <button style={S.btn()} onClick={() => onSave(user?.id, form)}>💾 Сохранить</button>
          <button style={S.btn('rgba(255,255,255,0.05)')} onClick={onClose}>Отмена</button>
        </div>
      </div>
    </div>
  );
}

/* ── Модал детального просмотра профиля ─────────────────────────────── */
function UserDetailModal({ user, onClose }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/users/${user.id}/detail`)
      .then(r => setDetail(r.data))
      .catch(() => setDetail(user))
      .finally(() => setLoading(false));
  }, [user.id]);

  const lbl = { color: '#6b7280', fontSize: 11, marginBottom: 3 };
  const val = { color: '#e5e7eb', fontSize: 13 };
  const cell = { background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: '10px 13px' };

  const u = detail || user;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 16, maxWidth: 600, width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: 28, position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 6, color: '#f87171', cursor: 'pointer', padding: '4px 10px' }}>✕</button>

        {/* Шапка профиля */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 22 }}>
          <div style={{ width: 60, height: 60, borderRadius: '50%', background: '#1a3a6b', border: '2px solid rgba(74,122,181,0.4)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, flexShrink: 0 }}>
            {u.avatar_url ? <img src={u.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '👤'}
          </div>
          <div>
            <div style={{ color: '#fff', fontSize: 18, fontWeight: 700 }}>{u.username}</div>
            <span style={{ padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: `${ROLE_COLORS[u.role] || '#6b7280'}22`, color: ROLE_COLORS[u.role] || '#9ca3af', border: `1px solid ${ROLE_COLORS[u.role] || '#6b7280'}44` }}>
              {ROLE_LABELS[u.role] || u.role}
            </span>
          </div>
        </div>

        {loading ? (
          <div style={{ color: '#6b7280', textAlign: 'center', padding: 30 }}>⏳ Загрузка данных...</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              ['ID', `#${u.id}`],
              ['Никнейм', u.username || '—'],
              ['Email', u.email || '—'],
              ['Город', u.city || '—'],
              ['Роль', ROLE_LABELS[u.role] || u.role],
              ['Статус', u.is_blocked ? '🚫 Заблокирован' : '✅ Активен'],
              ['Дата регистрации', u.created_at?.slice(0, 16)?.replace('T', ' ') || '—'],
              ['Никнейм при регистрации', u.registration_username || u.username || '—'],
              ['Email подтверждён', u.email_verified ? '✅ Да' : '❌ Нет'],
              ['Потраченная сумма', u.total_spent ? `${Number(u.total_spent).toLocaleString('ru-RU')} ₽` : '0 ₽'],
              ['Последний заказ', u.last_order_at?.slice(0, 10) || '—'],
              ['Кол-во заказов', u.orders_count || '0'],
            ].map(([k, v]) => (
              <div key={k} style={cell}>
                <div style={lbl}>{k}</div>
                <div style={val}>{v}</div>
              </div>
            ))}

            {/* Пароль (хэш) — в отдельную строку на всю ширину */}
            <div style={{ ...cell, gridColumn: '1 / -1' }}>
              <div style={lbl}>Хэш пароля (bcrypt)</div>
              <div style={{ ...val, wordBreak: 'break-all', fontFamily: 'monospace', fontSize: 11, color: '#f87171' }}>
                {u.password_hash || '—'}
              </div>
            </div>

            {u.notes && (
              <div style={{ ...cell, gridColumn: '1 / -1' }}>
                <div style={lbl}>Личные заметки</div>
                <div style={{ ...val, whiteSpace: 'pre-wrap' }}>{u.notes}</div>
              </div>
            )}
          </div>
        )}

        <div style={{ marginTop: 18 }}>
          <button style={S.btn('rgba(255,255,255,0.05)')} onClick={onClose}>Закрыть</button>
        </div>
      </div>
    </div>
  );
}

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [modal, setModal] = useState(null);
  const [detailUser, setDetailUser] = useState(null);
  const [accessUser, setAccessUser] = useState(null);
  const [toast, setToast] = useState('');
  const showToast = (m) => { setToast(m); setTimeout(() => setToast(''), 2500); };

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (roleFilter) params.append('role', roleFilter);
      const { data } = await api.get(`/users?${params}`);
      setUsers(data?.users || data || []);
    } catch { setUsers([]); }
    setLoading(false);
  };

  useEffect(() => { load(); }, [search, roleFilter]);

  const handleSave = async (id, form) => {
    try {
      if (id) {
        // Редактирование — без пароля
        await api.put(`/users/${id}`, { username: form.username, role: form.role, city: form.city, is_blocked: form.is_blocked });
      } else {
        // Создание нового — с email и паролем
        if (!form.email || !form.password) {
          showToast('⚠️ Email и пароль обязательны');
          return;
        }
        await api.post('/users', { username: form.username, email: form.email, password: form.password, role: form.role, city: form.city });
      }
      showToast('✅ Сохранено');
      setModal(null);
      load();
    } catch (e) {
      showToast(e.response?.data?.error || 'Ошибка');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Удалить пользователя?')) return;
    try { await api.delete(`/users/${id}`); load(); }
    catch { showToast('Ошибка'); }
  };

  const handleRights = async (id, role) => {
    const newRole = window.prompt('Введите новую роль (admin/buyer/executor/dealer):', role);
    if (!newRole || newRole === role) return;
    try {
      await api.put(`/users/${id}`, { role: newRole });
      showToast('✅ Права изменены');
      load();
    } catch (e) { showToast(e.response?.data?.error || 'Ошибка'); }
  };

  const handleAccessSave = async (id, form) => {
    try {
      await api.put(`/users/${id}`, form);
      showToast('✅ Настройки доступа сохранены');
      load();
    } catch { showToast('Ошибка сохранения'); }
  };

  return (
    <div>
      {toast && <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 9999, background: 'rgba(26,58,107,0.95)', border: '1px solid rgba(74,122,181,0.5)', borderRadius: 10, padding: '12px 20px', color: '#fff', fontSize: 14 }}>{toast}</div>}

      <div style={S.hdr}>
        <h1 style={S.title}>👥 Пользователи</h1>
        <div style={S.row}>
          <input style={S.inp} placeholder="🔍 Поиск..." value={search} onChange={e => setSearch(e.target.value)} />
          <select style={S.sel} value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
            <option value="">Все роли</option>
            {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button style={S.btn()} onClick={() => setModal({ new: true })}>➕ Добавить</button>
        </div>
      </div>

      {loading ? (
        <div style={{ color: '#6b7280', textAlign: 'center', padding: '60px 0' }}>⏳ Загрузка...</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                {['ID', 'Никнейм', 'Email', 'Роль', 'Дата рег.', 'Город', 'Статус', 'Действия'].map(h => (
                  <th key={h} style={{ padding: '10px 12px', color: '#9ca3af', fontWeight: 600, textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((u, i) => (
                <tr key={u.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)' }}>
                  <td style={{ padding: '9px 12px', color: '#6b7280' }}>#{u.id}</td>
                  <td style={{ padding: '9px 12px', color: '#fff', fontWeight: 500 }}>{u.username}</td>
                  <td style={{ padding: '9px 12px', color: '#6b7280', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.email}</td>
                  <td style={{ padding: '9px 12px' }}>
                    <span style={{ padding: '3px 9px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: `${ROLE_COLORS[u.role] || '#6b7280'}22`, color: ROLE_COLORS[u.role] || '#9ca3af', border: `1px solid ${ROLE_COLORS[u.role] || '#6b7280'}44` }}>
                      {ROLE_LABELS[u.role] || u.role}
                    </span>
                  </td>
                  <td style={{ padding: '9px 12px', color: '#6b7280', whiteSpace: 'nowrap' }}>{u.created_at?.slice(0, 10)}</td>
                  <td style={{ padding: '9px 12px', color: '#6b7280' }}>{u.city || '—'}</td>
                  <td style={{ padding: '9px 12px' }}>
                    {u.is_blocked
                      ? <span style={{ color: '#ef4444', fontSize: 12 }}>🚫 Блок</span>
                      : <span style={{ color: '#22c55e', fontSize: 12 }}>✅ Активен</span>
                    }
                  </td>
                  <td style={{ padding: '9px 12px' }}>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {/* Редактировать */}
                      <button title="Редактировать" onClick={() => setModal(u)} style={{ ...S.btn(), fontSize: 11, padding: '4px 9px' }}>✏️</button>
                      {/* Удалить */}
                      <button title="Удалить" onClick={() => handleDelete(u.id)} style={{ ...S.btn('rgba(220,38,38,0.15)'), fontSize: 11, padding: '4px 9px' }}>🗑</button>
                      {/* Изменить права */}
                      <button title="Изменить права" onClick={() => handleRights(u.id, u.role)} style={{ ...S.btn('rgba(168,85,247,0.2)'), fontSize: 11, padding: '4px 9px' }}>🔑</button>
                      {/* Детальный просмотр */}
                      <button title="Просмотр профиля" onClick={() => setDetailUser(u)} style={{ ...S.btn('rgba(34,197,94,0.15)'), fontSize: 11, padding: '4px 9px' }}>👁</button>
                      {/* Управление доступом */}
                      <button
                        title="Управление доступом"
                        onClick={() => setAccessUser(u)}
                        style={{ ...S.btn(u.is_blocked ? 'rgba(239,68,68,0.25)' : 'rgba(239,68,68,0.15)'), fontSize: 11, padding: '4px 9px',
                          border: u.is_blocked ? '1px solid rgba(239,68,68,0.5)' : '1px solid rgba(74,122,181,0.3)' }}>
                        {u.is_blocked ? '🚫' : '🔒'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <UserModal
          user={modal.new ? null : modal}
          onClose={() => setModal(null)}
          onSave={handleSave}
        />
      )}

      {detailUser && (
        <UserDetailModal user={detailUser} onClose={() => setDetailUser(null)} />
      )}

      {accessUser && (
        <AccessModal
          user={accessUser}
          onClose={() => setAccessUser(null)}
          onSave={handleAccessSave}
        />
      )}
    </div>
  );
}