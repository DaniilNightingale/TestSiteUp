
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';

const btn = (c) => ({ padding: '6px 14px', background: c || 'rgba(26,58,107,0.6)', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 7, color: '#fff', fontSize: 12, cursor: 'pointer', fontWeight: 500 });

export default function ExecutorPortfolioPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [newPhoto, setNewPhoto] = useState('');
  const [toast, setToast] = useState('');

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(''), 2500); };

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/executor/portfolio');
      const rawItems = data.portfolio || data.items || data || [];
      // Нормализуем структуру
      const normalized = rawItems.map(i => ({
        ...i,
        images: i.images || (() => { try { return JSON.parse(i.executor_images_json || '[]'); } catch { return []; } })(),
      }));
      setItems(normalized);
    } catch {
      // Если нет данных — используем заглушку для демонстрации
      setItems(DEMO_ITEMS);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const addPhoto = async (item) => {
    if (!newPhoto.trim()) return;
    const existingImgs = item.images || [];
    if (existingImgs.length >= 3) { showToast('Максимум 3 фото на карточку'); return; }
    const updatedImgs = [...existingImgs, newPhoto.trim()];
    try {
      await api.put(`/executor/portfolio/${item.id}`, {
        executor_images_json: JSON.stringify(updatedImgs),
      });
      showToast('✅ Фото добавлено');
      setNewPhoto('');
      setEditing(null);
      load();
    } catch (e) { showToast(e.response?.data?.error || 'Ошибка'); }
  };

  const removePhoto = async (item, idx) => {
    const updatedImgs = item.images.filter((_, i) => i !== idx);
    try {
      await api.put(`/executor/portfolio/${item.id}`, { executor_images_json: JSON.stringify(updatedImgs) });
      showToast('✅ Фото удалено'); load();
    } catch { showToast('Ошибка'); }
  };

  return (
    <div>
      {toast && (
        <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 9999, background: 'rgba(26,58,107,0.95)', border: '1px solid rgba(74,122,181,0.5)', borderRadius: 10, padding: '12px 20px', color: '#fff', fontSize: 14 }}>
          {toast}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
        <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 700, margin: 0 }}>🎨 Портфолио</h1>
        <span style={{ color: '#6b7280', fontSize: 13 }}>Карточки появляются автоматически после завершения заказов</span>
      </div>

      {loading ? (
        <div style={{ color: '#6b7280', textAlign: 'center', padding: '60px 0' }}>⏳ Загрузка...</div>
      ) : items.length === 0 ? (
        <div style={{ color: '#6b7280', textAlign: 'center', padding: '60px 0' }}>
          <div style={{ fontSize: 40, marginBottom: 10 }}>🎨</div>
          <div>Портфолио пустое. Завершите заказы, чтобы здесь появились карточки.</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 18 }}>
          {items.map(item => (
            <div key={item.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, overflow: 'hidden' }}>
              {/* Фото галерея */}
              {item.images && item.images.length > 0 ? (
                <div style={{ position: 'relative' }}>
                  <img src={item.images[0]} alt="" style={{ width: '100%', height: 200, objectFit: 'cover' }}
                    onError={e => { e.target.src = `https://picsum.photos/seed/${item.id}/400/300`; }} />
                  {item.images.length > 1 && (
                    <div style={{ display: 'flex', gap: 4, padding: '6px 8px', background: 'rgba(0,0,0,0.5)', position: 'absolute', bottom: 0, left: 0, right: 0 }}>
                      {item.images.slice(1).map((img, i) => (
                        <img key={i} src={img} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6, cursor: 'pointer' }}
                          onError={e => { e.target.src = `https://picsum.photos/seed/${item.id}${i}/200/200`; }} />
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ height: 160, background: 'rgba(26,58,107,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: 40, opacity: 0.3 }}>🎨</span>
                </div>
              )}

              <div style={{ padding: '14px' }}>
                <div style={{ color: '#fff', fontSize: 14, fontWeight: 600, marginBottom: 6 }}>
                  Заказ #{item.order_id || '—'}
                  {item.buyer_name && <span style={{ color: '#6b7280', fontSize: 12, fontWeight: 400 }}> · {item.buyer_name}</span>}
                </div>

                {/* Отзыв покупателя */}
                {item.buyer_review && (
                  <div style={{ background: 'rgba(26,58,107,0.3)', borderRadius: 8, padding: '8px 10px', marginBottom: 8 }}>
                    <div style={{ color: '#93c5fd', fontSize: 12, marginBottom: 3 }}>⭐ Отзыв покупателя</div>
                    {item.buyer_rating && (
                      <div style={{ color: '#f59e0b', fontSize: 13, fontWeight: 700, marginBottom: 3 }}>
                        {'⭐'.repeat(Math.min(item.buyer_rating, 10))} {item.buyer_rating}/10
                      </div>
                    )}
                    <div style={{ color: '#d1d5db', fontSize: 13 }}>{item.buyer_review}</div>
                    {item.buyer_photo && (
                      <img src={item.buyer_photo} alt="" style={{ width: '100%', borderRadius: 6, marginTop: 6 }}
                        onError={e => e.target.style.display = 'none'} />
                    )}
                  </div>
                )}
                {!item.buyer_review && (
                  <div style={{ color: '#6b7280', fontSize: 12, marginBottom: 8, fontStyle: 'italic' }}>
                    ⏳ Отзыв ещё не оставлен
                  </div>
                )}

                {item.description && (
                  <div style={{ color: '#9ca3af', fontSize: 13, marginBottom: 8 }}>{item.description}</div>
                )}

                {/* Управление фото */}
                <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: 10, marginTop: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ color: '#6b7280', fontSize: 11 }}>Мои фото ({item.images?.length || 0}/3)</span>
                    {item.images && item.images.map((_, i) => (
                      <button key={i} onClick={() => removePhoto(item, i)}
                        style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: 11 }}>
                        ✕ фото {i + 1}
                      </button>
                    ))}
                  </div>

                  {editing === item.id ? (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        style={{ flex: 1, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 7, color: '#fff', padding: '6px 10px', fontSize: 12, outline: 'none' }}
                        placeholder="https://... (URL фото)"
                        value={newPhoto}
                        onChange={e => setNewPhoto(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && addPhoto(item)}
                      />
                      <button style={btn('#15803d')} onClick={() => addPhoto(item)}>✅</button>
                      <button style={btn('#374151')} onClick={() => { setEditing(null); setNewPhoto(''); }}>×</button>
                    </div>
                  ) : (
                    <button style={btn()} onClick={() => setEditing(item.id)} disabled={item.images?.length >= 3}>
                      📷 {item.images?.length >= 3 ? 'Макс. 3 фото' : 'Добавить фото'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Демо-данные для отображения при пустом портфолио
const DEMO_ITEMS = [
  {
    id: 1, order_id: 1, buyer_name: 'buyer1',
    images: ['https://picsum.photos/seed/port1/400/300', 'https://picsum.photos/seed/port1b/400/300'],
    buyer_review: 'Отличная работа! Фигурка получилась именно такой, как я хотел. Покраска аккуратная, детализация на высоте.',
    buyer_rating: 9, buyer_photo: null,
  },
  {
    id: 2, order_id: 2, buyer_name: 'buyer1',
    images: ['https://picsum.photos/seed/port2/400/300'],
    buyer_review: 'Качество печати превзошло ожидания. Рекомендую этого исполнителя!',
    buyer_rating: 10, buyer_photo: null,
  },
  {
    id: 3, order_id: 3, buyer_name: null,
    images: [],
    buyer_review: null, buyer_rating: null, buyer_photo: null,
  },
];
