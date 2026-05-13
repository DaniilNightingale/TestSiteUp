import React, { useEffect, useState } from 'react';
import api from '../utils/api';
import { S, Modal, EmptyState } from '../components/UI';

export default function PortfolioPage() {
  const [portfolio, setPortfolio] = useState([]);
  const [editItem, setEditItem] = useState(null);
  const [images, setImages] = useState('');

  const load = async () => {
    try { const { data } = await api.get('/executor/portfolio'); setPortfolio(data.portfolio || []); } catch {}
  };

  useEffect(() => { load(); }, []);

  const saveImages = async () => {
    const imgs = images.split('\n').map(s => s.trim()).filter(Boolean);
    await api.put(`/executor/portfolio/${editItem.id}`, { executor_images_json: JSON.stringify(imgs) });
    setEditItem(null);
    load();
  };

  return (
    <div style={S.page}>
      <h2 style={S.title}>🎨 Портфолио</h2>
      <p style={{ color: '#9ca3af', marginBottom: 20, fontSize: 14 }}>Карточки появляются автоматически после завершения заказов. Вы можете добавить свои фото до написания отзыва покупателем.</p>

      {portfolio.length ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 20 }}>
          {portfolio.map(item => (
            <div key={item.id} style={{ ...S.card, padding: 16 }}>
              <div style={{ color: '#6b7280', fontSize: 11, marginBottom: 8 }}>Заказ #{item.order_id}</div>
              {item.images?.length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                  {item.images.slice(0,3).map((img,i) => (
                    <img key={i} src={img} style={{ width: 80, height: 60, objectFit: 'cover', borderRadius: 6 }} />
                  ))}
                </div>
              )}
              {item.buyer_review && (
                <div style={{ background: 'rgba(26,58,107,0.15)', borderRadius: 8, padding: 10, marginBottom: 10 }}>
                  <div style={{ color: '#f59e0b', fontSize: 12, marginBottom: 4 }}>⭐ {item.buyer_rating}/10</div>
                  <div style={{ color: '#9ca3af', fontSize: 13 }}>{item.buyer_review}</div>
                  {item.buyer_photo && <img src={item.buyer_photo} style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 6, marginTop: 8 }} />}
                </div>
              )}
              <button style={{ ...S.btn('#374151'), width: '100%', fontSize: 13 }} onClick={() => { setEditItem(item); setImages((item.images || []).join('\n')); }}>
                Добавить фото
              </button>
            </div>
          ))}
        </div>
      ) : <EmptyState icon="🎨" text="Завершите заказы чтобы появились карточки портфолио" />}

      <Modal open={!!editItem} onClose={() => setEditItem(null)} title="Добавить фото к заказу">
        <p style={{ color: '#9ca3af', fontSize: 13, marginBottom: 12 }}>Введите URL фотографий (до 3 шт, до 3МБ каждое), по одному на строку</p>
        <textarea style={{ ...S.input, minHeight: 120, marginBottom: 16 }} value={images} onChange={e => setImages(e.target.value)} placeholder="https://..." />
        <button style={S.btn()} onClick={saveImages}>Сохранить</button>
      </Modal>
    </div>
  );
}
