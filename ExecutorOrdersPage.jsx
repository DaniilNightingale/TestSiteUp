import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';

const S = {
  page: { color: '#e5e7eb' },
  card: { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 12 },
  input: { background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', padding: '8px 12px', fontSize: 14, outline: 'none', boxSizing: 'border-box', width: '100%' },
  select: { background: '#0d1420', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', padding: '8px 12px', fontSize: 14, outline: 'none' },
  btn: (c = '#1a3a6b') => ({ background: c, border: 'none', borderRadius: 7, color: '#fff', padding: '7px 14px', cursor: 'pointer', fontSize: 13, fontWeight: 500 }),
  iconBtn: () => ({ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 6, color: '#e5e7eb', padding: '5px 8px', cursor: 'pointer', fontSize: 14 }),
};

const STATUS_OPTIONS = [
  { value: 'pending_payment', label: 'Ждёт оплаты', color: '#6b7280' },
  { value: 'payment_check',  label: 'Проверка оплаты', color: '#f59e0b' },
  { value: 'paid',           label: 'Оплачен', color: '#4a7ab5' },
  { value: 'in_progress',    label: 'В работе', color: '#a78bfa' },
  { value: 'done',           label: 'Выполнен', color: '#22c55e' },
  { value: 'shipping',       label: 'Отправлен', color: '#38bdf8' },
  { value: 'received',       label: 'Получен', color: '#34d399' },
  { value: 'cancelled',      label: 'Отменён', color: '#ef4444' },
  { value: 'dispute',        label: 'Спор', color: '#fb923c' },
];

function statusBadge(status) {
  const s = STATUS_OPTIONS.find(o => o.value === status) || { label: status, color: '#6b7280' };
  return (
    <span style={{ background: s.color + '22', color: s.color, padding: '3px 9px', borderRadius: 20, fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap' }}>
      {s.label}
    </span>
  );
}

function Modal({ title, onClose, children, width = 600 }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 14, width: '100%', maxWidth: width, maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
          <span style={{ color: '#fff', fontWeight: 700, fontSize: 16 }}>{title}</span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', fontSize: 22, lineHeight: 1 }}>×</button>
        </div>
        <div style={{ padding: 20 }}>{children}</div>
      </div>
    </div>
  );
}

export default function ExecutorOrdersPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusF, setStatusF] = useState('');
  const [detail, setDetail] = useState(null);
  const [toast, setToast] = useState('');

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(''), 2500); };

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusF) params.status = statusF;
      const { data } = await api.get('/orders', { params });
      // Фильтруем только заказы где executor_id совпадает с текущим исполнителем
      const all = data.orders || data || [];
      setOrders(all.filter(o => !o.executor_id || String(o.executor_id) === String(user?.id)));
    } catch { setOrders([]); }
    setLoading(false);
  };

  useEffect(() => { load(); }, [statusF]);

  const updateStatus = async (id, status) => {
    try {
      await api.put(`/orders/${id}/status`, { status });
      showToast('✅ Статус изменён');
      load();
    } catch (e) { alert(e.response?.data?.error || 'Ошибка'); }
  };

  const deleteOrder = async (id) => {
    if (!confirm('Скрыть заказ из списка?')) return;
    try { await api.delete(`/orders/${id}`); showToast('✅ Удалён'); load(); } catch {}
  };

  const filtered = orders.filter(o =>
    !search
    || String(o.id).includes(search)
    || (o.title || '').toLowerCase().includes(search.toLowerCase())
    || (o.buyer_name || '').toLowerCase().includes(search.toLowerCase())
    || String(o.buyer_id || '').includes(search)
  );

  return (
    <div style={S.page}>
      {toast && (
        <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 9999, background: 'rgba(26,58,107,0.95)', border: '1px solid rgba(74,122,181,0.5)', borderRadius: 10, padding: '12px 20px', color: '#fff', fontSize: 14 }}>
          {toast}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
        <h2 style={{ color: '#fff', fontSize: 22, fontWeight: 700, margin: 0 }}>📦 Мои заказы</h2>
        <span style={{ background: '#1a3a6b44', color: '#93c5fd', padding: '3px 10px', borderRadius: 20, fontSize: 12 }}>
          Исполнитель ID: #{user?.id}
        </span>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <input style={{ ...S.input, width: 240 }} placeholder="🔍 Поиск по №, названию, покупателю..." value={search} onChange={e => setSearch(e.target.value)} />
        <select style={S.select} value={statusF} onChange={e => setStatusF(e.target.value)}>
          <option value="">Все статусы</option>
          {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      {/* Table */}
      <div style={S.card}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.07)', background: 'rgba(255,255,255,0.02)' }}>
                {['ID', 'Название', 'Покупатель', 'ID Покупателя', 'Исполнитель ID', 'Цена', 'Статус', 'Дата', 'Примечание', 'Действия'].map(h => (
                  <th key={h} style={{ padding: '11px 14px', textAlign: 'left', color: '#6b7280', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={10} style={{ padding: 40, textAlign: 'center', color: '#6b7280' }}>Загрузка...</td></tr>}
              {!loading && filtered.length === 0 && (
                <tr><td colSpan={10} style={{ padding: 40, textAlign: 'center', color: '#6b7280' }}>
                  Заказов нет. Заказы появятся здесь, когда покупатели выберут вас исполнителем.
                </td></tr>
              )}
              {filtered.map(o => (
                <tr key={o.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                  <td style={{ padding: '11px 14px', color: '#4a7ab5', fontSize: 13, fontWeight: 600 }}>#{o.id}</td>
                  <td style={{ padding: '11px 14px', color: '#e5e7eb', fontSize: 13, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.title || '—'}</td>
                  <td style={{ padding: '11px 14px', color: '#fff', fontSize: 13 }}>{o.buyer_name || '—'}</td>
                  <td style={{ padding: '11px 14px', color: '#9ca3af', fontSize: 12 }}>
                    {o.buyer_id ? <span style={{ color: '#93c5fd', cursor: 'pointer', textDecoration: 'underline' }}>#{o.buyer_id}</span> : '—'}
                  </td>
                  <td style={{ padding: '11px 14px' }}>
                    <span style={{ background: '#1a3a6b44', color: '#93c5fd', padding: '2px 8px', borderRadius: 10, fontSize: 11, fontWeight: 600 }}>
                      #{o.executor_id || user?.id}
                    </span>
                  </td>
                  <td style={{ padding: '11px 14px', color: '#22c55e', fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {Number(o.final_amount || o.total_amount || 0).toLocaleString('ru-RU')} ₽
                  </td>
                  <td style={{ padding: '11px 14px' }}>
                    <select
                      value={o.status}
                      onChange={e => updateStatus(o.id, e.target.value)}
                      style={{ ...S.select, padding: '4px 8px', fontSize: 12, width: 'auto' }}
                    >
                      {STATUS_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                    </select>
                  </td>
                  <td style={{ padding: '11px 14px', color: '#6b7280', fontSize: 12, whiteSpace: 'nowrap' }}>{o.created_at?.slice(0, 10)}</td>
                  <td style={{ padding: '11px 14px', color: '#9ca3af', fontSize: 12, maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.notes || '—'}</td>
                  <td style={{ padding: '11px 14px' }}>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button style={S.iconBtn()} title="Подробнее" onClick={() => setDetail(o)}>👁️</button>
                      <button
                        style={{ ...S.iconBtn(), color: '#60a5fa' }}
                        title="Написать покупателю"
                        onClick={() => navigate(`/chats?order=${o.id}&buyer=${o.buyer_id}`)}
                      >💬</button>
                      <button style={{ ...S.iconBtn(), color: '#f87171' }} title="Удалить" onClick={() => deleteOrder(o.id)}>🗑️</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal */}
      {detail && (
        <Modal title={`📦 Заказ #${detail.id}`} onClose={() => setDetail(null)} width={600}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              ['ID заказа', `#${detail.id}`],
              ['Покупатель', `${detail.buyer_name || '—'} (ID: ${detail.buyer_id || '—'})`],
              ['Исполнитель', `ID: #${detail.executor_id || user?.id}`],
              ['Статус', STATUS_OPTIONS.find(o => o.value === detail.status)?.label || detail.status],
              ['Сумма', `${Number(detail.total_amount || 0).toLocaleString('ru-RU')} ₽`],
              ['Финальная', `${Number(detail.final_amount || detail.total_amount || 0).toLocaleString('ru-RU')} ₽`],
              ['Дата', detail.created_at?.slice(0, 16)?.replace('T', ' ')],
              ['Город', detail.city || detail.buyer_city || '—'],
            ].map(([k, v]) => (
              <div key={k} style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: '10px 12px' }}>
                <div style={{ color: '#6b7280', fontSize: 11, marginBottom: 3 }}>{k}</div>
                <div style={{ color: '#fff', fontSize: 13 }}>{v}</div>
              </div>
            ))}
          </div>
          {detail.notes && (
            <div style={{ marginTop: 10, background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: '10px 12px' }}>
              <div style={{ color: '#6b7280', fontSize: 11, marginBottom: 3 }}>Примечание</div>
              <div style={{ color: '#e5e7eb', fontSize: 13 }}>{detail.notes}</div>
            </div>
          )}
          <div style={{ marginTop: 14, display: 'flex', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <label style={{ color: '#9ca3af', fontSize: 12, display: 'block', marginBottom: 5 }}>Изменить статус:</label>
              <select style={{ ...S.select, width: '100%' }} value={detail.status}
                onChange={e => { updateStatus(detail.id, e.target.value); setDetail({ ...detail, status: e.target.value }); }}>
                {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <button style={{ ...S.btn('#374151'), alignSelf: 'flex-end' }} onClick={() => setDetail(null)}>Закрыть</button>
          </div>
        </Modal>
      )}
    </div>
  );
}