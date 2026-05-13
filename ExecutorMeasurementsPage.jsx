import React, { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';

const S = {
  page: { color: '#e5e7eb' },
  card: { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 12 },
  input: { background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', padding: '8px 12px', fontSize: 14, outline: 'none', boxSizing: 'border-box', width: '100%' },
  select: { background: '#0d1420', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', padding: '8px 12px', fontSize: 14, outline: 'none' },
  btn: (c = '#1a3a6b') => ({ background: c, border: 'none', borderRadius: 7, color: '#fff', padding: '7px 14px', cursor: 'pointer', fontSize: 13, fontWeight: 500, whiteSpace: 'nowrap' }),
};

const STATUS_MAP = {
  pending:   { label: 'Ожидает',  color: '#f59e0b' },
  accepted:  { label: 'Принят',   color: '#4a9fd4' },
  completed: { label: 'Выполнен', color: '#22c55e' },
  cancelled: { label: 'Отменён',  color: '#ef4444' },
  rejected:  { label: 'Отклонён', color: '#6b7280' },
};

// Ключ хранения времени последнего принятия (локально)
const LAST_ACCEPT_KEY = 'ngale_last_accept_at';

export default function ExecutorMeasurementsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [toast, setToast] = useState('');
  const [detail, setDetail] = useState(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [blacklist, setBlacklist] = useState(() => {
    try { return JSON.parse(localStorage.getItem('meas_blacklist') || '[]'); } catch { return []; }
  });

  const showToast = (m, ok = true) => {
    setToast({ msg: m, ok });
    setTimeout(() => setToast(''), 3000);
  };

  // Таймер кулдауна
  useEffect(() => {
    const check = () => {
      const last = parseInt(localStorage.getItem(LAST_ACCEPT_KEY) || '0');
      const elapsed = Date.now() - last;
      const remaining = Math.max(0, 600000 - elapsed); // 10 минут
      setCooldownSec(Math.ceil(remaining / 1000));
    };
    check();
    const timer = setInterval(check, 1000);
    return () => clearInterval(timer);
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/measurements');
      setItems(data.measurements || []);
    } catch { setItems([]); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const accept = async (m) => {
    // Проверка кулдауна
    const last = parseInt(localStorage.getItem(LAST_ACCEPT_KEY) || '0');
    const elapsed = Date.now() - last;
    if (elapsed < 600000) {
      const remaining = Math.ceil((600000 - elapsed) / 1000);
      const mins = Math.floor(remaining / 60);
      const secs = remaining % 60;
      showToast(`⏳ Нельзя принимать замеры чаще 1 раза в 10 минут. Ещё ${mins}:${String(secs).padStart(2,'0')}`, false);
      return;
    }
    // Проверка статуса
    if (m.status !== 'pending') {
      showToast('❌ Этот замер уже принят, выполнен или отклонён', false);
      return;
    }
    try {
      await api.post(`/measurements/${m.id}/accept`);
      localStorage.setItem(LAST_ACCEPT_KEY, String(Date.now()));
      showToast('✅ Замер принят! У вас есть 24 часа на выполнение.');
      load();
    } catch (e) {
      showToast(e.response?.data?.error || 'Ошибка', false);
    }
  };

  const complete = async (m) => {
    if (m.accepted_by !== user?.id && String(m.accepted_by) !== String(user?.id)) {
      showToast('❌ Только принявший замер исполнитель может пометить его выполненным', false);
      return;
    }
    try {
      await api.post(`/measurements/${m.id}/complete`);
      showToast('✅ Замер помечен выполненным');
      load();
    } catch (e) { showToast(e.response?.data?.error || 'Ошибка', false); }
  };

  const addToBlacklist = (id) => {
    const newBl = [...new Set([...blacklist, id])];
    setBlacklist(newBl);
    localStorage.setItem('meas_blacklist', JSON.stringify(newBl));
    showToast('✅ Добавлен в черный список замеров');
  };

  const removeFromBlacklist = (id) => {
    const newBl = blacklist.filter(x => x !== id);
    setBlacklist(newBl);
    localStorage.setItem('meas_blacklist', JSON.stringify(newBl));
  };

  const filtered = items.filter(m => {
    if (blacklist.includes(m.requester_id)) return false;
    if (statusFilter && m.status !== statusFilter) return false;
    if (search && !String(m.id).includes(search) && !(m.title || '').toLowerCase().includes(search.toLowerCase()) && !(m.city || '').toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const myAccepted = items.filter(m => String(m.accepted_by) === String(user?.id) && m.status === 'accepted');

  const canAccept = (m) => {
    if (cooldownSec > 0) return false;
    if (m.status !== 'pending') return false;
    return true;
  };

  const formatCooldown = () => {
    if (cooldownSec <= 0) return '';
    const m = Math.floor(cooldownSec / 60);
    const s = cooldownSec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div style={S.page}>
      {toast && (
        <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 9999, background: toast.ok ? 'rgba(26,58,107,0.95)' : 'rgba(127,29,29,0.95)', border: `1px solid ${toast.ok ? 'rgba(74,122,181,0.5)' : 'rgba(239,68,68,0.5)'}`, borderRadius: 10, padding: '12px 20px', color: '#fff', fontSize: 14 }}>
          {toast.msg}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 8, flexWrap: 'wrap' }}>
        <h2 style={{ color: '#fff', fontSize: 22, fontWeight: 700, margin: 0 }}>📐 Замеры</h2>
        <button
          style={{ background: 'rgba(26,58,107,0.8)', border: '1px solid rgba(74,122,181,0.4)', borderRadius: 8, color: '#fff', padding: '7px 16px', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}
          onClick={() => {
            const title = prompt('Название замера:');
            if (!title) return;
            const height = prompt('Высота (мм), необязательно:');
            const city = prompt('Город, необязательно:');
            const notes = prompt('Примечания, необязательно:');
            api.post('/measurements', { title, height: height || null, city: city || null, notes: notes || null })
              .then(() => { showToast('✅ Замер добавлен!'); load(); })
              .catch(e => showToast(e.response?.data?.error || 'Ошибка', false));
          }}
        >
          ➕ Добавить замер
        </button>
        {cooldownSec > 0 && (
          <div style={{ background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 8, padding: '6px 14px', color: '#f59e0b', fontSize: 13 }}>
            ⏳ Следующий замер через: <strong>{formatCooldown()}</strong>
          </div>
        )}
        {myAccepted.length > 0 && (
          <div style={{ background: 'rgba(74,157,212,0.15)', border: '1px solid rgba(74,157,212,0.3)', borderRadius: 8, padding: '6px 14px', color: '#4a9fd4', fontSize: 13 }}>
            📋 Принятых: {myAccepted.length}
          </div>
        )}
      </div>

      <div style={{ color: '#6b7280', fontSize: 12, marginBottom: 16 }}>
        Отображаются ВСЕ замеры платформы. Нельзя принять более 1 замера за 10 минут.
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <input style={{ ...S.input, width: 220 }} placeholder="🔍 Поиск по №, названию, городу..." value={search} onChange={e => setSearch(e.target.value)} />
        <select style={S.select} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">Все статусы</option>
          <option value="pending">Ожидает (доступны для принятия)</option>
          <option value="accepted">Принят</option>
          <option value="completed">Выполнен</option>
          <option value="cancelled">Отменён</option>
        </select>
        {blacklist.length > 0 && (
          <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, padding: '6px 12px', color: '#f87171', fontSize: 12 }}>
            🚫 Черный список: {blacklist.length} чел.
            <button onClick={() => { setBlacklist([]); localStorage.removeItem('meas_blacklist'); }} style={{ marginLeft: 8, background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: 11 }}>
              очистить
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div style={S.card}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.07)', background: 'rgba(255,255,255,0.02)' }}>
                {['ID', 'Название', 'Заказчик', 'Дата', 'Высота', 'Город', 'Статус', 'Действия'].map(h => (
                  <th key={h} style={{ padding: '11px 14px', textAlign: 'left', color: '#6b7280', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: '#6b7280' }}>Загрузка...</td></tr>}
              {!loading && filtered.length === 0 && (
                <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: '#6b7280' }}>Замеров нет</td></tr>
              )}
              {filtered.map(m => {
                const st = STATUS_MAP[m.status] || { label: m.status, color: '#6b7280' };
                const isMyAccepted = String(m.accepted_by) === String(user?.id) && m.status === 'accepted';
                return (
                  <tr key={m.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', background: isMyAccepted ? 'rgba(74,157,212,0.05)' : 'transparent' }}>
                    <td style={{ padding: '11px 14px', color: '#4a7ab5', fontSize: 13, fontWeight: 600 }}>#{m.id}</td>
                    <td style={{ padding: '11px 14px', color: '#e5e7eb', fontSize: 13 }}>{m.title || '—'}</td>
                    <td style={{ padding: '11px 14px', fontSize: 12 }}>
                      <div style={{ color: '#fff' }}>{m.requester_name || '—'}</div>
                      <div style={{ color: '#9ca3af', fontSize: 11 }}>#{m.requester_id}</div>
                    </td>
                    <td style={{ padding: '11px 14px', color: '#6b7280', fontSize: 12, whiteSpace: 'nowrap' }}>{m.created_at?.slice(0, 10)}</td>
                    <td style={{ padding: '11px 14px', color: '#9ca3af', fontSize: 12 }}>{m.height ? `${m.height} мм` : '—'}</td>
                    <td style={{ padding: '11px 14px', color: '#9ca3af', fontSize: 12 }}>{m.city || '—'}</td>
                    <td style={{ padding: '11px 14px' }}>
                      <span style={{ background: st.color + '22', color: st.color, padding: '3px 9px', borderRadius: 20, fontSize: 11, fontWeight: 600 }}>
                        {st.label}
                      </span>
                      {m.status === 'accepted' && m.accepted_by && (
                        <div style={{ color: '#6b7280', fontSize: 10, marginTop: 2 }}>
                          принял #{m.accepted_by}{isMyAccepted ? ' (вы)' : ''}
                        </div>
                      )}
                      {m.status === 'completed' && m.completed_by && (
                        <div style={{ color: '#6b7280', fontSize: 10, marginTop: 2 }}>выполнил #{m.completed_by}</div>
                      )}
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        <button style={{ ...S.btn(), padding: '5px 8px', fontSize: 12 }} onClick={() => setDetail(m)}>👁️</button>

                        {m.status === 'pending' && (
                          <button
                            style={{ ...S.btn(canAccept(m) ? '#15803d' : '#374151'), padding: '5px 10px', fontSize: 11, opacity: canAccept(m) ? 1 : 0.5 }}
                            disabled={!canAccept(m)}
                            onClick={() => accept(m)}
                            title={cooldownSec > 0 ? `Кулдаун: ${formatCooldown()}` : 'Принять замер'}
                          >
                            ✅ Принять
                          </button>
                        )}

                        {isMyAccepted && (
                          <button style={{ ...S.btn('#4a9fd4'), padding: '5px 10px', fontSize: 11 }} onClick={() => complete(m)}>
                            🏁 Выполнено
                          </button>
                        )}

                        {m.status === 'pending' && !blacklist.includes(m.requester_id) && (
                          <button style={{ ...S.btn('rgba(239,68,68,0.15)'), border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', padding: '5px 8px', fontSize: 11 }}
                            onClick={() => addToBlacklist(m.requester_id)} title="Скрыть заказчика из замеров">
                            🚫
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal */}
      {detail && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div style={{ background: '#0d1420', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 14, maxWidth: 520, width: '100%', maxHeight: '85vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
              <span style={{ color: '#fff', fontWeight: 700 }}>📐 Замер #{detail.id}</span>
              <button onClick={() => setDetail(null)} style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', fontSize: 22 }}>×</button>
            </div>
            <div style={{ padding: 20 }}>
              {[
                ['Название', detail.title],
                ['Заказчик', `${detail.requester_name || '—'} (ID: #${detail.requester_id})`],
                ['Статус', STATUS_MAP[detail.status]?.label || detail.status],
                ['Город', detail.city || '—'],
                ['Адрес', detail.address || '—'],
                ['Высота', detail.height ? `${detail.height} мм` : '—'],
                ['Дата заявки', detail.created_at?.slice(0, 16)?.replace('T', ' ')],
                ['Авто-отклонение', detail.auto_reject_at?.slice(0, 16)?.replace('T', ' ') || '—'],
                ['Примечания', detail.notes || '—'],
              ].map(([k, v]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                  <span style={{ color: '#6b7280', fontSize: 12 }}>{k}</span>
                  <span style={{ color: '#e5e7eb', fontSize: 13, textAlign: 'right', maxWidth: 280 }}>{v}</span>
                </div>
              ))}
              <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
                {detail.status === 'pending' && (
                  <button style={S.btn(canAccept(detail) ? '#15803d' : '#374151')}
                    disabled={!canAccept(detail)} onClick={() => { accept(detail); setDetail(null); }}>
                    ✅ Принять замер
                  </button>
                )}
                <button style={S.btn('#374151')} onClick={() => setDetail(null)}>Закрыть</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}