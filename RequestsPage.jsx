import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const S = {
  hdr: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 10 },
  title: { color: '#fff', fontSize: 22, fontWeight: 700, margin: 0 },
  row: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  inp: { padding: '7px 12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 7, color: '#fff', fontSize: 13, outline: 'none', width: 200 },
  sel: { padding: '7px 11px', background: '#0d1b2a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 7, color: '#fff', fontSize: 13, cursor: 'pointer' },
  btn: (c) => ({ padding: '7px 14px', background: c || 'rgba(26,58,107,0.6)', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 7, color: '#fff', fontSize: 13, cursor: 'pointer', fontWeight: 500 }),
};

// Типы запросов строго на русском
const TYPE_LABELS_RU = {
  'модель':    'Добавление модели',
  'права':     'Изменение прав',
  'спор':      'Решение спора',
  'товар':     'Редактирование товара',
};

const STATUS_OPTS = [
  { value: 'ожидает',   label: 'Ожидает',   color: '#a855f7' },
  { value: 'принято',   label: 'Принято',   color: '#f59e0b' },
  { value: 'исполнено', label: 'Исполнено', color: '#22c55e' },
  { value: 'отклонено', label: 'Отклонено', color: '#ef4444' },
];

const StatusBadge = ({ status }) => {
  const s = STATUS_OPTS.find(o => o.value === status) || { label: status || 'Ожидает', color: '#6b7280' };
  return (
    <span style={{ padding: '3px 9px', borderRadius: 20, fontSize: 11, fontWeight: 600,
      background: `${s.color}22`, color: s.color, border: `1px solid ${s.color}44` }}>
      {s.label}
    </span>
  );
};

/* ── Модал добавления запроса ────────────────────────────────────────── */
function AddRequestModal({ onClose, onSave }) {
  const [form, setForm] = useState({ title: '', type: 'модель', description: '' });
  const [modelData, setModelData] = useState({ model_name: '', commission_percent: '0', contacts: '', download_link: '', photo_url: '' });
  const inpSt = { width: '100%', padding: '9px 12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' };
  const lbl = { color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block' };
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 16, maxWidth: 500, width: '100%', padding: 28, position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 6, color: '#f87171', cursor: 'pointer', padding: '4px 10px' }}>✕</button>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 20 }}>📋 Новый запрос</h3>
        <div style={{ display: 'grid', gap: 12 }}>
          <div>
            <label style={lbl}>Название *</label>
            <input style={inpSt} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Краткое описание запроса" />
          </div>
          <div>
            <label style={lbl}>Тип запроса</label>
            <select style={inpSt} value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
              {Object.entries(TYPE_LABELS_RU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label style={lbl}>Описание</label>
            <textarea style={{ ...inpSt, height: 80, resize: 'vertical' }} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Подробности..." />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
          <button style={S.btn()} onClick={() => onSave(form, form.type === 'модель' ? {} : null)}>✅ Отправить</button>
          <button style={S.btn('rgba(255,255,255,0.05)')} onClick={onClose}>Отмена</button>
        </div>
      </div>
    </div>
  );
}

/* ── Модал детального просмотра ─────────────────────────────────────── */
function DetailModal({ item, onClose, onStatus, isAdmin }) {
  const lbl = { color: '#6b7280', fontSize: 11, marginBottom: 3 };
  const val = { color: '#e5e7eb', fontSize: 13 };
  const cell = (span) => ({ background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: '10px 13px', gridColumn: span || '1' });

  // Парсим данные модели из JSON если это запрос типа "модель"
  let modelData = null;
  try {
    if (item.model_data_json) modelData = typeof item.model_data_json === 'string' ? JSON.parse(item.model_data_json) : item.model_data_json;
  } catch {}

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 16, maxWidth: 600, width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: 28, position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 6, color: '#f87171', cursor: 'pointer', padding: '4px 10px' }}>✕</button>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 20 }}>📋 Запрос #{item.id}</h3>

        {/* Если это заявка на добавление модели — показываем фото и все данные */}
        {modelData && modelData.photo_url && (
          <div style={{ marginBottom: 16 }}>
            <img src={modelData.photo_url} alt="Фото модели" style={{ width: '100%', maxHeight: 220, objectFit: 'cover', borderRadius: 10 }} />
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div style={cell()}>
            <div style={lbl}>ID</div>
            <div style={val}>#{item.id}</div>
          </div>
          <div style={cell()}>
            <div style={lbl}>Дата</div>
            <div style={val}>{item.created_at?.slice(0, 16)?.replace('T', ' ') || '—'}</div>
          </div>
          <div style={cell()}>
            <div style={lbl}>От пользователя</div>
            <div style={{ color: '#93c5fd', fontSize: 13 }}>#{item.requester_id || item.user_id || '—'}</div>
          </div>
          <div style={cell()}>
            <div style={lbl}>Город</div>
            <div style={val}>{item.city || '—'}</div>
          </div>
          <div style={cell()}>
            <div style={lbl}>Тип запроса</div>
            <div style={val}>{TYPE_LABELS_RU[item.request_type || item.type] || item.request_type || item.type || '—'}</div>
          </div>
          <div style={cell()}>
            <div style={lbl}>Статус</div>
            <StatusBadge status={item.status} />
          </div>
        </div>

        {/* Данные для запроса типа "модель" */}
        {modelData && (
          <>
            <div style={{ background: 'rgba(167,139,250,0.08)', border: '1px solid rgba(167,139,250,0.2)', borderRadius: 10, padding: '12px 14px', marginTop: 10 }}>
              <div style={{ color: '#a78bfa', fontSize: 12, fontWeight: 700, marginBottom: 8 }}>📊 Данные модели</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[
                  ['Название модели', modelData.model_name],
                  ['Комиссия с продаж', modelData.commission_percent ? `${modelData.commission_percent}%` : '—'],
                  ['Контакты', modelData.contacts || '—'],
                ].map(([k, v]) => (
                  <div key={k} style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: '8px 11px' }}>
                    <div style={{ color: '#6b7280', fontSize: 11 }}>{k}</div>
                    <div style={{ color: '#e5e7eb', fontSize: 13 }}>{v || '—'}</div>
                  </div>
                ))}
              </div>
              {modelData.model_description && (
                <div style={{ marginTop: 10, background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: '10px 12px' }}>
                  <div style={{ color: '#6b7280', fontSize: 11, marginBottom: 4 }}>Описание</div>
                  <div style={{ color: '#e5e7eb', fontSize: 13, whiteSpace: 'pre-wrap' }}>{modelData.model_description}</div>
                </div>
              )}
              {modelData.download_link && (
                <div style={{ marginTop: 10, background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: '10px 12px' }}>
                  <div style={{ color: '#6b7280', fontSize: 11, marginBottom: 4 }}>Ссылка на диск</div>
                  <a href={modelData.download_link} target="_blank" rel="noreferrer" style={{ color: '#60a5fa', fontSize: 13 }}>🔗 Открыть ссылку</a>
                </div>
              )}
            </div>
          </>
        )}

        {/* Название и описание запроса */}
        {item.title && (
          <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: '10px 13px', marginTop: 10 }}>
            <div style={lbl}>Название</div>
            <div style={val}>{item.title}</div>
          </div>
        )}
        {item.description && (
          <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: '10px 13px', marginTop: 10 }}>
            <div style={lbl}>Описание</div>
            <div style={{ ...val, whiteSpace: 'pre-wrap' }}>{item.description}</div>
          </div>
        )}

        {/* Действия администратора */}
        {isAdmin && (
          <div style={{ marginTop: 16 }}>
            <div style={{ color: '#9ca3af', fontSize: 12, marginBottom: 8 }}>Изменить статус:</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button onClick={() => onStatus(item.id, 'принято')}   style={{ ...S.btn('rgba(245,158,11,0.2)'), fontSize: 12 }}>✓ Принято</button>
              <button onClick={() => onStatus(item.id, 'исполнено')} style={{ ...S.btn('rgba(34,197,94,0.2)'), fontSize: 12 }}>✅ Исполнено</button>
              <button onClick={() => onStatus(item.id, 'отклонено')} style={{ ...S.btn('rgba(239,68,68,0.2)'), fontSize: 12 }}>✕ Отклонено</button>
            </div>
          </div>
        )}

        <div style={{ marginTop: 18 }}>
          <button style={S.btn('rgba(255,255,255,0.05)')} onClick={onClose}>Закрыть</button>
        </div>
      </div>
    </div>
  );
}

export default function RequestsPage() {
  const { user } = useAuth();
  const role = user?.role || 'buyer';
  const isAdmin = role === 'admin';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [detail, setDetail] = useState(null);
  const [toast, setToast] = useState('');
  const showToast = (m) => { setToast(m); setTimeout(() => setToast(''), 2500); };

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (typeFilter) params.append('type', typeFilter);
      if (statusFilter) params.append('status', statusFilter);
      const url = isAdmin ? `/requests?${params}` : `/requests/my?${params}`;
      const { data } = await api.get(url);
      setItems(data?.requests || data || []);
    } catch { setItems([]); }
    setLoading(false);
  };

  useEffect(() => { load(); }, [search, typeFilter, statusFilter]);

  const handleAdd = async (form, modelDataParam) => {
    try {
      const payload = { ...form, request_type: form.type, model_data: modelDataParam };
      await api.post('/requests', payload);
      showToast('✅ Запрос отправлен');
      setShowAdd(false); load();
    } catch (e) { showToast(e.response?.data?.error || 'Ошибка'); }
  };

  const handleStatus = async (id, status) => {
    try {
      await api.put(`/requests/${id}/status`, { status });
      showToast(`✅ Статус: ${status}`);
      setDetail(null);
      load();
    } catch { showToast('Ошибка'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Удалить запрос?')) return;
    try { await api.delete(`/requests/${id}`); load(); }
    catch { showToast('Ошибка'); }
  };

  return (
    <div>
      {toast && <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 9999, background: 'rgba(26,58,107,0.95)', border: '1px solid rgba(74,122,181,0.5)', borderRadius: 10, padding: '12px 20px', color: '#fff', fontSize: 14 }}>{toast}</div>}

      <div style={S.hdr}>
        <h1 style={S.title}>{isAdmin ? '📋 Запросы (все)' : '📋 Мои запросы'}</h1>
        <div style={S.row}>
          <input style={S.inp} placeholder="🔍 Поиск..." value={search} onChange={e => setSearch(e.target.value)} />
          <select style={S.sel} value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
            <option value="">Все типы</option>
            {Object.entries(TYPE_LABELS_RU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select style={S.sel} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="">Все статусы</option>
            {STATUS_OPTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          {!isAdmin && role !== 'buyer' && (
            <button style={S.btn()} onClick={() => setShowAdd(true)}>➕ Добавить запрос</button>
          )}
        </div>
      </div>

      {loading ? (
        <div style={{ color: '#6b7280', textAlign: 'center', padding: '60px 0' }}>⏳ Загрузка...</div>
      ) : items.length === 0 ? (
        <div style={{ color: '#6b7280', textAlign: 'center', padding: '60px 0' }}>
          <div style={{ fontSize: 40, marginBottom: 10 }}>📋</div>
          <div>Запросов нет</div>
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                {['ID', 'Название', 'От', 'Дата', 'Город', 'Тип', 'Статус', 'Действия'].map(h => (
                  <th key={h} style={{ padding: '10px 12px', color: '#9ca3af', fontWeight: 600, textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((r, i) => (
                <tr key={r.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)' }}>
                  <td style={{ padding: '9px 12px', color: '#6b7280' }}>#{r.id}</td>
                  <td style={{ padding: '9px 12px', color: '#e5e7eb', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.title}</td>
                  <td style={{ padding: '9px 12px', color: '#93c5fd' }}>#{r.requester_id || r.user_id}</td>
                  <td style={{ padding: '9px 12px', color: '#6b7280', whiteSpace: 'nowrap' }}>{r.created_at?.slice(0, 10)}</td>
                  <td style={{ padding: '9px 12px', color: '#6b7280' }}>{r.city || '—'}</td>
                  <td style={{ padding: '9px 12px', color: '#9ca3af' }}>{TYPE_LABELS_RU[r.request_type || r.type] || r.request_type || r.type}</td>
                  <td style={{ padding: '9px 12px' }}><StatusBadge status={r.status} /></td>
                  <td style={{ padding: '9px 12px' }}>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button onClick={() => setDetail(r)} title="Подробнее" style={{ ...S.btn('rgba(74,122,181,0.2)'), fontSize: 11, padding: '4px 9px' }}>👁</button>
                      {isAdmin && (
                        <>
                          <button onClick={() => handleStatus(r.id, 'принято')}   title="Принято"   style={{ ...S.btn('rgba(245,158,11,0.2)'), fontSize: 11, padding: '4px 9px' }}>✓</button>
                          <button onClick={() => handleStatus(r.id, 'исполнено')} title="Исполнено" style={{ ...S.btn('rgba(34,197,94,0.2)'), fontSize: 11, padding: '4px 9px' }}>✅</button>
                          <button onClick={() => handleStatus(r.id, 'отклонено')} title="Отклонено" style={{ ...S.btn('rgba(220,38,38,0.15)'), fontSize: 11, padding: '4px 9px' }}>✕</button>
                        </>
                      )}
                      <button onClick={() => handleDelete(r.id)} style={{ ...S.btn('rgba(220,38,38,0.1)'), fontSize: 11, padding: '4px 9px' }}>🗑</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showAdd && <AddRequestModal onClose={() => setShowAdd(false)} onSave={handleAdd} />}
      {detail && <DetailModal item={detail} onClose={() => setDetail(null)} onStatus={handleStatus} isAdmin={isAdmin} />}
    </div>
  );
}