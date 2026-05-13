import React, { useState, useEffect } from 'react';
import api from '../utils/api';

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/notifications').then(r => {
      setItems(r.data?.notifications || r.data || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const markRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setItems(ns => ns.map(n => n.id === id ? { ...n, is_read: 1 } : n));
    } catch {}
  };

  const markAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setItems(ns => ns.map(n => ({ ...n, is_read: 1 })));
    } catch {}
  };

  const unread = items.filter(n => !n.is_read).length;

  return (
    <div style={{ maxWidth: 700 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 10 }}>
        <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 700, margin: 0 }}>
          🔔 Уведомления {unread > 0 && <span style={{ background: '#ef4444', color: '#fff', borderRadius: 12, padding: '2px 8px', fontSize: 14, marginLeft: 8 }}>{unread}</span>}
        </h1>
        {unread > 0 && (
          <button onClick={markAllRead} style={{ padding: '7px 14px', background: 'rgba(26,58,107,0.6)', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 7, color: '#fff', fontSize: 13, cursor: 'pointer' }}>
            ✅ Прочитать все
          </button>
        )}
      </div>

      {loading ? (
        <div style={{ color: '#6b7280', textAlign: 'center', padding: '60px 0' }}>⏳ Загрузка...</div>
      ) : items.length === 0 ? (
        <div style={{ color: '#6b7280', textAlign: 'center', padding: '60px 0' }}>
          <div style={{ fontSize: 40, marginBottom: 10 }}>🔔</div>
          <div>Уведомлений нет</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map(n => (
            <div
              key={n.id}
              onClick={() => !n.is_read && markRead(n.id)}
              style={{
                background: n.is_read ? 'rgba(255,255,255,0.02)' : 'rgba(26,58,107,0.2)',
                border: n.is_read ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(74,122,181,0.3)',
                borderRadius: 12, padding: '14px 18px', cursor: n.is_read ? 'default' : 'pointer',
                display: 'flex', gap: 14, alignItems: 'flex-start',
              }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: n.is_read ? 'transparent' : '#4a7ab5', marginTop: 6, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ color: n.is_read ? '#9ca3af' : '#fff', fontSize: 14, fontWeight: n.is_read ? 400 : 600, marginBottom: 3 }}>
                  {n.title}
                </div>
                {n.body && <div style={{ color: '#6b7280', fontSize: 13, lineHeight: 1.5 }}>{n.body}</div>}
                <div style={{ color: '#4b5563', fontSize: 11, marginTop: 5 }}>{n.created_at?.slice(0, 16)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
