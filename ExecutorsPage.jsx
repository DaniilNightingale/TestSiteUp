import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { S, Modal, EmptyState } from '../components/UI';

export default function ExecutorsPage() {
  const [executors, setExecutors] = useState([]);
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState(null);
  const navigate = useNavigate();

  const load = async () => {
    try { const { data } = await api.get('/users/executors', { params: { search } }); setExecutors(data.executors || []); } catch {}
  };

  useEffect(() => { load(); }, [search]);

  const goToConstructor = (executor) => {
    navigate(`/custom-order?executor_id=${executor.id}&executor_name=${executor.username}`);
  };

  const addToBlacklist = async (id) => {
    await api.post('/users/me/blacklist', { blocked_user_id: id });
    alert('Исполнитель добавлен в чёрный список');
    setDetail(null);
  };

  const services_map = { print: '3Д Печать', paint: 'Покраска', modeling: '3Д Моделирование', processing: 'Обработка', equipment: 'Аренда оборудования', combined: 'Только комбинированное' };

  return (
    <div style={S.page}>
      <h2 style={S.title}>👷 Заказ исполнителей</h2>
      <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
        <input style={{ ...S.input, width: 260 }} placeholder="🔍 Поиск исполнителя..." value={search} onChange={e => setSearch(e.target.value)} />
        <button style={S.btn()} onClick={() => navigate('/custom-order')}>🔨 Конструктор заказа</button>
      </div>

      {executors.length ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 20 }}>
          {executors.map(ex => {
            const services = (() => { try { return JSON.parse(ex.services_json || '[]'); } catch { return []; } })();
            return (
              <div key={ex.id} style={{ ...S.card, padding: 18, position: 'relative', transition: 'border-color 0.2s', cursor: 'pointer' }}
                onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(74,122,181,0.4)'}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.07)'}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                  <div style={{ width: 50, height: 50, borderRadius: '50%', background: '#1a3a6b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0, overflow: 'hidden' }}>
                    {ex.avatar_url ? <img src={ex.avatar_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '👤'}
                  </div>
                  <div>
                    <div style={{ color: '#fff', fontWeight: 600, fontSize: 15 }}>{ex.username}</div>
                    <div style={{ color: '#6b7280', fontSize: 12 }}>ID: {ex.id}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                  {services.map(s => <span key={s} style={{ background: '#1a3a6b44', color: '#93c5fd', padding: '2px 8px', borderRadius: 10, fontSize: 11 }}>{services_map[s] || s}</span>)}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                  {ex.price_from && <div style={{ color: '#4a7ab5', fontSize: 13 }}>💰 {ex.price_from}—{ex.price_to} ₽</div>}
                  {ex.time_from && <div style={{ color: '#9ca3af', fontSize: 12 }}>⏱️ {ex.time_from}—{ex.time_to} дн.</div>}
                  <div style={{ color: '#f59e0b', fontSize: 12 }}>⭐ {ex.rating?.toFixed(1) || '—'}</div>
                  <div style={{ color: '#6b7280', fontSize: 12 }}>📦 {ex.orders_count || 0} заказов</div>
                </div>
                <button style={{ ...S.btn(), width: '100%', fontSize: 13 }} onClick={() => setDetail(ex)}>Подробнее</button>
              </div>
            );
          })}
        </div>
      ) : <EmptyState icon="👷" text="Исполнителей не найдено" />}

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.username} width={520}>
        {detail && (
          <div>
            {detail.description && <p style={{ color: '#9ca3af', fontSize: 14, marginBottom: 16 }}>{detail.description}</p>}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
              {[['Рейтинг', `⭐ ${detail.rating?.toFixed(1) || '—'}`], ['Отзывов', detail.reviews_count], ['Заказов', detail.orders_count], ['Цена', detail.price_from ? `${detail.price_from}—${detail.price_to} ₽` : '—']].map(([k,v]) => (
                <div key={k} style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: 10 }}>
                  <div style={{ color: '#6b7280', fontSize: 11 }}>{k}</div>
                  <div style={{ color: '#fff', fontSize: 14 }}>{v}</div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button style={{ ...S.btn(), flex: 1 }} onClick={() => goToConstructor(detail)}>🔨 В конструктор заказа</button>
              <button style={S.btn('#ef4444')} onClick={() => addToBlacklist(detail.id)}>🚫 В ЧС</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
