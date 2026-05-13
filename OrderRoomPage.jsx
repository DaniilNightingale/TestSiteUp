import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

/* ── Стили ─────────────────────────────────────────────────────────────── */
const S = {
  page:  { background: '#080d14', minHeight: '100vh', padding: '20px', fontFamily: "'Segoe UI', sans-serif", color: '#e5e7eb' },
  card:  { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: 16 },
  btn:   (c) => ({ padding: '8px 16px', background: c || 'rgba(26,58,107,0.7)', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 8, color: '#fff', fontSize: 13, cursor: 'pointer', fontWeight: 500, transition: 'all 0.15s' }),
  input: { width: '100%', padding: '8px 12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8, color: '#fff', fontSize: 14, outline: 'none', boxSizing: 'border-box' },
  label: { color: '#9ca3af', fontSize: 11, marginBottom: 5, display: 'block', textTransform: 'uppercase', letterSpacing: '0.05em' },
  tag:   (c) => ({ display: 'inline-block', padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: `${c}22`, color: c, border: `1px solid ${c}44` }),
};

const STATUS_MAP = {
  discussion:    { color: '#f59e0b', label: '💬 В обсуждении' },
  paid:          { color: '#22c55e', label: '💰 Оплачен' },
  in_progress:   { color: '#3b82f6', label: '🔨 В работе' },
  waiting_send:  { color: '#8b5cf6', label: '📦 Ожидает отправки' },
  completed:     { color: '#22c55e', label: '✨ Завершён' },
  cancelled:     { color: '#ef4444', label: '❌ Отменён' },
};

/* ── Модал жалобы ──────────────────────────────────────────────────────── */
function ComplaintModal({ orderId, onClose }) {
  const [reason, setReason] = useState('');
  const [refund, setRefund] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!reason.trim()) { alert('Укажите причину жалобы'); return; }
    setLoading(true);
    try {
      await api.post(`/orders/custom/${orderId}/complaint`, { reason, need_refund: refund });
      alert('✅ Жалоба отправлена администратору');
      onClose();
    } catch (e) {
      alert(e.response?.data?.error || 'Ошибка отправки жалобы');
    } finally { setLoading(false); }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 16, maxWidth: 440, width: '100%', padding: 28, position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, ...S.btn('rgba(220,38,38,0.15)'), color: '#f87171', padding: '4px 10px' }}>✕</button>
        <h3 style={{ color: '#f87171', marginTop: 0, marginBottom: 18 }}>⚠️ Жалоба администратору</h3>
        <div style={{ display: 'grid', gap: 14 }}>
          <div>
            <label style={S.label}>Причина жалобы *</label>
            <textarea style={{ ...S.input, height: 100, resize: 'vertical' }}
              placeholder="Опишите проблему подробно..."
              value={reason} onChange={e => setReason(e.target.value)} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#e5e7eb', fontSize: 14, cursor: 'pointer' }}>
            <input type="checkbox" checked={refund} onChange={e => setRefund(e.target.checked)}
              style={{ width: 16, height: 16, accentColor: '#3b82f6' }} />
            Запросить возврат средств
          </label>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <button style={S.btn('rgba(239,68,68,0.3)')} onClick={submit} disabled={loading}>
            {loading ? '⏳...' : '📤 Отправить жалобу'}
          </button>
          <button style={S.btn('rgba(255,255,255,0.05)')} onClick={onClose}>Отмена</button>
        </div>
      </div>
    </div>
  );
}

/* ── Модал начальной информации ────────────────────────────────────────── */
function OrderInfoModal({ order, onClose }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 16, maxWidth: 520, width: '100%', padding: 28, position: 'relative', maxHeight: '80vh', overflowY: 'auto' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, ...S.btn('rgba(220,38,38,0.15)'), color: '#f87171', padding: '4px 10px' }}>✕</button>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 18 }}>📋 Начальная информация по заказу</h3>
        <div style={{ display: 'grid', gap: 12, fontSize: 14 }}>
          {[
            ['Название', order.title],
            ['Описание', order.description],
            ['Покупатель', `${order.buyer_name} (#${order.buyer_id})`],
            ['Дата создания', order.created_at?.slice(0, 16)?.replace('T', ' ')],
            ['Ссылки/Референс', order.reference_links || '—'],
            ['Своя модель', order.use_own_model ? '✅ Да' : '❌ Нет'],
            ['Нужно моделирование', order.need_modeling ? '✅ Да' : '❌ Нет'],
          ].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span style={{ color: '#6b7280', minWidth: 160, flexShrink: 0 }}>{k}:</span>
              <span style={{ color: '#e5e7eb', wordBreak: 'break-word' }}>{v || '—'}</span>
            </div>
          ))}
          {order.photo && (
            <div>
              <span style={{ color: '#6b7280' }}>Фото:</span>
              <img src={order.photo} alt="Фото заказа" style={{ maxWidth: '100%', borderRadius: 8, marginTop: 8 }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Поле с блокировкой на 1 минуту ───────────────────────────────────── */
function LockedField({ label, value, lockedUntil, onChange, onSave, readOnly = false, type = 'text' }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value || '');
  const [saving, setSaving] = useState(false);
  const now = new Date();
  const locked = lockedUntil && new Date(lockedUntil) > now;
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (!locked) return;
    const interval = setInterval(() => {
      const rem = Math.max(0, new Date(lockedUntil) - Date.now());
      setRemaining(rem);
      if (rem <= 0) clearInterval(interval);
    }, 1000);
    return () => clearInterval(interval);
  }, [lockedUntil]);

  useEffect(() => { setDraft(value || ''); }, [value]);

  const save = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      setEditing(false);
    } catch (e) {
      alert(e.response?.data?.error || 'Ошибка сохранения');
    } finally { setSaving(false); }
  };

  const remStr = remaining > 0
    ? `${Math.floor(remaining / 60000)}:${String(Math.floor((remaining % 60000) / 1000)).padStart(2, '0')}`
    : '';

  return (
    <div style={{ marginBottom: 12 }}>
      <label style={S.label}>
        {label}
        {locked && <span style={{ color: '#f59e0b', marginLeft: 8 }}>🔒 {remStr}</span>}
      </label>
      {editing && !readOnly ? (
        <div style={{ display: 'flex', gap: 8 }}>
          {type === 'number' ? (
            <input type="number" style={{ ...S.input, flex: 1 }} value={draft} onChange={e => setDraft(e.target.value)} />
          ) : (
            <textarea style={{ ...S.input, flex: 1, height: 70, resize: 'vertical' }}
              value={draft} onChange={e => setDraft(e.target.value)} />
          )}
          <button style={{ ...S.btn('rgba(34,197,94,0.3)'), padding: '4px 12px', height: 'fit-content', alignSelf: 'flex-end' }}
            onClick={save} disabled={saving}>
            {saving ? '...' : '✓'}
          </button>
          <button style={{ ...S.btn('rgba(255,255,255,0.05)'), padding: '4px 10px', height: 'fit-content', alignSelf: 'flex-end' }}
            onClick={() => { setEditing(false); setDraft(value || ''); }}>✕</button>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <div style={{ flex: 1, padding: '8px 12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, color: '#e5e7eb', fontSize: 14, minHeight: 36, wordBreak: 'break-word' }}>
            {value || <span style={{ color: '#6b7280', fontStyle: 'italic' }}>Не указано</span>}
          </div>
          {!readOnly && (
            <button style={{ ...S.btn(locked ? 'rgba(100,100,100,0.3)' : undefined), padding: '6px 12px' }}
              onClick={() => { if (!locked) { setDraft(value || ''); setEditing(true); } }}
              disabled={!!locked} title={locked ? `Заблокировано на ${remStr}` : 'Редактировать'}>
              ✏️
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   Главная страница OrderRoomPage
══════════════════════════════════════════════════════════════════════════ */
export default function OrderRoomPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [order, setOrder]         = useState(null);
  const [executors, setExecutors] = useState([]);
  const [messages, setMessages]   = useState([]);
  const [chatText, setChatText]   = useState('');
  const [loading, setLoading]     = useState(true);
  const [notes, setNotes]         = useState('');
  const [notesSaving, setNotesSaving] = useState(false);
  const [showInfo, setShowInfo]   = useState(false);
  const [showComplaint, setShowComplaint] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [showAddExecutor, setShowAddExecutor] = useState(false);
  const [executorSearch, setExecutorSearch] = useState('');
  const [executorList, setExecutorList] = useState([]);
  const [loadingExecutors, setLoadingExecutors] = useState(false);
  const bottomRef = useRef(null);

  const isBuyer    = user?.role === 'buyer'   || order?.buyer_id === user?.id;
  const isExecutor = executors.some(e => e.executor_id === user?.id);
  const isAdmin    = user?.role === 'admin';
  const myExec     = executors.find(e => e.executor_id === user?.id);

  /* ── Загрузка ─────────────────────────────────────────────────────────── */
  const load = useCallback(async (silent = false) => {
    try {
      const { data } = await api.get(`/orders/custom/${orderId}`);
      setOrder(data.order);
      setExecutors(data.executors || []);
      setNotes(data.order?.notes || '');

      // Сообщения из чата комнаты заказа
      if (data.order?.chat_id) {
        try {
          const msgR = await api.get(`/chats/${data.order.chat_id}/messages`);
          setMessages(msgR.data?.messages || msgR.data || []);
        } catch (chatErr) {
          console.warn('Чат не найден, используем fallback:', chatErr.message);
          setMessages(data.messages || []);
        }
      } else {
        setMessages(data.messages || []);
      }
    } catch (e) {
      console.error('Ошибка загрузки заказа:', e.response?.data || e.message);
      if (!silent && e.response?.status !== 404) {
        alert('Ошибка загрузки заказа: ' + (e.response?.data?.error || e.message));
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    load();
    // Polling сообщений каждые 5 сек
    const interval = setInterval(() => load(true), 5000);
    return () => clearInterval(interval);
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  /* ── Отправка сообщения ──────────────────────────────────────────────── */
  const sendMessage = async () => {
    if (!chatText.trim() || sendingMsg) return;
    setSendingMsg(true);
    try {
      if (order?.chat_id) {
        await api.post(`/chats/${order.chat_id}/messages`, { content: chatText });
      } else {
        await api.post(`/orders/custom/${orderId}/message`, { content: chatText });
      }
      setChatText('');
      await load(true);
    } catch (e) {
      alert(e.response?.data?.error || 'Ошибка отправки');
    } finally { setSendingMsg(false); }
  };

  /* ── Сохранение поля исполнителя (ТЗ / цена / время) ─────────────────── */
  // executorId нужен когда покупатель редактирует чужой блок
  const saveExecutorField = async (field, value, executorId) => {
    const payload = { [field]: value };
    if (executorId && order?.buyer_id === user?.id) payload.executor_id = executorId;
    await api.put(`/orders/custom/${orderId}/executor`, payload);
    await load(true);
  };

  /* ── Подтвердить заказ (исполнитель) ─────────────────────────────────── */
  const confirmOrder = async () => {
    try {
      await api.put(`/orders/custom/${orderId}/confirm`);
      await load(true);
    } catch (e) { alert(e.response?.data?.error || 'Ошибка'); }
  };

  /* ── Отказаться от заказа (исполнитель) ─────────────────────────────── */
  const refuseOrder = async () => {
    if (!confirm('Вы уверены, что хотите отказаться от заказа?')) return;
    try {
      await api.put(`/orders/custom/${orderId}/refuse`);
      navigate('/orders');
    } catch (e) { alert(e.response?.data?.error || 'Ошибка'); }
  };

  /* ── Приступить к исполнению (покупатель) ────────────────────────────── */
  const startOrder = async () => {
    try {
      await api.put(`/orders/custom/${orderId}/start`);
      await load(true);
    } catch (e) { alert(e.response?.data?.error || 'Ошибка'); }
  };

  /* ── Сохранить заметки (только покупатель) ───────────────────────────── */
  const saveNotes = async () => {
    setNotesSaving(true);
    try {
      await api.put(`/orders/custom/${orderId}/notes`, { notes });
      alert('✅ Заметки сохранены');
    } catch (e) { alert(e.response?.data?.error || 'Ошибка'); }
    finally { setNotesSaving(false); }
  };

  /* ── Загрузить список исполнителей для добавления ──────────────────── */
  const loadExecutorList = async (search = '') => {
    setLoadingExecutors(true);
    try {
      const { data } = await api.get(`/users/executors${search ? '?search=' + encodeURIComponent(search) : ''}`);
      setExecutorList(data.executors || data.users || []);
    } catch { setExecutorList([]); }
    finally { setLoadingExecutors(false); }
  };

  /* ── Добавить исполнителя ────────────────────────────────────────────── */
  const addExecutor = async (executorId) => {
    try {
      await api.post(`/orders/custom/${orderId}/executor/add`, { executor_id: executorId });
      await load(true);
      setShowAddExecutor(false);
    } catch (e) { alert(e.response?.data?.error || 'Ошибка добавления'); }
  };

  /* ── Удалить исполнителя ─────────────────────────────────────────────── */
  const removeExecutor = async (executorId, name) => {
    if (!confirm(`Удалить исполнителя ${name} из заказа?`)) return;
    try {
      await api.delete(`/orders/custom/${orderId}/executor/${executorId}`);
      await load(true);
    } catch (e) { alert(e.response?.data?.error || 'Ошибка удаления'); }
  };

  /* ── Расчёт дедлайна ─────────────────────────────────────────────────── */
  const calcDeadline = () => {
    const maxDays = Math.max(...executors.map(e => parseFloat(e.time_days) || 0));
    if (!maxDays) return null;
    const d = new Date(Date.now() + maxDays * 86400000);
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  /* ── Итоговая сумма ──────────────────────────────────────────────────── */
  const totalPrice = executors.reduce((s, e) => s + (parseFloat(e.price) || 0), 0);
  const guaranteeAmount = order?.guarantee_percent ? totalPrice * order.guarantee_percent / 100 : 0;
  const finalPrice = totalPrice + guaranteeAmount;

  const allConfirmed = executors.length > 0 && executors.every(e => e.confirmed && !e.refused);
  const deadline = calcDeadline();
  const status = STATUS_MAP[order?.status] || { color: '#9ca3af', label: order?.status || '—' };

  /* ── Loading / not found ──────────────────────────────────────────────── */
  if (loading) return (
    <div style={{ background: '#080d14', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6b7280' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 12 }}>⏳</div>
        <div>Загрузка комнаты заказа...</div>
      </div>
    </div>
  );

  if (!order) return (
    <div style={{ background: '#080d14', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ ...S.card, textAlign: 'center', padding: 60 }}>
        <div style={{ fontSize: 48, marginBottom: 12 }}>📦</div>
        <div style={{ color: '#6b7280', marginBottom: 16 }}>Заказ не найден или у вас нет доступа</div>
        <button style={S.btn()} onClick={() => navigate('/orders')}>← К заказам</button>
      </div>
    </div>
  );

  return (
    <div style={S.page}>
      {/* ── Заголовок ──────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
            <button style={{ ...S.btn('rgba(255,255,255,0.05)'), padding: '5px 12px', fontSize: 12 }} onClick={() => navigate(-1)}>← Назад</button>
            <h2 style={{ color: '#fff', margin: 0, fontSize: 20, fontWeight: 700 }}>{order.title}</h2>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ color: '#6b7280', fontSize: 12 }}>Комната заказа #{order.id}</span>
            <span style={S.tag(status.color)}>{status.label}</span>
            {order.status !== 'discussion' && deadline && (
              <span style={{ color: '#93c5fd', fontSize: 12 }}>📅 Дедлайн: {deadline}</span>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button style={S.btn()} onClick={() => setShowInfo(true)}>📋 Инфо о заказе</button>
          {(isBuyer || isAdmin) && order.status !== 'cancelled' && order.status !== 'completed' && (
            <button style={{ ...S.btn('rgba(239,68,68,0.2)'), color: '#f87171' }} onClick={() => setShowComplaint(true)}>
              ⚠️ Жалоба
            </button>
          )}
        </div>
      </div>

      {/* ── Основная сетка ─────────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 16, alignItems: 'start' }}>

        {/* ── ЛЕВАЯ КОЛОНКА: Чат + Заметки ──────────────────────────── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Чат */}
          <div style={S.card}>
            <h3 style={{ color: '#fff', fontSize: 15, margin: '0 0 12px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
              💬 Общий чат заказа
              <span style={{ color: '#6b7280', fontSize: 11, fontWeight: 400 }}>Видят все участники</span>
            </h3>
            <div style={{ height: 360, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 6, marginBottom: 12 }}>
              {messages.length === 0 && (
                <div style={{ color: '#6b7280', textAlign: 'center', padding: '40px 0', fontSize: 13 }}>
                  Нет сообщений. Начните обсуждение!
                </div>
              )}
              {messages.map((m, i) => {
                const isOwn = m.sender_id === user?.id;
                if (m.is_system) return (
                  <div key={m.id || i} style={{ display: 'flex', justifyContent: 'center' }}>
                    <div style={{ background: 'rgba(74,122,181,0.1)', border: '1px solid rgba(74,122,181,0.2)', borderRadius: 10, padding: '5px 14px', color: '#93c5fd', fontSize: 12, fontStyle: 'italic', maxWidth: '80%', textAlign: 'center' }}>
                      {m.content || m.text}
                    </div>
                  </div>
                );
                return (
                  <div key={m.id || i} style={{ display: 'flex', justifyContent: isOwn ? 'flex-end' : 'flex-start' }}>
                    <div style={{ maxWidth: '75%' }}>
                      {!isOwn && (
                        <div style={{ color: '#4a7ab5', fontSize: 11, marginBottom: 3, fontWeight: 600 }}>
                          {m.sender_name || m.sender_username || m.username}
                        </div>
                      )}
                      <div style={{
                        background: isOwn ? 'rgba(26,58,107,0.7)' : 'rgba(255,255,255,0.05)',
                        border: `1px solid ${isOwn ? 'rgba(74,122,181,0.3)' : 'rgba(255,255,255,0.07)'}`,
                        borderRadius: isOwn ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
                        padding: '8px 13px', color: '#e5e7eb', fontSize: 14, lineHeight: 1.5, wordBreak: 'break-word',
                      }}>
                        {m.content || m.text}
                      </div>
                      <div style={{ color: '#6b7280', fontSize: 10, marginTop: 3, textAlign: isOwn ? 'right' : 'left' }}>
                        {m.created_at ? new Date(m.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : ''}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>
            {/* Ввод */}
            <div style={{ display: 'flex', gap: 10 }}>
              <input
                value={chatText}
                onChange={e => setChatText(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), sendMessage())}
                placeholder="Написать сообщение всем участникам..."
                style={{ flex: 1, padding: '9px 13px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', fontSize: 14, outline: 'none' }}
              />
              <button onClick={sendMessage} disabled={!chatText.trim() || sendingMsg}
                style={{ ...S.btn('rgba(26,58,107,0.9)'), padding: '9px 16px', fontSize: 16 }}>
                {sendingMsg ? '⏳' : '➤'}
              </button>
            </div>
          </div>

          {/* Поля ТЗ для каждого исполнителя */}
          {executors.filter(e => !e.refused).map(ex => {
            const canEditTz   = (order.buyer_id === user?.id || ex.executor_id === user?.id || isAdmin) && order.status === 'discussion';
            const canEditPrice = canEditTz;
            const canEditTime  = (ex.executor_id === user?.id || isAdmin) && order.status === 'discussion';

            return (
              <div key={ex.id} style={{ ...S.card, borderColor: ex.confirmed ? 'rgba(34,197,94,0.3)' : 'rgba(245,158,11,0.2)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <div style={{ width: 32, height: 32, borderRadius: '50%', background: ex.confirmed ? 'rgba(34,197,94,0.2)' : 'rgba(245,158,11,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>
                    {ex.confirmed ? '✅' : '🟡'}
                  </div>
                  <div>
                    <div style={{ color: '#fff', fontWeight: 600, fontSize: 14 }}>{ex.username}</div>
                    <div style={{ color: '#6b7280', fontSize: 11 }}>Исполнитель #{ex.executor_id}</div>
                  </div>
                  <div style={{ marginLeft: 'auto' }}>
                    {ex.confirmed
                      ? <span style={S.tag('#22c55e')}>✓ Подтвердил</span>
                      : <span style={S.tag('#f59e0b')}>⏳ Ожидает</span>
                    }
                  </div>
                </div>

                {/* Видят только покупатель и данный исполнитель */}
                {(order.buyer_id === user?.id || ex.executor_id === user?.id || isAdmin) && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div style={{ gridColumn: '1/-1' }}>
                      <LockedField
                        label={`ТЗ для ${ex.username}`}
                        value={ex.tz}
                        lockedUntil={ex.tz_locked_until}
                        readOnly={!canEditTz}
                        onSave={(v) => saveExecutorField('tz', v, ex.executor_id)}
                      />
                    </div>
                    <LockedField
                      label="Цена (₽)"
                      value={ex.price ? `${ex.price} ₽` : ''}
                      lockedUntil={ex.price_locked_until}
                      readOnly={!canEditPrice}
                      type="number"
                      onSave={(v) => saveExecutorField('price', v, ex.executor_id)}
                    />
                    <LockedField
                      label="Срок (дней)"
                      value={ex.time_days ? `${ex.time_days} дн.` : ''}
                      lockedUntil={ex.time_locked_until}
                      readOnly={!canEditTime}
                      type="number"
                      onSave={(v) => saveExecutorField('time_days', v, ex.executor_id)}
                    />
                  </div>
                )}
              </div>
            );
          })}

          {/* Заметки (пометки) — видят все, редактирует только покупатель */}
          <div style={S.card}>
            <h3 style={{ color: '#fff', fontSize: 14, margin: '0 0 10px 0' }}>
              📝 Пометки к заказу
              <span style={{ color: '#6b7280', fontSize: 11, fontWeight: 400, marginLeft: 8 }}>до 300 символов · видят все</span>
            </h3>
            {order.buyer_id === user?.id ? (
              <>
                <textarea
                  style={{ ...S.input, height: 80, resize: 'vertical' }}
                  maxLength={300}
                  placeholder="Заметки, видимые всем участникам..."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                  <span style={{ color: '#6b7280', fontSize: 11 }}>{notes.length}/300</span>
                  <button style={S.btn('rgba(34,197,94,0.2)')} onClick={saveNotes} disabled={notesSaving}>
                    {notesSaving ? '⏳...' : '💾 Сохранить'}
                  </button>
                </div>
              </>
            ) : (
              <div style={{ color: '#9ca3af', fontSize: 14, padding: '8px 0' }}>
                {order.notes || <span style={{ fontStyle: 'italic' }}>Нет пометок</span>}
              </div>
            )}
          </div>
        </div>

        {/* ── ПРАВАЯ КОЛОНКА: Исполнители + Финансы + Действия ─────── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Список исполнителей */}
          <div style={S.card}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 style={{ color: '#fff', fontSize: 14, margin: 0 }}>
                👷 Исполнители ({executors.filter(e => !e.refused).length}/5)
              </h3>
              {order?.buyer_id === user?.id && order?.status === 'discussion' && executors.filter(e=>!e.refused).length < 5 && (
                <button style={{ ...S.btn('rgba(34,197,94,0.2)'), color: '#22c55e', padding: '5px 12px', fontSize: 12 }}
                  onClick={() => { setShowAddExecutor(true); loadExecutorList(); }}>
                  + Добавить
                </button>
              )}
            </div>
            {executors.length === 0 ? (
              <div style={{ color: '#6b7280', fontSize: 13, textAlign: 'center', padding: '16px 0' }}>
                Нет исполнителей
              </div>
            ) : executors.map(ex => (
              <div key={ex.id} style={{
                padding: '10px 12px', borderRadius: 8, marginBottom: 8,
                background: ex.refused ? 'rgba(239,68,68,0.06)' : ex.confirmed ? 'rgba(34,197,94,0.07)' : 'rgba(245,158,11,0.07)',
                border: `1px solid ${ex.refused ? 'rgba(239,68,68,0.25)' : ex.confirmed ? 'rgba(34,197,94,0.25)' : 'rgba(245,158,11,0.25)'}`,
                opacity: ex.refused ? 0.6 : 1,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: '#fff', fontWeight: 600, fontSize: 13 }}>
                    {ex.refused ? '❌ ' : ex.confirmed ? '✅ ' : '🟡 '}{ex.username}
                  </span>
                  <span style={{ color: '#6b7280', fontSize: 11 }}>#{ex.executor_id}</span>
                </div>
                {ex.price && !ex.refused && (
                  <div style={{ color: '#22c55e', fontSize: 12, marginTop: 4 }}>
                    💰 {parseFloat(ex.price).toLocaleString()} ₽
                    {ex.time_days && <span style={{ color: '#9ca3af', marginLeft: 8 }}>⏱ {ex.time_days} дн.</span>}
                  </div>
                )}
                {ex.refused && <div style={{ color: '#f87171', fontSize: 11, marginTop: 3 }}>Отказался от участия</div>}
                {order?.buyer_id === user?.id && order?.status === 'discussion' && !ex.refused && (
                  <button
                    style={{ ...S.btn('rgba(239,68,68,0.15)'), color: '#f87171', padding: '3px 9px', fontSize: 11, marginTop: 6, width: '100%' }}
                    onClick={() => removeExecutor(ex.executor_id, ex.username)}>
                    ✕ Убрать из заказа
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Финансы */}
          <div style={S.card}>
            <h3 style={{ color: '#fff', fontSize: 14, margin: '0 0 12px 0' }}>💰 Итоговая стоимость</h3>
            <div style={{ fontSize: 13, color: '#9ca3af' }}>
              {executors.filter(e => !e.refused && e.price).map(ex => (
                <div key={ex.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span>{ex.username}:</span>
                  <span style={{ color: '#e5e7eb' }}>{parseFloat(ex.price).toLocaleString()} ₽</span>
                </div>
              ))}
              {guaranteeAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span>Гарантия ({order.guarantee_percent}%):</span>
                  <span style={{ color: '#e5e7eb' }}>+{guaranteeAmount.toLocaleString()} ₽</span>
                </div>
              )}
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 10, marginTop: 8, display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#fff', fontWeight: 600, fontSize: 15 }}>Итого:</span>
                <span style={{ color: '#22c55e', fontWeight: 700, fontSize: 18 }}>{finalPrice.toLocaleString()} ₽</span>
              </div>
              {isExecutor && (
                <div style={{ color: '#6b7280', fontSize: 11, marginTop: 6, textAlign: 'right' }}>
                  * Комиссия платформы 2%
                </div>
              )}
            </div>

            {deadline && (
              <div style={{ marginTop: 12, padding: '8px 12px', background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: 8, fontSize: 12, color: '#93c5fd', textAlign: 'center' }}>
                📅 Весь проект будет готов не позднее:<br />
                <strong style={{ fontSize: 13 }}>{deadline}</strong>
              </div>
            )}
          </div>

          {/* Действия по роли */}
          <div style={S.card}>
            <h3 style={{ color: '#fff', fontSize: 14, margin: '0 0 12px 0' }}>🎯 Действия</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>

              {/* ПОКУПАТЕЛЬ */}
              {order.buyer_id === user?.id && order.status === 'discussion' && (
                <>
                  {!allConfirmed ? (
                    <div style={{ padding: '10px 14px', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 8, color: '#f59e0b', fontSize: 13, textAlign: 'center' }}>
                      ⏳ Ожидание подтверждения от всех исполнителей
                    </div>
                  ) : (
                    <button style={{ ...S.btn('rgba(34,197,94,0.3)'), padding: '12px', fontWeight: 700, fontSize: 14, color: '#22c55e' }}
                      onClick={startOrder}>
                      🚀 Приступить к исполнению
                    </button>
                  )}
                  <button style={{ ...S.btn('rgba(59,130,246,0.2)'), padding: '10px' }}
                    onClick={async () => {
                      const p = order.guarantee_percent ? 0 : 5;
                      try {
                        await api.put(`/orders/custom/${orderId}/guarantee`, { guarantee_percent: p });
                        await load(true);
                      } catch {}
                    }}>
                    🛡️ {order.guarantee_percent ? `Гарантия: ${order.guarantee_percent}% (убрать)` : 'Добавить гарантию (+5%)'}
                  </button>
                </>
              )}

              {/* ИСПОЛНИТЕЛЬ */}
              {isExecutor && !myExec?.refused && (
                <>
                  {!myExec?.confirmed && order.status === 'discussion' && (
                    <button style={{ ...S.btn('rgba(34,197,94,0.3)'), padding: '12px', fontWeight: 600, color: '#22c55e' }}
                      onClick={confirmOrder}>
                      ✅ Подтвердить участие
                    </button>
                  )}
                  {myExec?.confirmed && order.status === 'discussion' && (
                    <div style={{ padding: '8px 14px', background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)', borderRadius: 8, color: '#22c55e', fontSize: 13, textAlign: 'center' }}>
                      ✅ Вы подтвердили участие
                    </div>
                  )}
                  {order.status === 'discussion' && (
                    <button style={{ ...S.btn('rgba(239,68,68,0.2)'), color: '#f87171', padding: '10px' }}
                      onClick={refuseOrder}>
                      🚫 Отказаться от заказа
                    </button>
                  )}
                  {order.status === 'in_progress' && (
                    <div style={{ padding: '8px 12px', background: 'rgba(59,130,246,0.08)', borderRadius: 8, fontSize: 12 }}>
                      <div style={{ color: '#93c5fd', fontWeight: 600, marginBottom: 6 }}>Статус работы:</div>
                      {['waiting', 'accepted_from_buyer', 'sent_to_buyer', 'in_work'].map(st => (
                        <button key={st} style={{ ...S.btn(myExec?.work_status === st ? 'rgba(59,130,246,0.4)' : 'rgba(255,255,255,0.04)'), display: 'block', width: '100%', marginBottom: 5, fontSize: 12 }}
                          onClick={async () => {
                            await api.put(`/orders/custom/${orderId}/work-status`, { work_status: st }).catch(() => {});
                            await load(true);
                          }}>
                          {st === 'waiting' && '⏳ Жду'}
                          {st === 'accepted_from_buyer' && '📥 Принял от заказчика'}
                          {st === 'sent_to_buyer' && '📤 Отдал заказчику'}
                          {st === 'in_work' && '🔨 Выполняю'}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* ЖАЛОБА (для всех) */}
              {order.status !== 'cancelled' && order.status !== 'completed' && (
                <button style={{ ...S.btn('rgba(239,68,68,0.15)'), color: '#fca5a5', padding: '10px' }}
                  onClick={() => setShowComplaint(true)}>
                  ⚠️ Жалоба
                </button>
              )}

              {/* Назад */}
              <button style={{ ...S.btn('rgba(255,255,255,0.04)'), padding: '10px' }}
                onClick={() => navigate(-1)}>
                ← Назад
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Модалы ─────────────────────────────────────────────────────── */}
      {showInfo && <OrderInfoModal order={order} onClose={() => setShowInfo(false)} />}
      {showComplaint && <ComplaintModal orderId={orderId} onClose={() => setShowComplaint(false)} />}

      {/* Модал добавления исполнителя */}
      {showAddExecutor && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
          onClick={e => e.target === e.currentTarget && setShowAddExecutor(false)}>
          <div style={{ background: '#0d1420', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 16, maxWidth: 480, width: '100%', padding: 24, position: 'relative', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}>
            <button onClick={() => setShowAddExecutor(false)}
              style={{ position: 'absolute', top: 12, right: 12, ...S.btn('rgba(220,38,38,0.15)'), color: '#f87171', padding: '4px 10px' }}>✕</button>
            <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 16 }}>👷 Добавить исполнителя</h3>
            <input
              style={{ ...S.input, marginBottom: 12 }}
              placeholder="🔍 Поиск по никнейму..."
              value={executorSearch}
              onChange={e => { setExecutorSearch(e.target.value); loadExecutorList(e.target.value); }}
            />
            <div style={{ overflowY: 'auto', flex: 1 }}>
              {loadingExecutors ? (
                <div style={{ color: '#6b7280', textAlign: 'center', padding: 20 }}>⏳ Загрузка...</div>
              ) : executorList.length === 0 ? (
                <div style={{ color: '#6b7280', textAlign: 'center', padding: 20 }}>Исполнители не найдены</div>
              ) : executorList.map(ex => {
                const alreadyAdded = executors.some(e => e.executor_id === ex.id && !e.refused);
                return (
                  <div key={ex.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 8, marginBottom: 6, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {ex.avatar_url
                        ? <img src={ex.avatar_url} alt="" style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }} />
                        : <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(74,122,181,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#93c5fd', fontSize: 14, fontWeight: 700 }}>{ex.username?.[0]?.toUpperCase()}</div>
                      }
                      <div>
                        <div style={{ color: '#fff', fontWeight: 600, fontSize: 13 }}>{ex.username}</div>
                        <div style={{ color: '#6b7280', fontSize: 11 }}>#{ex.id} · исполнитель</div>
                      </div>
                    </div>
                    {alreadyAdded
                      ? <span style={{ color: '#22c55e', fontSize: 12 }}>✓ Уже в заказе</span>
                      : <button style={{ ...S.btn('rgba(34,197,94,0.2)'), color: '#22c55e', padding: '5px 12px', fontSize: 12 }}
                          onClick={() => addExecutor(ex.id)}>Добавить</button>
                    }
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}