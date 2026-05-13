import React, { useState, useEffect } from 'react';
import api from '../../utils/api';

const card = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: '22px', marginBottom: 18 };
const inp = { width: '100%', padding: '9px 13px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', fontSize: 14, outline: 'none', boxSizing: 'border-box' };
const lbl = { color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block', fontWeight: 500 };
const Btn = ({ children, onClick, color }) => (
  <button onClick={onClick} style={{ padding: '9px 20px', background: color || 'rgba(26,58,107,0.6)', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 8, color: '#fff', fontSize: 14, cursor: 'pointer', fontWeight: 500 }}>
    {children}
  </button>
);

export default function AdminPricesPage() {
  const [settings, setSettings] = useState({
    price_multiplier: 1, service_commission: 5, product_commission: 5,
    guarantee_executor_price: 100, guarantee_delivery_price: 50,
    payment_text: '', qr_code_url: '',
  });
  const [promos, setPromos] = useState([]);
  const [banner, setBanner] = useState({ image_url: '', title: '', active: true });
  const [newPromo, setNewPromo] = useState({ code: '', discount: '', type: 'fixed', expires_at: '' });
  const [msg, setMsg] = useState('');
  const showMsg = (m) => { setMsg(m); setTimeout(() => setMsg(''), 3000); };

  useEffect(() => {
    api.get('/admin/settings').then(r => setSettings(s => ({ ...s, ...r.data }))).catch(() => {});
    api.get('/admin/promos').then(r => setPromos(r.data?.promos || r.data || [])).catch(() => {});
    api.get('/admin/promo-banner').then(r => setBanner(r.data || {})).catch(() => {});
  }, []);

  const saveSettings = async () => {
    try { await api.put('/admin/settings', settings); showMsg('✅ Настройки сохранены'); }
    catch { showMsg('Ошибка сохранения'); }
  };

  const addPromo = async () => {
    try {
      await api.post('/admin/promos', newPromo);
      showMsg('✅ Промокод добавлен');
      setNewPromo({ code: '', discount: '', type: 'fixed', expires_at: '' });
      api.get('/admin/promos').then(r => setPromos(r.data?.promos || r.data || [])).catch(() => {});
    } catch (e) { showMsg(e.response?.data?.error || 'Ошибка'); }
  };

  const deletePromo = async (id) => {
    try { await api.delete(`/admin/promos/${id}`); setPromos(p => p.filter(pr => pr.id !== id)); }
    catch { showMsg('Ошибка'); }
  };

  const saveBanner = async () => {
    try { await api.put('/admin/promo-banner', banner); showMsg('✅ Баннер сохранён'); }
    catch { showMsg('Ошибка сохранения баннера'); }
  };

  return (
    <div style={{ maxWidth: 800 }}>
      <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 700, marginBottom: 24 }}>💰 Управление ценами / Акции</h1>

      {msg && <div style={{ background: 'rgba(26,58,107,0.3)', border: '1px solid rgba(74,122,181,0.4)', borderRadius: 8, padding: '10px 14px', color: '#93c5fd', fontSize: 13, marginBottom: 14 }}>{msg}</div>}

      {/* Коэффициенты */}
      <div style={card}>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 18, fontSize: 15 }}>⚙️ Коэффициенты и комиссии</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          {[
            ['price_multiplier', 'Коэффициент цен (×)', 'number', '0.1'],
            ['service_commission', 'Комиссия на услуги (%)', 'number', '0.1'],
            ['product_commission', 'Комиссия на товары (%)', 'number', '0.1'],
            ['guarantee_executor_price', 'Цена гарантии исполнителя (₽)', 'number', '1'],
            ['guarantee_delivery_price', 'Цена гарантии доставки (₽)', 'number', '1'],
          ].map(([k, label, type, step]) => (
            <div key={k}>
              <label style={lbl}>{label}</label>
              <input type={type} step={step} style={inp} value={settings[k]} onChange={e => setSettings(s => ({ ...s, [k]: parseFloat(e.target.value) || e.target.value }))} />
            </div>
          ))}
        </div>
        <div style={{ marginTop: 16 }}><Btn onClick={saveSettings}>💾 Сохранить коэффициенты</Btn></div>
      </div>

      {/* Реквизиты оплаты */}
      <div style={card}>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 18, fontSize: 15 }}>💳 Реквизиты оплаты</h3>
        <div style={{ marginBottom: 14 }}>
          <label style={lbl}>Текст инструкции для оплаты</label>
          <textarea value={settings.payment_text} onChange={e => setSettings(s => ({ ...s, payment_text: e.target.value }))}
            style={{ ...inp, height: 100, resize: 'vertical' }} placeholder="Переведите на карту: 1234 5678..." />
        </div>
        <div style={{ marginBottom: 14 }}>
          <label style={lbl}>URL QR-кода для оплаты</label>
          <input style={inp} value={settings.qr_code_url} onChange={e => setSettings(s => ({ ...s, qr_code_url: e.target.value }))} placeholder="https://..." />
        </div>
        <Btn onClick={saveSettings}>💾 Сохранить реквизиты</Btn>
      </div>

      {/* Промокоды */}
      <div style={card}>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 18, fontSize: 15 }}>🎟️ Промокоды</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr auto', gap: 10, marginBottom: 16, alignItems: 'end' }}>
          {[['code', 'Код', 'text'], ['discount', 'Скидка', 'number']].map(([k, label, type]) => (
            <div key={k}>
              <label style={lbl}>{label}</label>
              <input type={type} style={inp} value={newPromo[k]} onChange={e => setNewPromo(p => ({ ...p, [k]: e.target.value }))} placeholder={k === 'code' ? 'PROMO10' : '100'} />
            </div>
          ))}
          <div>
            <label style={lbl}>Тип</label>
            <select style={inp} value={newPromo.type} onChange={e => setNewPromo(p => ({ ...p, type: e.target.value }))}>
              <option value="fixed">Фикс. (₽)</option>
              <option value="percent">Процент (%)</option>
            </select>
          </div>
          <div>
            <label style={lbl}>Истекает</label>
            <input type="date" style={inp} value={newPromo.expires_at} onChange={e => setNewPromo(p => ({ ...p, expires_at: e.target.value }))} />
          </div>
          <button onClick={addPromo} style={{ padding: '9px 16px', background: 'rgba(34,197,94,0.2)', border: '1px solid rgba(34,197,94,0.4)', borderRadius: 8, color: '#4ade80', cursor: 'pointer', fontSize: 14 }}>➕</button>
        </div>
        {promos.length === 0
          ? <div style={{ color: '#6b7280', fontSize: 13 }}>Промокодов нет</div>
          : promos.map(p => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', gap: 16 }}>
                <span style={{ color: '#93c5fd', fontWeight: 700 }}>{p.code}</span>
                <span style={{ color: '#e5e7eb' }}>{p.discount}{p.type === 'percent' ? '%' : ' ₽'}</span>
                {p.expires_at && <span style={{ color: '#6b7280', fontSize: 12 }}>до {p.expires_at.slice(0, 10)}</span>}
                {p.is_used && <span style={{ color: '#ef4444', fontSize: 11 }}>использован</span>}
              </div>
              <button onClick={() => deletePromo(p.id)} style={{ background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 7, color: '#f87171', cursor: 'pointer', padding: '4px 10px', fontSize: 12 }}>🗑</button>
            </div>
          ))
        }
      </div>
    </div>
  );
}
