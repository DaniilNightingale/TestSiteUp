import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const S = {
  page: { color: '#e5e7eb' },
  card: { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 12 },
  input: { background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', padding: '8px 12px', fontSize: 14, outline: 'none', boxSizing: 'border-box', width: '100%' },
  select: { background: '#0d1420', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', padding: '8px 12px', fontSize: 14, outline: 'none', width: '100%' },
  btn: (c = '#1a3a6b') => ({ background: c, border: 'none', borderRadius: 7, color: '#fff', padding: '7px 14px', cursor: 'pointer', fontSize: 13, fontWeight: 500 }),
  label: { color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block', fontWeight: 500 },
};

function Modal({ title, onClose, children, width = 550 }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 14, width: '100%', maxWidth: width, maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
          <span style={{ color: '#fff', fontWeight: 700, fontSize: 16 }}>{title}</span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', fontSize: 22, lineHeight: 1 }}>×</button>
        </div>
        <div style={{ padding: 20 }}>{children}</div>
      </div>
    </div>
  );
}

export default function ModelsPage() {
  const { user } = useAuth();
  const role = user?.role;
  const [models, setModels] = useState([]);
  const [requests, setRequests] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [showEdit, setShowEdit] = useState(null);
  const [showRequest, setShowRequest] = useState(false);
  const [selectedModel, setSelectedModel] = useState(null);

  // Admin add form
  const [form, setForm] = useState({ name: '', description: '', commission_percent: '0', download_link: '', photo_url: '' });
  const [photoFile, setPhotoFile] = useState(null);

  // Executor/buyer request form
  const [requestForm, setRequestForm] = useState({ model_name: '', model_description: '', contacts: '', commission_percent: '0', download_link: '' });
  const [reqPhoto, setReqPhoto] = useState(null);

  const load = async () => {
    try {
      const { data } = await api.get('/admin/verified-models');
      setModels(data.models || []);
    } catch {}
    if (role === 'admin') {
      try {
        const { data } = await api.get('/admin/model-requests');
        setRequests(data.requests || []);
      } catch {}
    } else if (role === 'executor' || role === 'buyer') {
      try {
        const { data } = await api.get('/executor/model-requests');
        setRequests(data.requests || []);
      } catch {}
    }
  };

  useEffect(() => { load(); }, []);

  const addModel = async () => {
    if (!form.name) { alert('Введите название модели'); return; }
    try {
      let photo_url = form.photo_url;
      if (photoFile) {
        // В реальном проекте здесь была бы загрузка файла на сервер
        photo_url = URL.createObjectURL(photoFile);
      }
      await api.post('/admin/verified-models', { ...form, photo_url });
      setShowAdd(false);
      setForm({ name: '', description: '', commission_percent: '0', download_link: '', photo_url: '' });
      setPhotoFile(null);
      load();
    } catch (e) { alert(e.response?.data?.error || 'Ошибка'); }
  };

  const editModel = async () => {
    if (!showEdit) return;
    try {
      await api.put(`/admin/verified-models/${showEdit.id}`, form);
      setShowEdit(null);
      load();
    } catch (e) { alert(e.response?.data?.error || 'Ошибка'); }
  };

  const deleteModel = async (id) => {
    if (!confirm('Удалить модель?')) return;
    await api.delete(`/admin/verified-models/${id}`); load();
  };

  const submitRequest = async () => {
    if (!requestForm.model_name) { alert('Введите название'); return; }
    try {
      const fd = new FormData();
      Object.entries(requestForm).forEach(([k, v]) => v && fd.append(k, v));
      if (reqPhoto) fd.append('photo', reqPhoto);
      await api.post('/executor/model-requests', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setShowRequest(false);
      setRequestForm({ model_name: '', model_description: '', contacts: '', commission_percent: '0', download_link: '' });
      setReqPhoto(null);
      load();
    } catch (e) { alert(e.response?.data?.error || 'Ошибка'); }
  };

  const approveRequest = async (id) => { await api.put(`/admin/model-requests/${id}/approve`); load(); };
  const rejectRequest = async (id) => { await api.put(`/admin/model-requests/${id}/reject`); load(); };

  const statusColor = { pending: '#f59e0b', approved: '#22c55e', rejected: '#ef4444' };
  const statusLabel = { pending: 'Ожидает', approved: 'Одобрено', rejected: 'Отклонено' };

  const openEdit = (m) => {
    setForm({
      name: m.name || '',
      description: m.description || '',
      commission_percent: String(m.commission_percent || 0),
      download_link: m.download_link || '',
      photo_url: m.photo_url || '',
    });
    setShowEdit(m);
  };

  return (
    <div style={S.page}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
        <h2 style={{ color: '#fff', fontSize: 22, fontWeight: 700, margin: 0 }}>🗂️ База проверенных моделей</h2>
        {role === 'admin' && <button style={S.btn()} onClick={() => setShowAdd(true)}>+ Добавить модель</button>}
        {(role === 'executor' || role === 'buyer') && <button style={S.btn()} onClick={() => setShowRequest(true)}>📋 Подать заявку</button>}
      </div>

      {/* Admin: pending requests */}
      {role === 'admin' && requests.filter(r => r.status === 'pending').length > 0 && (
        <div style={{ ...S.card, padding: 16, marginBottom: 20 }}>
          <h3 style={{ color: '#fff', marginBottom: 12, fontSize: 15 }}>📋 Заявки на рассмотрении ({requests.filter(r => r.status === 'pending').length})</h3>
          {requests.filter(r => r.status === 'pending').map(r => (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.05)', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <div style={{ color: '#fff', fontSize: 13, fontWeight: 500 }}>{r.model_name}</div>
                <div style={{ color: '#6b7280', fontSize: 11, marginTop: 2 }}>от {r.requester_name || `#${r.user_id}`} · {r.created_at?.slice(0, 10)}</div>
                {r.model_description && <div style={{ color: '#9ca3af', fontSize: 12, marginTop: 3 }}>{r.model_description}</div>}
                {r.download_link && <a href={r.download_link} target="_blank" rel="noreferrer" style={{ color: '#60a5fa', fontSize: 11 }}>🔗 Ссылка</a>}
                {r.commission_percent > 0 && <div style={{ color: '#f59e0b', fontSize: 11 }}>Комиссия: {r.commission_percent}%</div>}
              </div>
              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <button style={S.btn('#22c55e')} onClick={() => approveRequest(r.id)}>✅ Одобрить</button>
                <button style={S.btn('#ef4444')} onClick={() => rejectRequest(r.id)}>❌ Отклонить</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Executor/Buyer: my requests */}
      {(role === 'executor' || role === 'buyer') && requests.length > 0 && (
        <div style={{ ...S.card, padding: 16, marginBottom: 20 }}>
          <h3 style={{ color: '#fff', marginBottom: 12, fontSize: 15 }}>Мои заявки</h3>
          {requests.map(r => (
            <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <div>
                <div style={{ color: '#e5e7eb', fontSize: 13 }}>{r.model_name}</div>
                <div style={{ color: '#6b7280', fontSize: 11 }}>{r.created_at?.slice(0, 10)}</div>
              </div>
              <span style={{ background: statusColor[r.status] + '22', color: statusColor[r.status], padding: '2px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600, alignSelf: 'center' }}>
                {statusLabel[r.status] || r.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Models list */}
      {models.length === 0 && (
        <div style={{ textAlign: 'center', padding: 60, color: '#6b7280' }}>🗂️ Моделей пока нет</div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 16 }}>
        {models.map(m => (
          <div key={m.id} style={{ ...S.card, padding: 16 }}>
            {/* Фото модели */}
            {m.photo_url && (
              <img src={m.photo_url} alt={m.name} style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 8, marginBottom: 12 }} />
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
              <div>
                <div style={{ color: '#fff', fontWeight: 600, fontSize: 14 }}>{m.name}</div>
                <div style={{ color: '#6b7280', fontSize: 11, marginTop: 2 }}>ID: {m.id}</div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {role === 'admin' && (
                  <>
                    <button style={{ ...S.btn('#3b82f6'), padding: '4px 9px', fontSize: 12 }} onClick={() => openEdit(m)} title="Редактировать">✏️</button>
                    <button style={{ ...S.btn('#ef4444'), padding: '4px 9px', fontSize: 14 }} onClick={() => deleteModel(m.id)} title="Удалить">🗑️</button>
                  </>
                )}
              </div>
            </div>
            {m.description && <p style={{ color: '#9ca3af', fontSize: 12, marginBottom: 10, lineHeight: 1.5 }}>{m.description}</p>}
            {m.commission_percent > 0 && <div style={{ color: '#f59e0b', fontSize: 12, marginBottom: 6 }}>💰 Комиссия: {m.commission_percent}%</div>}
            {m.download_link && <a href={m.download_link} target="_blank" rel="noreferrer" style={{ color: '#60a5fa', fontSize: 12, display: 'block', marginBottom: 8 }}>🔗 Скачать модель</a>}

            {/* Product IDs */}
            <div>
              <div style={{ color: '#6b7280', fontSize: 12, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
                Товаров использует: {m.product_ids?.length || 0}
                {m.product_ids?.length > 0 && (
                  <span style={{ color: '#4a7ab5', cursor: 'pointer', fontSize: 11 }} onClick={() => setSelectedModel(selectedModel === m.id ? null : m.id)}>
                    {selectedModel === m.id ? '▲ скрыть' : '▼ показать'}
                  </span>
                )}
              </div>
              {selectedModel === m.id && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
                  {m.product_ids?.map(pid => (
                    <span key={pid} style={{ background: '#1a3a6b44', color: '#93c5fd', padding: '2px 8px', borderRadius: 10, fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      #{pid}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* ── Admin: Add model modal ── */}
      {showAdd && (
        <Modal title="Добавить модель в базу" onClose={() => setShowAdd(false)}>
          <div style={{ display: 'grid', gap: 12 }}>
            <div>
              <label style={S.label}>Название *</label>
              <input style={S.input} placeholder="Например: Гея из Nier Automata" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div>
              <label style={S.label}>Краткое описание</label>
              <textarea style={{ ...S.input, height: 72, resize: 'vertical' }} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div>
              <label style={S.label}>Комиссия с продаж (0–90%)</label>
              <input style={S.input} type="number" min="0" max="90" value={form.commission_percent} onChange={e => setForm(f => ({ ...f, commission_percent: e.target.value }))} />
            </div>
            <div>
              <label style={S.label}>Ссылка на диск (необязательно)</label>
              <input style={S.input} placeholder="https://drive.google.com/..." value={form.download_link} onChange={e => setForm(f => ({ ...f, download_link: e.target.value }))} />
            </div>
            <div>
              <label style={S.label}>Фото (URL или загрузить файл)</label>
              <input style={S.input} placeholder="https://..." value={form.photo_url} onChange={e => setForm(f => ({ ...f, photo_url: e.target.value }))} />
              <div style={{ color: '#9ca3af', fontSize: 12, marginTop: 6 }}>или</div>
              <input type="file" accept="image/*" onChange={e => setPhotoFile(e.target.files[0])} style={{ color: '#9ca3af', fontSize: 13, marginTop: 6 }} />
              {photoFile && <div style={{ color: '#22c55e', fontSize: 11, marginTop: 4 }}>✅ {photoFile.name}</div>}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <button style={S.btn()} onClick={addModel}>✅ Добавить</button>
            <button style={S.btn('#374151')} onClick={() => setShowAdd(false)}>Отмена</button>
          </div>
        </Modal>
      )}

      {/* ── Admin: Edit model modal ── */}
      {showEdit && (
        <Modal title={`✏️ Редактировать модель #${showEdit.id}`} onClose={() => setShowEdit(null)}>
          <div style={{ display: 'grid', gap: 12 }}>
            <div>
              <label style={S.label}>Название</label>
              <input style={S.input} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div>
              <label style={S.label}>Описание</label>
              <textarea style={{ ...S.input, height: 72, resize: 'vertical' }} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div>
              <label style={S.label}>Комиссия с продаж (%)</label>
              <input style={S.input} type="number" min="0" max="90" value={form.commission_percent} onChange={e => setForm(f => ({ ...f, commission_percent: e.target.value }))} />
            </div>
            <div>
              <label style={S.label}>Ссылка на диск</label>
              <input style={S.input} value={form.download_link} onChange={e => setForm(f => ({ ...f, download_link: e.target.value }))} />
            </div>
            <div>
              <label style={S.label}>Фото (URL)</label>
              <input style={S.input} value={form.photo_url} onChange={e => setForm(f => ({ ...f, photo_url: e.target.value }))} />
              {form.photo_url && <img src={form.photo_url} alt="" style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 8, marginTop: 8 }} />}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <button style={S.btn()} onClick={editModel}>💾 Сохранить</button>
            <button style={S.btn('#374151')} onClick={() => setShowEdit(null)}>Отмена</button>
          </div>
        </Modal>
      )}

      {/* ── Executor/Buyer: Request modal ── */}
      {showRequest && (
        <Modal title="📋 Заявка на добавление модели" onClose={() => setShowRequest(false)}>
          <div style={{ display: 'grid', gap: 12 }}>
            <div>
              <label style={S.label}>Название модели *</label>
              <input style={S.input} placeholder="Название персонажа/модели" value={requestForm.model_name} onChange={e => setRequestForm(f => ({ ...f, model_name: e.target.value }))} />
            </div>
            <div>
              <label style={S.label}>Краткое описание</label>
              <textarea style={{ ...S.input, height: 72, resize: 'vertical' }} value={requestForm.model_description} onChange={e => setRequestForm(f => ({ ...f, model_description: e.target.value }))} />
            </div>
            <div>
              <label style={S.label}>Контакты (необязательно)</label>
              <input style={S.input} placeholder="Telegram, email..." value={requestForm.contacts} onChange={e => setRequestForm(f => ({ ...f, contacts: e.target.value }))} />
            </div>
            <div>
              <label style={S.label}>Комиссия с продаж (0–90%)</label>
              <input style={S.input} type="number" min="0" max="90" value={requestForm.commission_percent} onChange={e => setRequestForm(f => ({ ...f, commission_percent: e.target.value }))} />
            </div>
            <div>
              <label style={S.label}>Ссылка на диск (необязательно)</label>
              <input style={S.input} placeholder="https://drive.google.com/..." value={requestForm.download_link} onChange={e => setRequestForm(f => ({ ...f, download_link: e.target.value }))} />
            </div>
            <div>
              <label style={S.label}>Фото (1 шт.)</label>
              <input type="file" accept="image/*" onChange={e => setReqPhoto(e.target.files[0])} style={{ color: '#9ca3af', fontSize: 13 }} />
              {reqPhoto && <div style={{ color: '#22c55e', fontSize: 11, marginTop: 4 }}>✅ {reqPhoto.name}</div>}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <button style={S.btn()} onClick={submitRequest}>📨 Отправить заявку</button>
            <button style={S.btn('#374151')} onClick={() => setShowRequest(false)}>Отмена</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
