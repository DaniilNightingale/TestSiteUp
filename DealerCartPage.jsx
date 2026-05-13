import React, { useEffect, useState } from 'react';
import api from '../../utils/api';
import { useNavigate } from 'react-router-dom';

const S = {
  page:  { background: '#080d14', minHeight: '100vh', padding: '24px 20px', fontFamily: "'Segoe UI', sans-serif", color: '#e5e7eb' },
  card:  { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: 20 },
  btn:   (c) => ({ padding: '8px 18px', background: c || 'rgba(26,58,107,0.6)', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 8, color: '#fff', fontSize: 13, cursor: 'pointer', fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 6 }),
  input: { width: '100%', padding: '9px 12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8, color: '#fff', fontSize: 14, outline: 'none', boxSizing: 'border-box' },
};

export default function DealerCartPage() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [promo, setPromo] = useState('');
  const [promoData, setPromoData] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [loading, setLoading] = useState(false);
  const [ordered, setOrdered] = useState(false);
  const [guarantee, setGuarantee] = useState(false);
  const navigate = useNavigate();

  const load = async () => {
    try {
      const { data } = await api.get('/cart');
      setItems(data.items || []);
      setTotal(data.total || 0);
    } catch {}
  };

  useEffect(() => { load(); }, []);

  const removeItem = async (id) => {
    await api.delete(`/cart/${id}`).catch(() => {});
    load();
  };

  const applyPromo = async () => {
    setPromoError('');
    try {
      const { data } = await api.post('/cart/validate-promo', { code: promo });
      setPromoData(data.promo);
    } catch (e) {
      setPromoError(e.response?.data?.error || 'Ошибка промокода');
    }
  };

  const getDiscount = () => {
    if (!promoData) return 0;
    if (promoData.discount_type === 'percent') return total * promoData.discount_value / 100;
    return promoData.discount_value || 0;
  };

  const guaranteeAmount = guarantee ? total * 0.05 : 0;
  const finalTotal = total - getDiscount() + guaranteeAmount;

  const requestRealization = async () => {
    if (!items.length) { alert('Корзина пуста'); return; }
    setLoading(true);
    try {
      await api.post('/dealer/request', {
        items: items.map(i => ({
          product_id: i.product_id,
          variant_id: i.variant_id,
          quantity: i.quantity || 1,
        })),
        promo_code: promoData ? promo : null,
        with_guarantee: guarantee,
        notes: '',
      });
      setOrdered(true);
      setItems([]);
    } catch (e) {
      alert(e.response?.data?.error || 'Ошибка оформления запроса');
    } finally {
      setLoading(false);
    }
  };

  if (ordered) return (
    <div style={S.page}>
      <div style={{ ...S.card, textAlign: 'center', padding: '60px 40px' }}>
        <div style={{ fontSize: 56, marginBottom: 18 }}>✅</div>
        <h2 style={{ color: '#22c55e', marginBottom: 12 }}>Запрос отправлен!</h2>
        <p style={{ color: '#9ca3af', marginBottom: 24, lineHeight: 1.6 }}>
          Товары помещены в раздел «Запросы товаров» и ожидают подтверждения от исполнителя.<br />
          После одобрения они появятся в разделе «Наличие товара».
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <button style={S.btn('#1a3a6b')} onClick={() => navigate('/dealer/requests')}>📋 Мои запросы</button>
          <button style={S.btn()} onClick={() => { setOrdered(false); navigate('/catalog'); }}>🛒 В каталог</button>
        </div>
      </div>
    </div>
  );

  return (
    <div style={S.page}>
      <h2 style={{ color: '#fff', fontSize: 22, fontWeight: 700, marginBottom: 24 }}>🛒 Корзина диллера</h2>

      {items.length === 0 ? (
        <div style={{ ...S.card, textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: 48, marginBottom: 14 }}>🛒</div>
          <div style={{ color: '#6b7280', marginBottom: 20, fontSize: 15 }}>Корзина пуста</div>
          <button style={S.btn()} onClick={() => navigate('/catalog')}>Перейти в каталог</button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20, alignItems: 'start' }}>
          {/* Список товаров */}
          <div style={S.card}>
            <h3 style={{ color: '#fff', fontSize: 15, fontWeight: 600, marginBottom: 16 }}>Товары на реализацию</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {items.map(item => (
                <div key={item.id} style={{ display: 'flex', gap: 14, alignItems: 'center', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ width: 54, height: 54, borderRadius: 8, background: '#0d1420', overflow: 'hidden', flexShrink: 0 }}>
                    {item.cover_photo
                      ? <img src={item.cover_photo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
                      : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>📦</div>}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: '#fff', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{item.product_name || '—'}</div>
                    <div style={{ color: '#9ca3af', fontSize: 12 }}>
                      Исп.: {item.executor_name || '—'} · Выс.: {item.height || '—'} мм
                      {item.is_painted ? ' · покрашено' : ''}
                      {item.is_printed ? ' · напечатано' : ''}
                    </div>
                    <div style={{ color: '#6b7280', fontSize: 11, marginTop: 3 }}>Кол-во: {item.quantity}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ color: '#4a7ab5', fontWeight: 700, fontSize: 15 }}>{item.display_price || item.price || 0} ₽</div>
                    <button style={{ ...S.btn('rgba(220,38,38,0.15)'), fontSize: 11, marginTop: 6, padding: '4px 10px', color: '#f87171' }} onClick={() => removeItem(item.id)}>🗑 Удалить</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Боковая панель */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Итоги */}
            <div style={S.card}>
              <h3 style={{ color: '#fff', fontSize: 14, fontWeight: 600, marginBottom: 14 }}>💰 Итого</h3>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ color: '#9ca3af', fontSize: 13 }}>Сумма:</span>
                <span style={{ color: '#fff', fontSize: 13 }}>{total.toFixed(2)} ₽</span>
              </div>
              {promoData && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ color: '#22c55e', fontSize: 13 }}>Скидка:</span>
                  <span style={{ color: '#22c55e', fontSize: 13 }}>−{getDiscount().toFixed(2)} ₽</span>
                </div>
              )}
              {guarantee && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ color: '#f59e0b', fontSize: 13 }}>Гарантия (+5%):</span>
                  <span style={{ color: '#f59e0b', fontSize: 13 }}>+{guaranteeAmount.toFixed(2)} ₽</span>
                </div>
              )}
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: 10, marginTop: 6, display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#fff', fontWeight: 700 }}>К оплате:</span>
                <span style={{ color: '#4a7ab5', fontWeight: 700, fontSize: 18 }}>{finalTotal.toFixed(2)} ₽</span>
              </div>
            </div>

            {/* Гарантия */}
            <div style={S.card}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <input type="checkbox" checked={guarantee} onChange={e => setGuarantee(e.target.checked)} style={{ width: 16, height: 16 }} />
                <div>
                  <div style={{ color: '#fff', fontSize: 13 }}>🛡 Добавить гарантию (+5%)</div>
                  <div style={{ color: '#6b7280', fontSize: 11 }}>Защита от некачественного товара</div>
                </div>
              </label>
            </div>

            {/* Промокод */}
            <div style={S.card}>
              <div style={{ color: '#9ca3af', fontSize: 12, marginBottom: 8 }}>🎟 Промокод</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input style={S.input} placeholder="Введите промокод..." value={promo} onChange={e => setPromo(e.target.value)} />
                <button style={{ ...S.btn(), whiteSpace: 'nowrap' }} onClick={applyPromo}>✓</button>
              </div>
              {promoData && <div style={{ color: '#22c55e', fontSize: 12, marginTop: 6 }}>✅ Скидка применена!</div>}
              {promoError && <div style={{ color: '#ef4444', fontSize: 12, marginTop: 6 }}>❌ {promoError}</div>}
            </div>

            {/* Кнопка запроса */}
            <button
              style={{ ...S.btn('linear-gradient(135deg,#1a3a6b,#0d2444)'), padding: '14px 20px', fontSize: 15, justifyContent: 'center', width: '100%', boxSizing: 'border-box' }}
              disabled={loading}
              onClick={requestRealization}
            >
              {loading ? '⏳ Оформляем...' : '📦 Запросить на реализацию'}
            </button>

            <p style={{ color: '#6b7280', fontSize: 11, textAlign: 'center', lineHeight: 1.5 }}>
              После оформления товары будут ожидать подтверждения исполнителем в разделе «Запросы товаров»
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
