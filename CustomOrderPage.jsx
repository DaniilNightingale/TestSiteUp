import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../utils/api';
import { S, Modal, EmptyState } from '../components/UI';

export default function CustomOrderPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [executors, setExecutors] = useState([]);
  const [selectedExecutors, setSelectedExecutors] = useState([]);
  const [form, setForm] = useState({
    title: '', description: '', use_own_model: false, need_modeling: false,
    model_product_id: '', reference_links: '', photo: '',
  });
  const [showExecPicker, setShowExecPicker] = useState(false);
  const [execSearch, setExecSearch] = useState('');
  const [allExecutors, setAllExecutors] = useState([]);

  useEffect(() => {
    const eid = searchParams.get('executor_id');
    const ename = searchParams.get('executor_name');
    if (eid && ename) setSelectedExecutors([{ id: +eid, username: ename }]);
  }, []);

  const loadExecutors = async () => {
    try { const { data } = await api.get('/users/executors', { params: { search: execSearch } }); setAllExecutors(data.executors || []); } catch {}
  };

  useEffect(() => { if (showExecPicker) loadExecutors(); }, [showExecPicker, execSearch]);

  const addExecutor = (ex) => {
    if (selectedExecutors.length >= 5) return alert('Максимум 5 исполнителей');
    if (selectedExecutors.find(e => e.id === ex.id)) return;
    setSelectedExecutors(prev => [...prev, ex]);
    setShowExecPicker(false);
  };

  const removeExecutor = (id) => setSelectedExecutors(prev => prev.filter(e => e.id !== id));

  const startDiscussion = async () => {
    if (!selectedExecutors.length) return alert('Добавьте хотя бы одного исполнителя');
    if (!form.title.trim()) return alert('Введите название заказа');
    try {
      const { data } = await api.post('/orders/custom', {
        ...form, executor_ids: selectedExecutors.map(e => e.id)
      });
      // Переходим в комнату заказа (OrderRoomPage)
      navigate(`/order-room/${data.id}`);
    } catch (e) { alert(e.response?.data?.error || 'Ошибка'); }
  };

  return (
    <div style={S.page}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h2 style={S.title}>🔨 Конструктор заказа</h2>
        <button style={S.btn('#374151')} onClick={() => navigate(-1)}>Отменить</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 24, alignItems: 'start' }}>
        <div>
          {/* Title */}
          <div style={{ ...S.card, padding: 20, marginBottom: 16 }}>
            <div style={{ marginBottom: 14 }}>
              <label style={S.label}>Название заказа</label>
              <input style={S.input} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Кратко опишите задачу" />
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={S.label}>Описание задачи (до 3000 символов)</label>
              <textarea style={{ ...S.input, minHeight: 120, resize: 'vertical' }} maxLength={3000} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              <div style={{ textAlign: 'right', color: '#6b7280', fontSize: 11, marginTop: 4 }}>{form.description.length}/3000</div>
            </div>
          </div>

          {/* Model */}
          <div style={{ ...S.card, padding: 20, marginBottom: 16 }}>
            <h3 style={{ color: '#fff', fontSize: 15, marginBottom: 14 }}>📐 Модель</h3>
            <div style={{ display: 'flex', gap: 20, marginBottom: 14 }}>
              <label style={{ color: '#9ca3af', fontSize: 14, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.use_own_model} onChange={e => setForm(f => ({ ...f, use_own_model: e.target.checked }))} /> Использую свою модель
              </label>
              <label style={{ color: '#9ca3af', fontSize: 14, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.need_modeling} onChange={e => setForm(f => ({ ...f, need_modeling: e.target.checked }))} /> Нужно смоделировать с нуля
              </label>
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={S.label}>ID товара из каталога (необязательно)</label>
              <input style={S.input} value={form.model_product_id} onChange={e => setForm(f => ({ ...f, model_product_id: e.target.value }))} placeholder="ID товара" />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={S.label}>Фото (URL, до 3МБ)</label>
              <input style={S.input} value={form.photo} onChange={e => setForm(f => ({ ...f, photo: e.target.value }))} placeholder="https://..." />
            </div>
            <div>
              <label style={S.label}>Ссылки (референсы)</label>
              <input style={S.input} value={form.reference_links} onChange={e => setForm(f => ({ ...f, reference_links: e.target.value }))} placeholder="https://... (по желанию)" />
            </div>
          </div>
        </div>

        {/* Executors sidebar */}
        <div style={{ ...S.card, padding: 20, position: 'sticky', top: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 style={{ color: '#fff', fontSize: 15, margin: 0 }}>Исполнители ({selectedExecutors.length}/5)</h3>
            <button style={S.btn()} onClick={() => setShowExecPicker(true)}>+ Добавить</button>
          </div>
          {selectedExecutors.length ? selectedExecutors.map(ex => (
            <div key={ex.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ color: '#e5e7eb', fontSize: 14 }}>{ex.username}</div>
              <button onClick={() => removeExecutor(ex.id)} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: 18 }}>×</button>
            </div>
          )) : <div style={{ color: '#6b7280', fontSize: 13, textAlign: 'center', padding: '20px 0' }}>Нет исполнителей</div>}

          <button style={{ ...S.btn(), width: '100%', marginTop: 20, padding: '14px', fontWeight: 700 }} onClick={startDiscussion}>
            💬 Начать обсуждение заказа
          </button>
        </div>
      </div>

      {/* Executor picker */}
      <Modal open={showExecPicker} onClose={() => setShowExecPicker(false)} title="Выбрать исполнителя" width={560}>
        <input style={{ ...S.input, marginBottom: 12 }} placeholder="Поиск..." value={execSearch} onChange={e => setExecSearch(e.target.value)} />
        {allExecutors.map(ex => (
          <div key={ex.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
            <div>
              <div style={{ color: '#fff', fontSize: 14 }}>{ex.username}</div>
              <div style={{ color: '#6b7280', fontSize: 11 }}>ID: {ex.id}</div>
            </div>
            <button style={S.btn()} onClick={() => addExecutor(ex)}>Добавить</button>
          </div>
        ))}
      </Modal>
    </div>
  );
}