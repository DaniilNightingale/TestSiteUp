import React, { useEffect, useState } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

const S = {
  page:   { background: '#080d14', minHeight: '100vh', padding: '24px 20px', fontFamily: "'Segoe UI',sans-serif", color: '#e5e7eb' },
  card:   { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12 },
  btn:    (c) => ({ padding: '7px 16px', background: c || 'rgba(26,58,107,0.6)', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 7, color: '#fff', fontSize: 12, cursor: 'pointer', fontWeight: 500 }),
  input:  { width: '100%', padding: '9px 12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8, color: '#fff', fontSize: 14, outline: 'none', boxSizing: 'border-box' },
};

const STATUS = {
  pending:   { color: '#f59e0b', label: '⏳ Ожидает' },
  accepted:  { color: '#4a7ab5', label: '✅ Принято' },
  completed: { color: '#22c55e', label: '✔ Исполнено' },
  rejected:  { color: '#ef4444', label: '❌ Отклонено' },
  принято:   { color: '#4a7ab5', label: '✅ Принято' },
  исполнено: { color: '#22c55e', label: '✔ Исполнено' },
  отклонено: { color: '#ef4444', label: '❌ Отклонено' },
};

function StatusBadge({ status, acceptedBy, completedBy }) {
  const s = STATUS[status] || { color: '#9ca3af', label: status || '—' };
  return (
    <div>
      <span style={{ background: `${s.color}22`, color: s.color, padding: '3px 9px', borderRadius: 20, fontSize: 11, fontWeight: 600, border: `1px solid ${s.color}44` }}>{s.label}</span>
      {(status === 'accepted' || status === 'принято') && acceptedBy && (
        <div style={{ color: '#6b7280', fontSize: 10, marginTop: 3 }}>принял: #{acceptedBy}</div>
      )}
      {(status === 'completed' || status === 'исполнено') && completedBy && (
        <div style={{ color: '#6b7280', fontSize: 10, marginTop: 3 }}>выполнил: #{completedBy}</div>
      )}
    </div>
  );
}

/* ── Модал добавления замера ─────────────────────────────────────────── */
function AddModal({ onClose, onAdd, userCity }) {
  const [form, setForm] = useState({ title: '', height: '', model_link: '', photo: '', notes: '' });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!form.title) { alert('Введите название'); return; }
    try {
      await onAdd({ ...form });
      onClose();
    } catch (e) {
      alert(e.response?.data?.error || 'Ошибка');
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 16, maxWidth: 500, width: '100%', padding: 28, position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, ...S.btn('rgba(220,38,38,0.15)'), color: '#f87171' }}>✕</button>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 20 }}>📐 Новая заявка на замер</h3>

        <div style={{ display: 'grid', gap: 14 }}>
          {/* Название */}
          <div>
            <label style={{ color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block' }}>Название *</label>
            <input style={S.input} placeholder="Напр.: Замер карниза в гостиной" value={form.title} onChange={e => set('title', e.target.value)} />
          </div>

          {/* Город из профиля */}
          <div style={{ background: 'rgba(74,122,181,0.08)', border: '1px solid rgba(74,122,181,0.2)', borderRadius: 8, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 18 }}>📍</span>
            <div>
              <div style={{ color: '#93c5fd', fontSize: 12, fontWeight: 600 }}>Город из профиля</div>
              <div style={{ color: '#9ca3af', fontSize: 12 }}>{userCity || 'Город не указан — укажите в профиле'}</div>
            </div>
          </div>

          {/* Высота */}
          <div>
            <label style={{ color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block' }}>Высота (мм)</label>
            <input style={S.input} type="number" placeholder="Например: 2700" value={form.height} onChange={e => set('height', e.target.value)} />
          </div>

          {/* Ссылка на модель / референс */}
          <div>
            <label style={{ color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block' }}>
              🔗 Ссылка на модель / референс
              <span style={{ color: '#6b7280', marginLeft: 6, fontWeight: 400 }}>(не обязательно)</span>
            </label>
            <input
              style={S.input}
              placeholder="https://example.com/model или ссылка на диск..."
              value={form.model_link}
              onChange={e => set('model_link', e.target.value)}
            />
            <div style={{ color: '#6b7280', fontSize: 11, marginTop: 4 }}>Ссылка на файл модели, Pinterest, Google Диск, Dropbox и т.д.</div>
          </div>

          {/* Ссылка на фото */}
          <div>
            <label style={{ color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block' }}>
              📷 Ссылка на фото
              <span style={{ color: '#6b7280', marginLeft: 6, fontWeight: 400 }}>(не обязательно)</span>
            </label>
            <input
              style={S.input}
              placeholder="https://i.imgur.com/... или другая ссылка на фото"
              value={form.photo}
              onChange={e => set('photo', e.target.value)}
            />
            {form.photo && (
              <div style={{ marginTop: 8, borderRadius: 8, overflow: 'hidden', maxHeight: 160 }}>
                <img
                  src={form.photo} alt="Предпросмотр"
                  style={{ width: '100%', objectFit: 'cover', borderRadius: 8 }}
                  onError={e => { e.target.style.display = 'none'; }}
                />
              </div>
            )}
          </div>

          {/* Примечания */}
          <div>
            <label style={{ color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block' }}>Примечания</label>
            <textarea style={{ ...S.input, height: 80, resize: 'vertical' }} placeholder="Дополнительные пожелания, описание..." value={form.notes} onChange={e => set('notes', e.target.value)} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          <button style={S.btn('rgba(34,197,94,0.2)')} onClick={submit}>📤 Подать заявку</button>
          <button style={S.btn('rgba(255,255,255,0.05)')} onClick={onClose}>Отмена</button>
        </div>
      </div>
    </div>
  );
}

/* ── Детальный просмотр ──────────────────────────────────────────────── */
function DetailModal({ item, onClose }) {
  if (!item) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 16, maxWidth: 480, width: '100%', padding: 28, position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, ...S.btn('rgba(220,38,38,0.15)'), color: '#f87171' }}>✕</button>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 20 }}>📐 Замер #{item.id}</h3>
        <div style={{ display: 'grid', gap: 10 }}>
          {[
            ['Название', item.title],
            ['Город', item.city || '—'],
            ['Высота (мм)', item.height || '—'],
            ['Дата подачи', item.created_at?.slice(0, 16).replace('T', ' ')],
            ['Примечания', item.notes || '—'],
          ].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', gap: 10 }}>
              <span style={{ color: '#6b7280', width: 150, flexShrink: 0, fontSize: 13 }}>{k}:</span>
              <span style={{ color: '#e5e7eb', fontSize: 13, wordBreak: 'break-word' }}>{v}</span>
            </div>
          ))}
          {/* Ссылка на модель */}
          {item.model_link && (
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <span style={{ color: '#6b7280', width: 150, flexShrink: 0, fontSize: 13 }}>🔗 Ссылка на модель:</span>
              <a href={item.model_link} target="_blank" rel="noopener noreferrer"
                style={{ color: '#93c5fd', fontSize: 13, wordBreak: 'break-all' }}>
                {item.model_link}
              </a>
            </div>
          )}
          {/* Фото */}
          {item.photo && (
            <div style={{ display: 'grid', gap: 6 }}>
              <span style={{ color: '#6b7280', fontSize: 13 }}>📷 Фото:</span>
              <img src={item.photo} alt="Фото замера" style={{ maxWidth: '100%', borderRadius: 8, maxHeight: 200, objectFit: 'cover' }}
                onError={e => { e.target.style.display = 'none'; }} />
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <span style={{ color: '#6b7280', width: 150, flexShrink: 0, fontSize: 13 }}>Статус:</span>
            <StatusBadge status={item.status} acceptedBy={item.accepted_by} completedBy={item.completed_by} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Основная страница ───────────────────────────────────────────────── */
export default function MeasurementsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [detail, setDetail] = useState(null);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [userCity, setUserCity] = useState('');

  // Получаем город из профиля
  useEffect(() => {
    api.get('/auth/me').then(r => setUserCity(r.data?.user?.city || r.data?.city || '')).catch(() => {});
  }, []);

  const load = async () => {
    try {
      const { data } = await api.get('/measurements');
      setItems(data?.measurements || data || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const addMeasurement = async (form) => {
    // Город НЕ передаём — backend возьмёт из профиля пользователя
    await api.post('/measurements', {
      title: form.title,
      height: form.height || null,
      model_link: form.model_link || null,
      photo: form.photo || null,
      notes: form.notes || null,
    });
    load();
  };

  const deleteMeasurement = async (id) => {
    if (!confirm('Удалить заявку?')) return;
    await api.delete(`/measurements/${id}`).catch(() => {});
    load();
  };

  const handleSeed = async () => {
    await api.post('/measurements/seed').catch(() => {});
    load();
  };

  const canAdd = ['buyer', 'dealer', 'admin', 'executor'].includes(user?.role);

  const filtered = items.filter(i => {
    if (filterStatus !== 'all' && i.status !== filterStatus) return false;
    if (search && !(i.title || '').toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div style={S.page}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <h2 style={{ color: '#fff', fontSize: 22, fontWeight: 700, margin: 0 }}>📐 Замеры</h2>
        <div style={{ display: 'flex', gap: 10 }}>
          <button style={S.btn('rgba(34,197,94,0.1)')} onClick={handleSeed}>🧪 Тест. данные</button>
          {canAdd && <button style={S.btn()} onClick={() => setShowAdd(true)}>+ Новый замер</button>}
        </div>
      </div>

      {/* Поиск и фильтр */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <input style={{ ...S.input, maxWidth: 280 }} placeholder="🔍 Поиск по названию..." value={search} onChange={e => setSearch(e.target.value)} />
        <div style={{ display: 'flex', gap: 8 }}>
          {['all', 'pending', 'accepted', 'completed', 'rejected'].map(s => (
            <button key={s} onClick={() => setFilterStatus(s)}
              style={{ ...S.btn(filterStatus === s ? '#1a3a6b' : 'rgba(255,255,255,0.04)'), fontSize: 11, border: filterStatus === s ? '1px solid #4a7ab5' : '1px solid rgba(255,255,255,0.08)' }}>
              {s === 'all' ? 'Все' : (STATUS[s]?.label || s)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div style={{ color: '#6b7280', textAlign: 'center', padding: '60px 0' }}>⏳ Загрузка...</div>
      ) : filtered.length === 0 ? (
        <div style={{ ...S.card, textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: 48, marginBottom: 14 }}>📐</div>
          <div style={{ color: '#6b7280', fontSize: 15 }}>Нет заявок на замеры</div>
          {canAdd && <button style={{ ...S.btn(), marginTop: 16 }} onClick={() => setShowAdd(true)}>Подать первую заявку</button>}
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                {['#ID', 'Название', 'Город', 'Высота', 'Дата', 'Статус', 'Действия'].map(h => (
                  <th key={h} style={{ padding: '10px 12px', color: '#9ca3af', fontWeight: 600, textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, i) => (
                <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)' }}>
                  <td style={{ padding: '10px 12px', color: '#6b7280' }}>#{item.id}</td>
                  <td style={{ padding: '10px 12px', color: '#e5e7eb', fontWeight: 500 }}>{item.title || '—'}</td>
                  <td style={{ padding: '10px 12px', color: '#9ca3af' }}>{item.city || userCity || '—'}</td>
                  <td style={{ padding: '10px 12px', color: '#9ca3af' }}>{item.height ? `${item.height} мм` : '—'}</td>
                  <td style={{ padding: '10px 12px', color: '#6b7280', whiteSpace: 'nowrap' }}>{item.created_at?.slice(0, 10)}</td>
                  <td style={{ padding: '10px 12px' }}>
                    <StatusBadge status={item.status} acceptedBy={item.accepted_by} completedBy={item.completed_by} />
                  </td>
                  <td style={{ padding: '10px 12px' }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button style={S.btn()} onClick={() => setDetail(item)}>👁 Детали</button>
                      {canAdd && item.status === 'pending' && (
                        <button style={{ ...S.btn('rgba(220,38,38,0.15)'), color: '#f87171' }} onClick={() => deleteMeasurement(item.id)}>🗑</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showAdd && <AddModal onClose={() => setShowAdd(false)} onAdd={addMeasurement} userCity={userCity} />}
      {detail && <DetailModal item={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}