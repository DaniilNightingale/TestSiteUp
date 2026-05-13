import React, { useEffect, useState } from 'react';
import api from '../utils/api';
import { S, PageTitle, Modal, FormField, EmptyState } from '../components/UI';

export default function ExecutorServicesPage() {
  const [variants, setVariants] = useState([]);
  const [profile, setProfile] = useState({});
  const [editProfile, setEditProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({});
  const [editVariant, setEditVariant] = useState(null);
  const [vForm, setVForm] = useState({});

  const load = async () => {
    try {
      const [v, p] = await Promise.all([
        api.get('/products/my/variants'),
        api.get('/executor/profile'),
      ]);
      setVariants(v.data.variants || []);
      setProfile(p.data.profile || {});
      setProfileForm({
        description: p.data.profile?.description || '',
        services_json: p.data.profile?.services_json || '[]',
        price_from: p.data.profile?.price_from || '',
        price_to: p.data.profile?.price_to || '',
        time_from: p.data.profile?.time_from || '',
        time_to: p.data.profile?.time_to || '',
      });
    } catch {}
  };

  useEffect(() => { load(); }, []);

  const saveProfile = async () => {
    await api.put('/executor/profile', profileForm);
    setEditProfile(false);
    load();
  };

  const updateVariant = async () => {
    await api.put(`/products/variants/${editVariant.id}`, vForm);
    setEditVariant(null);
    load();
  };

  const deleteVariant = async (id) => {
    if (!confirm('Удалить вариант?')) return;
    await api.delete(`/products/variants/${id}`);
    load();
  };

  return (
    <div style={S.page}>
      <h2 style={S.title}>⚙️ Управление товарами и услугами</h2>

      {/* Profile */}
      <div style={{ ...S.card, padding: 20, marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <h3 style={{ color: '#fff', fontSize: 16, margin: 0 }}>Профиль исполнителя</h3>
          <button style={S.btn()} onClick={() => setEditProfile(!editProfile)}>{editProfile ? 'Отмена' : 'Редактировать'}</button>
        </div>
        {editProfile ? (
          <>
            <FormField label="Описание"><textarea style={{ ...S.input, minHeight: 80 }} value={profileForm.description} onChange={e => setProfileForm(f => ({ ...f, description: e.target.value }))} /></FormField>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <FormField label="Цена от"><input style={S.input} type="number" value={profileForm.price_from} onChange={e => setProfileForm(f => ({ ...f, price_from: e.target.value }))} /></FormField>
              <FormField label="Цена до"><input style={S.input} type="number" value={profileForm.price_to} onChange={e => setProfileForm(f => ({ ...f, price_to: e.target.value }))} /></FormField>
              <FormField label="Срок от (дней)"><input style={S.input} type="number" value={profileForm.time_from} onChange={e => setProfileForm(f => ({ ...f, time_from: e.target.value }))} /></FormField>
              <FormField label="Срок до (дней)"><input style={S.input} type="number" value={profileForm.time_to} onChange={e => setProfileForm(f => ({ ...f, time_to: e.target.value }))} /></FormField>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={S.label}>Типы услуг</label>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                {[['print','3Д Печать'],['paint','Покраска'],['modeling','Моделирование'],['processing','Обработка'],['equipment','Аренда оборудования'],['combined','Только комбинированное']].map(([k,l]) => {
                  const current = (() => { try { return JSON.parse(profileForm.services_json || '[]'); } catch { return []; } })();
                  return (
                    <label key={k} style={{ color: '#9ca3af', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                      <input type="checkbox" checked={current.includes(k)} onChange={e => {
                        const next = e.target.checked ? [...current, k] : current.filter(s => s !== k);
                        setProfileForm(f => ({ ...f, services_json: JSON.stringify(next) }));
                      }} /> {l}
                    </label>
                  );
                })}
              </div>
            </div>
            <button style={S.btn()} onClick={saveProfile}>Сохранить профиль</button>
          </>
        ) : (
          <div style={{ color: '#9ca3af', fontSize: 14 }}>
            {profile.description || 'Описание не заполнено'}<br />
            {profile.price_from && <span style={{ color: '#4a7ab5' }}>💰 {profile.price_from}—{profile.price_to} ₽ · </span>}
            {profile.time_from && <span>⏱️ {profile.time_from}—{profile.time_to} дн.</span>}
          </div>
        )}
      </div>

      {/* Variants list */}
      <h3 style={{ color: '#fff', fontSize: 16, marginBottom: 16 }}>Мои варианты в каталоге ({variants.length})</h3>
      {variants.length ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 16 }}>
          {variants.map(v => (
            <div key={v.id} style={{ ...S.card, padding: 16 }}>
              <div style={{ color: '#fff', fontWeight: 600, fontSize: 14, marginBottom: 6 }}>{v.product_name}</div>
              <div style={{ color: '#4a7ab5', fontSize: 15, fontWeight: 700, marginBottom: 8 }}>{v.price} ₽</div>
              <div style={{ color: '#9ca3af', fontSize: 12, marginBottom: 12 }}>
                {v.height ? `${v.height}м · ` : ''}{v.is_painted ? 'Покрашено · ' : ''}{v.is_printed ? 'Напечатано · ' : ''}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button style={S.btn()} onClick={() => { setEditVariant(v); setVForm({ description: v.description || '', price: v.price, height: v.height || '', is_painted: v.is_painted, is_printed: v.is_printed, is_3d_modeling: v.is_3d_modeling }); }}>
                  Редактировать
                </button>
                <button style={S.btn('#ef4444')} onClick={() => deleteVariant(v.id)}>Удалить</button>
              </div>
            </div>
          ))}
        </div>
      ) : <EmptyState icon="📦" text="Нет товаров. Добавьте характеристики в каталоге." />}

      <Modal open={!!editVariant} onClose={() => setEditVariant(null)} title="Редактировать вариант">
        <FormField label="Цена"><input style={S.input} type="number" value={vForm.price} onChange={e => setVForm(f => ({ ...f, price: e.target.value }))} /></FormField>
        <FormField label="Высота (м)"><input style={S.input} type="number" value={vForm.height} onChange={e => setVForm(f => ({ ...f, height: e.target.value }))} /></FormField>
        <FormField label="Описание"><textarea style={{ ...S.input, minHeight: 80 }} value={vForm.description} onChange={e => setVForm(f => ({ ...f, description: e.target.value }))} /></FormField>
        <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
          {[['is_painted','Покрашено'],['is_printed','Напечатано'],['is_3d_modeling','3Д Моделирование']].map(([k,l]) => (
            <label key={k} style={{ color: '#9ca3af', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input type="checkbox" checked={!!vForm[k]} onChange={e => setVForm(f => ({ ...f, [k]: e.target.checked ? 1 : 0 }))} /> {l}
            </label>
          ))}
        </div>
        <button style={S.btn()} onClick={updateVariant}>Сохранить</button>
      </Modal>
    </div>
  );
}
