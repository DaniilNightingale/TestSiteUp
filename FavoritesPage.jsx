import React, { useEffect, useState } from 'react';
import api from '../utils/api';
import { S, EmptyState } from '../components/UI';

export default function FavoritesPage() {
  const [favs, setFavs] = useState([]);

  const load = async () => {
    try { const { data } = await api.get('/products/favorites/my'); setFavs(data.favorites || []); } catch {}
  };

  useEffect(() => { load(); }, []);

  const remove = async (pid) => { await api.delete(`/products/favorites/${pid}`); load(); };

  return (
    <div style={S.page}>
      <h2 style={S.title}>❤️ Избранное</h2>
      {favs.length ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: 16 }}>
          {favs.map(f => (
            <div key={f.id} style={{ ...S.card, overflow: 'hidden' }}>
              <div style={{ height: 140, background: '#0d1420' }}>
                {f.cover_photo ? <img src={f.cover_photo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 36 }}>📦</div>}
              </div>
              <div style={{ padding: 14 }}>
                <div style={{ color: '#fff', fontWeight: 600, fontSize: 14, marginBottom: 10 }}>{f.name}</div>
                <button style={{ ...S.btn('#ef4444'), width: '100%', fontSize: 13 }} onClick={() => remove(f.product_id)}>Убрать из избранного</button>
              </div>
            </div>
          ))}
        </div>
      ) : <EmptyState icon="❤️" text="Нет избранных товаров" />}
    </div>
  );
}
