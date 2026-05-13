import React, { useState, useEffect } from 'react';
import api from '../../utils/api';

const btn = (c) => ({ padding: '7px 14px', background: c || 'rgba(26,58,107,0.6)', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 7, color: '#fff', fontSize: 13, cursor: 'pointer', fontWeight: 500 });
const STATUS_COLORS = { 'ожидает ответа': '#f59e0b', 'принято к исполнению': '#4a7ab5', 'на реализации': '#22c55e', 'продано': '#a855f7', 'отклонено': '#ef4444' };

export default function DealerRequestsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dealer/requests').then(r => setItems(r.data?.requests || r.data || [])).catch(() => {});
    setLoading(false);
  }, []);

  return (
    <div>
      <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 700, marginBottom: 24 }}>📋 Запросы товаров</h1>
      {loading ? (
        <div style={{ color: '#6b7280', textAlign: 'center', padding: '60px 0' }}>⏳ Загрузка...</div>
      ) : items.length === 0 ? (
        <div style={{ color: '#6b7280', textAlign: 'center', padding: '60px 0' }}>
          <div style={{ fontSize: 40, marginBottom: 10 }}>📋</div>
          <div>Запросов нет. Добавьте товары в корзину и запросите их на реализацию.</div>
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                {['ID', 'Товар', 'Исполнитель', 'Цена', 'Дата', 'Статус'].map(h => (
                  <th key={h} style={{ padding: '10px 12px', color: '#9ca3af', fontWeight: 600, textAlign: 'left' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((r, i) => (
                <tr key={r.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)' }}>
                  <td style={{ padding: '9px 12px', color: '#6b7280' }}>#{r.id}</td>
                  <td style={{ padding: '9px 12px', color: '#e5e7eb' }}>{r.product_name || r.name || '—'}</td>
                  <td style={{ padding: '9px 12px', color: '#93c5fd' }}>#{r.executor_id}</td>
                  <td style={{ padding: '9px 12px', color: '#4a7ab5' }}>{r.price ? `${r.price} ₽` : '—'}</td>
                  <td style={{ padding: '9px 12px', color: '#6b7280' }}>{r.created_at?.slice(0, 10)}</td>
                  <td style={{ padding: '9px 12px' }}>
                    <span style={{ padding: '3px 9px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: `${STATUS_COLORS[r.status] || '#6b7280'}22`, color: STATUS_COLORS[r.status] || '#9ca3af', border: `1px solid ${STATUS_COLORS[r.status] || '#6b7280'}44` }}>
                      {r.status || 'ожидает ответа'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
