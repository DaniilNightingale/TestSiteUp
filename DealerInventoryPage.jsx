import React, { useEffect, useState } from 'react';
import api from '../utils/api';

const S = {
  page:  { background: '#080d14', minHeight: '100vh', padding: '24px 20px', fontFamily: "'Segoe UI', sans-serif", color: '#e5e7eb' },
  card:  { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12 },
  btn:   (c) => ({ padding: '7px 16px', background: c || 'rgba(26,58,107,0.6)', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 7, color: '#fff', fontSize: 12, cursor: 'pointer', fontWeight: 500 }),
  input: { width: '100%', padding: '9px 12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8, color: '#fff', fontSize: 14, outline: 'none', boxSizing: 'border-box' },
};

const STATUS = {
  'dealer_pending': { color: '#f59e0b', label: '⏳ Ожидает ответа' },
  'pending':        { color: '#f59e0b', label: '⏳ Ожидает ответа' },
  'approved':       { color: '#22c55e', label: '✅ Одобрено' },
  'active':         { color: '#22c55e', label: '✅ На реализации' },
  'rejected':       { color: '#ef4444', label: '❌ Отклонено' },
  'продано':        { color: '#a855f7', label: '💰 Продано' },
};

function StatusBadge({ status }) {
  const s = STATUS[status] || { color: '#9ca3af', label: status || '—' };
  return (
    <span style={{ background: `${s.color}22`, color: s.color, padding: '3px 9px', borderRadius: 20, fontSize: 11, fontWeight: 600, border: `1px solid ${s.color}44` }}>
      {s.label}
    </span>
  );
}

function EditModal({ item, onClose, onSave }) {
  const [form, setForm] = useState({ sale_price: item?.sale_price || '', stock: item?.stock || 0 });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 16, maxWidth: 400, width: '100%', padding: 28, position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, ...S.btn('rgba(220,38,38,0.15)'), color: '#f87171' }}>✕</button>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 20 }}>✏️ Редактировать: {item?.product_name}</h3>
        <div style={{ display: 'grid', gap: 14 }}>
          <div>
            <label style={{ color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block' }}>Цена продажи (₽) *</label>
            <input style={S.input} type="number" value={form.sale_price} onChange={e => set('sale_price', e.target.value)} placeholder="Ваша цена продажи..." />
          </div>
          <div>
            <label style={{ color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block' }}>Количество в наличии</label>
            <input style={S.input} type="number" min="0" value={form.stock} onChange={e => set('stock', e.target.value)} />
          </div>
          <div style={{ background: 'rgba(74,122,181,0.07)', borderRadius: 8, padding: '10px 14px' }}>
            <div style={{ color: '#6b7280', fontSize: 11 }}>Базовая цена исполнителя</div>
            <div style={{ color: '#9ca3af', fontSize: 14, fontWeight: 600 }}>{item?.base_price || item?.price || '—'} ₽</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          <button style={S.btn('rgba(34,197,94,0.2)')} onClick={() => onSave(item.id, form)}>💾 Сохранить</button>
          <button style={S.btn('rgba(255,255,255,0.05)')} onClick={onClose}>Отмена</button>
        </div>
      </div>
    </div>
  );
}

export default function DealerInventoryPage() {
  const [products, setProducts] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editItem, setEditItem] = useState(null);
  const [activeTab, setActiveTab] = useState('inventory');

  const load = async () => {
    try {
      const [inv, req] = await Promise.all([
        api.get('/dealer/products'),
        api.get('/dealer/requests'),
      ]);
      setProducts(inv.data?.products || []);
      setRequests(req.data?.requests || []);
    } catch (e) {
      console.error('Load error:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const save = async (id, form) => {
    await api.put(`/dealer/products/${id}`, form).catch(() => {});
    setEditItem(null);
    load();
  };

  const del = async (id) => {
    if (!confirm('Удалить товар из наличия?')) return;
    await api.delete(`/dealer/products/${id}`).catch(() => {});
    load();
  };

  const handleSeed = async () => {
    try {
      await api.post('/dealer/seed');
      load();
      alert('✅ Тестовые данные загружены!');
    } catch (e) {
      alert(e.response?.data?.message || 'Ошибка загрузки тестовых данных');
    }
  };

  const printReport = () => {
    const rows = products.map(p =>
      `<tr><td>${p.id}</td><td>${p.product_name}</td><td>${p.base_price||'—'} ₽</td><td>${p.sale_price||'—'} ₽</td><td>${p.stock||0} шт.</td><td>${p.executor_name||'—'}</td></tr>`
    ).join('');
    const html = `<html><head><title>Отчёт наличия</title><style>body{font-family:Arial;margin:20px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ddd;padding:8px;text-align:left}th{background:#f2f2f2}</style></head>
    <body><h2>Наличие товара — NIGHTINGALE EMPIRE</h2><p>Дата: ${new Date().toLocaleDateString('ru')}</p>
    <table><tr><th>ID</th><th>Товар</th><th>Базовая цена</th><th>Цена продажи</th><th>В наличии</th><th>Исполнитель</th></tr>${rows}</table></body></html>`;
    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
    w.print();
  };

  const pendingCount = requests.filter(r => r.status === 'dealer_pending' || r.status === 'pending').length;

  return (
    <div style={S.page}>
      {/* Заголовок */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <h2 style={{ color: '#fff', fontSize: 22, fontWeight: 700, margin: 0 }}>📦 Кабинет товаров</h2>
        <div style={{ display: 'flex', gap: 10 }}>
          <button style={S.btn('rgba(34,197,94,0.1)')} onClick={handleSeed}>🧪 Тест. данные</button>
          <button style={S.btn('rgba(74,122,181,0.2)')} onClick={printReport}>🖨 Отчёт</button>
        </div>
      </div>

      {/* Вкладки */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 24, background: 'rgba(255,255,255,0.03)', borderRadius: 10, padding: 4, width: 'fit-content' }}>
        {[
          { key: 'inventory', label: `📦 Наличие (${products.length})` },
          { key: 'requests',  label: `📋 Запросы ${pendingCount > 0 ? `(⏳${pendingCount})` : `(${requests.length})`}` },
        ].map(t => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            style={{
              padding: '8px 18px', borderRadius: 8, fontSize: 13, cursor: 'pointer', fontWeight: 500, border: 'none',
              background: activeTab === t.key ? '#1a3a6b' : 'transparent',
              color: activeTab === t.key ? '#fff' : '#9ca3af',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ color: '#6b7280', textAlign: 'center', padding: '60px 0' }}>⏳ Загрузка...</div>
      ) : activeTab === 'inventory' ? (
        /* ── Наличие товара ──────────────────────────────────────────── */
        products.length === 0 ? (
          <div style={{ ...S.card, textAlign: 'center', padding: '60px 20px' }}>
            <div style={{ fontSize: 48, marginBottom: 14 }}>📦</div>
            <div style={{ color: '#6b7280', fontSize: 15, marginBottom: 8 }}>Нет товаров на реализации</div>
            <div style={{ color: '#4b5563', fontSize: 13 }}>Добавьте товары в корзину и запросите на реализацию</div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 16 }}>
            {products.map(p => (
              <div key={p.id} style={{ ...S.card, overflow: 'hidden' }}>
                <div style={{ height: 120, background: '#0d1420', position: 'relative' }}>
                  {p.cover_photo
                    ? <img src={p.cover_photo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
                    : <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32 }}>📦</div>}
                  <div style={{ position: 'absolute', top: 8, right: 8 }}>
                    <StatusBadge status={p.status} />
                  </div>
                </div>
                <div style={{ padding: '14px' }}>
                  <div style={{ color: '#fff', fontWeight: 600, fontSize: 14, marginBottom: 10 }}>{p.product_name}</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                    <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 6, padding: '8px 10px' }}>
                      <div style={{ color: '#6b7280', fontSize: 10, marginBottom: 3 }}>Базовая цена</div>
                      <div style={{ color: '#9ca3af', fontSize: 13, fontWeight: 600 }}>{p.base_price || '—'} ₽</div>
                    </div>
                    <div style={{ background: 'rgba(74,122,181,0.08)', borderRadius: 6, padding: '8px 10px' }}>
                      <div style={{ color: '#6b7280', fontSize: 10, marginBottom: 3 }}>Цена продажи</div>
                      <div style={{ color: '#4a7ab5', fontSize: 13, fontWeight: 700 }}>{p.sale_price || '—'} ₽</div>
                    </div>
                  </div>
                  <div style={{ color: '#9ca3af', fontSize: 12, marginBottom: 12 }}>
                    📦 В наличии: <span style={{ color: '#fff', fontWeight: 600 }}>{p.stock || 0} шт.</span>
                    {p.executor_name && <span style={{ marginLeft: 8 }}>· 🔧 {p.executor_name}</span>}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button style={{ ...S.btn(), flex: 1, fontSize: 12 }} onClick={() => setEditItem(p)}>✏️ Редактировать</button>
                    <button style={{ ...S.btn('rgba(220,38,38,0.12)'), color: '#f87171' }} onClick={() => del(p.id)}>🗑</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* ── Запросы товаров ─────────────────────────────────────────── */
        requests.length === 0 ? (
          <div style={{ ...S.card, textAlign: 'center', padding: '60px 20px' }}>
            <div style={{ fontSize: 48, marginBottom: 14 }}>📋</div>
            <div style={{ color: '#6b7280', fontSize: 15 }}>Нет запросов на реализацию</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                  {['#ID', 'Товар', 'Исполнитель', 'Кол-во', 'Цена', 'Дата', 'Статус'].map(h => (
                    <th key={h} style={{ padding: '10px 12px', color: '#9ca3af', fontWeight: 600, textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {requests.map((r, i) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)' }}>
                    <td style={{ padding: '10px 12px', color: '#6b7280' }}>#{r.id}</td>
                    <td style={{ padding: '10px 12px', color: '#e5e7eb', fontWeight: 500 }}>{r.product_name || '—'}</td>
                    <td style={{ padding: '10px 12px', color: '#93c5fd' }}>{r.executor_name || `#${r.executor_id}`}</td>
                    <td style={{ padding: '10px 12px', color: '#9ca3af' }}>{r.quantity} шт.</td>
                    <td style={{ padding: '10px 12px', color: '#4a7ab5', fontWeight: 600 }}>{r.base_price || r.price || '—'} ₽</td>
                    <td style={{ padding: '10px 12px', color: '#6b7280', whiteSpace: 'nowrap' }}>{r.created_at?.slice(0, 10)}</td>
                    <td style={{ padding: '10px 12px' }}><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {editItem && <EditModal item={editItem} onClose={() => setEditItem(null)} onSave={save} />}
    </div>
  );
}
