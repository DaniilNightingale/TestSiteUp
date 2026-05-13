import React, { useEffect, useState } from 'react';
import api from '../../utils/api';

const S = {
  page:  { background: '#080d14', minHeight: '100vh', padding: '24px 20px', fontFamily: "'Segoe UI', sans-serif", color: '#e5e7eb' },
  card:  { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12 },
  btn:   (c) => ({ padding: '7px 16px', background: c || 'rgba(26,58,107,0.6)', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 7, color: '#fff', fontSize: 12, cursor: 'pointer', fontWeight: 500 }),
  input: { width: '100%', padding: '9px 12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8, color: '#fff', fontSize: 14, outline: 'none', boxSizing: 'border-box' },
};

const STATUS_COLORS = {
  'pending':          { bg: 'rgba(245,158,11,0.15)', color: '#f59e0b', label: '⏳ Ожидает ответа' },
  'dealer_pending':   { bg: 'rgba(245,158,11,0.15)', color: '#f59e0b', label: '⏳ Ожидает ответа' },
  'approved':         { bg: 'rgba(34,197,94,0.15)',  color: '#22c55e', label: '✅ Одобрено' },
  'rejected':         { bg: 'rgba(239,68,68,0.15)',  color: '#ef4444', label: '❌ Отклонено' },
  'на реализации':    { bg: 'rgba(74,122,181,0.15)', color: '#4a7ab5', label: '📦 На реализации' },
  'продано':          { bg: 'rgba(168,85,247,0.15)', color: '#a855f7', label: '💰 Продано' },
};

function StatusBadge({ status }) {
  const s = STATUS_COLORS[status] || { bg: 'rgba(107,114,128,0.15)', color: '#9ca3af', label: status || '—' };
  return (
    <span style={{ background: s.bg, color: s.color, padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600, border: `1px solid ${s.color}33` }}>
      {s.label}
    </span>
  );
}

/* ── Модальное окно запроса ─────────────────────────────────────────────── */
function RequestModal({ request, onClose, onAction }) {
  if (!request) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 16, maxWidth: 520, width: '100%', padding: 28, position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, ...S.btn('rgba(220,38,38,0.15)'), color: '#f87171' }}>✕</button>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 20 }}>📦 Запрос на реализацию #{request.id}</h3>

        <div style={{ display: 'grid', gap: 10, marginBottom: 20 }}>
          <div style={{ display: 'flex', gap: 10 }}>
            <span style={{ color: '#6b7280', width: 130, flexShrink: 0 }}>Диллер:</span>
            <span style={{ color: '#93c5fd', fontWeight: 600 }}>{request.dealer_name || `#${request.dealer_id}`}</span>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <span style={{ color: '#6b7280', width: 130, flexShrink: 0 }}>Товар:</span>
            <span style={{ color: '#fff' }}>{request.product_name}</span>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <span style={{ color: '#6b7280', width: 130, flexShrink: 0 }}>Количество:</span>
            <span style={{ color: '#fff' }}>{request.quantity} шт.</span>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <span style={{ color: '#6b7280', width: 130, flexShrink: 0 }}>Базовая цена:</span>
            <span style={{ color: '#4a7ab5', fontWeight: 700 }}>{request.price || request.base_price || '—'} ₽</span>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <span style={{ color: '#6b7280', width: 130, flexShrink: 0 }}>Дата запроса:</span>
            <span style={{ color: '#9ca3af' }}>{request.created_at?.slice(0, 10)}</span>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span style={{ color: '#6b7280', width: 130, flexShrink: 0 }}>Статус:</span>
            <StatusBadge status={request.status} />
          </div>
        </div>

        {(request.status === 'dealer_pending' || request.status === 'pending') && (
          <div style={{ display: 'flex', gap: 12, padding: '16px 0 0', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
            <button
              style={{ ...S.btn('rgba(34,197,94,0.2)'), flex: 1, padding: '10px 0', justifyContent: 'center', display: 'flex' }}
              onClick={() => onAction(request.id, 'approved')}
            >
              ✅ Одобрить запрос
            </button>
            <button
              style={{ ...S.btn('rgba(239,68,68,0.2)'), flex: 1, padding: '10px 0', justifyContent: 'center', display: 'flex', color: '#f87171' }}
              onClick={() => onAction(request.id, 'rejected')}
            >
              ❌ Отклонить
            </button>
          </div>
        )}
        {request.status === 'approved' && (
          <div style={{ padding: '14px', background: 'rgba(34,197,94,0.08)', borderRadius: 8, color: '#22c55e', fontSize: 13, textAlign: 'center' }}>
            ✅ Запрос одобрен. Товар добавлен в наличие у диллера.
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Основная страница ────────────────────────────────────────────────── */
export default function ExecutorDealerRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('all');

  const load = async () => {
    try {
      const { data } = await api.get('/executor/dealer-requests');
      setRequests(data?.requests || data || []);
    } catch {
      setRequests([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleAction = async (requestId, action) => {
    try {
      await api.put(`/executor/dealer-requests/${requestId}`, { status: action });
      load();
      setSelected(null);
      alert(action === 'approved' ? '✅ Запрос одобрен! Товар добавлен в кабинет диллера.' : '❌ Запрос отклонён.');
    } catch (e) {
      alert(e.response?.data?.error || 'Ошибка');
    }
  };

  const handleSeed = async () => {
    try {
      await api.post('/executor/dealer-requests/seed');
      load();
    } catch {}
  };

  const filtered = filter === 'all' ? requests : requests.filter(r => r.status === filter || (filter === 'pending' && (r.status === 'dealer_pending' || r.status === 'pending')));

  return (
    <div style={S.page}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <h2 style={{ color: '#fff', fontSize: 22, fontWeight: 700, margin: 0 }}>📦 Запросы на реализацию (от диллеров)</h2>
        <button style={S.btn('rgba(34,197,94,0.12)')} onClick={handleSeed}>🧪 Тест. данные</button>
      </div>

      {/* Фильтр статуса */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {[
          { key: 'all',     label: 'Все' },
          { key: 'pending', label: '⏳ Ожидают ответа' },
          { key: 'approved', label: '✅ Одобрено' },
          { key: 'rejected', label: '❌ Отклонено' },
        ].map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            style={{ ...S.btn(filter === f.key ? '#1a3a6b' : 'rgba(255,255,255,0.04)'), fontSize: 12, border: filter === f.key ? '1px solid #4a7ab5' : '1px solid rgba(255,255,255,0.08)' }}
          >
            {f.label}
          </button>
        ))}
        <span style={{ color: '#6b7280', fontSize: 13, marginLeft: 'auto', alignSelf: 'center' }}>
          {filtered.length} запрос(ов)
        </span>
      </div>

      {loading ? (
        <div style={{ color: '#6b7280', textAlign: 'center', padding: '60px 0' }}>⏳ Загрузка...</div>
      ) : filtered.length === 0 ? (
        <div style={{ ...S.card, textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: 48, marginBottom: 14 }}>📋</div>
          <div style={{ color: '#6b7280', fontSize: 15 }}>Нет запросов на реализацию</div>
          <div style={{ color: '#4b5563', fontSize: 13, marginTop: 8 }}>Диллеры ещё не запрашивали ваши товары</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map(req => (
            <div
              key={req.id}
              style={{ ...S.card, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 16, cursor: 'pointer', transition: 'background 0.15s' }}
              onClick={() => setSelected(req)}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
              onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
            >
              <div style={{ width: 48, height: 48, borderRadius: 8, background: '#0d1420', overflow: 'hidden', flexShrink: 0 }}>
                {req.cover_photo
                  ? <img src={req.cover_photo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
                  : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>📦</div>}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ color: '#fff', fontWeight: 600, fontSize: 14, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {req.product_name || `Товар #${req.product_id}`}
                </div>
                <div style={{ color: '#9ca3af', fontSize: 12 }}>
                  Диллер: <span style={{ color: '#93c5fd' }}>{req.dealer_name || `#${req.dealer_id}`}</span>
                  {' · '}{req.quantity} шт.{' · '}{req.created_at?.slice(0, 10)}
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ color: '#4a7ab5', fontWeight: 700, fontSize: 15, marginBottom: 8 }}>{req.price || req.base_price || '—'} ₽</div>
                <StatusBadge status={req.status} />
              </div>
              {(req.status === 'dealer_pending' || req.status === 'pending') && (
                <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                  <button
                    style={{ ...S.btn('rgba(34,197,94,0.2)'), fontSize: 12 }}
                    onClick={e => { e.stopPropagation(); handleAction(req.id, 'approved'); }}
                  >✅</button>
                  <button
                    style={{ ...S.btn('rgba(239,68,68,0.15)'), fontSize: 12, color: '#f87171' }}
                    onClick={e => { e.stopPropagation(); handleAction(req.id, 'rejected'); }}
                  >❌</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {selected && <RequestModal request={selected} onClose={() => setSelected(null)} onAction={handleAction} />}
    </div>
  );
}
