import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { io as socketIo } from 'socket.io-client';

const S = {
  page:  { background: '#080d14', minHeight: '100vh', padding: '24px 20px', fontFamily: "'Segoe UI', sans-serif", color: '#e5e7eb' },
  title: { color: '#fff', fontSize: 22, fontWeight: 700, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 },
  wrap:  { background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, overflow: 'hidden', display: 'flex', height: 620 },
  btn:   (c) => ({ padding: '6px 14px', background: c || 'rgba(26,58,107,0.6)', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 7, color: '#fff', fontSize: 12, cursor: 'pointer', fontWeight: 500 }),
  input: { width: '100%', padding: '8px 12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' },
};

/* ── Получить имя чата: ID + никнейм собеседника ─────────────────────── */
function getChatDisplayName(chat, currentUserId) {
  if (chat.type === 'order_room' || chat.is_order_room || chat.type === 'order') {
    return `📦 Заказ #${chat.custom_order_id || chat.order_id || chat.id}`;
  }
  if (chat.type === 'broadcast' || chat.id === 'broadcast') return '📢 Рассылки';
  if (chat.id === 'admin') return '🦅 Администратор';
  // Прямой чат — показываем ID + никнейм собеседника
  const other = (chat.participants || []).find(p => p.id !== currentUserId);
  if (other) return `#${other.id} · ${other.username}`;
  if (chat.title) return chat.title;
  return `Чат #${chat.id}`;
}

/* ── Получить онлайн-статус собеседника ─────────────────────────────── */
function getPartnerOnline(chat, currentUserId, onlineSet) {
  const other = (chat.participants || []).find(p => p.id !== currentUserId);
  if (!other) return false;
  return onlineSet.has(other.id);
}

/* ── Modal рассылки ─────────────────────────────────────────────────── */
function BroadcastModal({ onClose, onSend }) {
  const [target, setTarget] = useState('all');
  const [text, setText] = useState('');
  const TARGETS = [
    { value: 'all', label: '📢 Всем' },
    { value: 'buyer', label: '🛒 Покупателям' },
    { value: 'executor', label: '🔧 Исполнителям' },
    { value: 'dealer', label: '🏪 Диллерам' },
  ];
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 16, maxWidth: 480, width: '100%', padding: 28, position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, ...S.btn('rgba(220,38,38,0.2)'), color: '#f87171' }}>✕</button>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 20 }}>📢 Групповая рассылка</h3>
        <div style={{ display: 'grid', gap: 14 }}>
          <div>
            <label style={{ color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block' }}>Получатели</label>
            <select style={{ ...S.input, background: '#0d1420' }} value={target} onChange={e => setTarget(e.target.value)}>
              {TARGETS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label style={{ color: '#9ca3af', fontSize: 12, marginBottom: 5, display: 'block' }}>Сообщение *</label>
            <textarea style={{ ...S.input, height: 110, resize: 'vertical' }} placeholder="Текст рассылки..." value={text} onChange={e => setText(e.target.value)} />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <button style={S.btn('rgba(34,197,94,0.2)')} onClick={() => text.trim() && onSend(target, text)}>📤 Отправить</button>
          <button style={S.btn('rgba(255,255,255,0.05)')} onClick={onClose}>Отмена</button>
        </div>
      </div>
    </div>
  );
}

/* ── Modal присоединиться к чату ─────────────────────────────────────── */
function JoinChatModal({ onClose, onJoin }) {
  const [chatId, setChatId] = useState('');
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 16, maxWidth: 360, width: '100%', padding: 28, position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, ...S.btn('rgba(220,38,38,0.2)'), color: '#f87171' }}>✕</button>
        <h3 style={{ color: '#fff', marginTop: 0, marginBottom: 16 }}>🔗 Присоединиться к чату</h3>
        <input style={S.input} placeholder="Введите ID чата..." value={chatId} onChange={e => setChatId(e.target.value)} />
        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          <button style={S.btn()} onClick={() => chatId && onJoin(chatId)}>✅ Показать</button>
          <button style={S.btn('rgba(255,255,255,0.05)')} onClick={onClose}>Отмена</button>
        </div>
      </div>
    </div>
  );
}

/* ── Элемент чата в списке ───────────────────────────────────────────── */
function ChatItem({ chat, selected, onSelect, onHide, onPin, currentUserId, onlineSet }) {
  const [hov, setHov] = useState(false);
  const [menu, setMenu] = useState(false);
  const isSystem = chat.id === 'admin' || chat.id === 'broadcast';
  const displayName = getChatDisplayName(chat, currentUserId);
  const isOnline = !isSystem && getPartnerOnline(chat, currentUserId, onlineSet);
  const other = (chat.participants || []).find(p => p.id !== currentUserId);

  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => { setHov(false); setMenu(false); }}
      style={{
        padding: '11px 13px', cursor: 'pointer', display: 'flex', gap: 10, alignItems: 'center',
        background: selected ? 'rgba(26,58,107,0.5)' : hov ? 'rgba(255,255,255,0.03)' : 'transparent',
        borderLeft: selected ? '3px solid #4a7ab5' : '3px solid transparent',
        position: 'relative', transition: 'background 0.15s',
      }}>
      <div onClick={() => onSelect(chat)} style={{ display: 'flex', gap: 10, alignItems: 'center', flex: 1, minWidth: 0 }}>
        {/* Аватар */}
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#1a3a6b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, border: '1px solid rgba(255,255,255,0.08)', overflow: 'hidden' }}>
            {other?.avatar_url
              ? <img src={other.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : chat.id === 'admin' ? '🦅'
              : chat.id === 'broadcast' ? '📢'
              : chat.type === 'order_room' || chat.is_order_room ? '📦'
              : (other?.username?.[0]?.toUpperCase() || '👤')}
          </div>
          {/* Индикатор онлайн */}
          {isOnline && (
            <div style={{ position: 'absolute', bottom: 1, right: 1, width: 10, height: 10, borderRadius: '50%', background: '#22c55e', border: '2px solid #080d14' }} />
          )}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 2 }}>
            <span style={{ color: '#fff', fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
              {displayName}
              {chat.is_pinned ? ' 📌' : ''}
            </span>
            {(chat.unread > 0 || chat.unread_count > 0) && (
              <span style={{ background: '#ef4444', borderRadius: 10, padding: '1px 7px', fontSize: 11, color: '#fff', fontWeight: 700, flexShrink: 0 }}>
                {chat.unread || chat.unread_count}
              </span>
            )}
          </div>
          <div style={{ color: '#6b7280', fontSize: 11, display: 'flex', gap: 5, alignItems: 'center' }}>
            {isOnline
              ? <span style={{ color: '#22c55e', fontWeight: 600 }}>● в сети</span>
              : !isSystem && <span>● оффлайн</span>
            }
            {chat.last_message && (
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 110 }}>
                {typeof chat.last_message === 'string' ? chat.last_message : chat.last_message?.content || ''}
              </span>
            )}
          </div>
        </div>
      </div>
      {/* Меню действий */}
      {hov && !isSystem && (
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <button onClick={e => { e.stopPropagation(); setMenu(m => !m); }}
            style={{ background: 'none', border: 'none', color: '#6b7280', cursor: 'pointer', padding: '2px 6px', fontSize: 18 }}>⋯</button>
          {menu && (
            <div style={{ position: 'absolute', right: 0, top: 26, background: '#0d1420', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, zIndex: 50, minWidth: 140, boxShadow: '0 4px 16px rgba(0,0,0,0.5)' }}>
              <button onClick={() => { onPin(chat); setMenu(false); }} style={{ display: 'block', width: '100%', padding: '9px 14px', background: 'none', border: 'none', color: '#e5e7eb', fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>📌 Закрепить</button>
              <button onClick={() => { onHide(chat); setMenu(false); }} style={{ display: 'block', width: '100%', padding: '9px 14px', background: 'none', border: 'none', color: '#f87171', fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>🙈 Скрыть</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Список чатов ───────────────────────────────────────────────────── */
function ChatList({ chats, selected, onSelect, role, onNewChat, onJoinChat, onHide, onPin, currentUserId, onlineSet }) {
  const [filter, setFilter] = useState('');
  const isAdmin = role === 'admin';

  const isDealer = role === 'dealer';
  const pinned = isAdmin
    ? [{ id: 'broadcast', title: '📢 Рассылки', is_pinned: true }]
    : isDealer
    ? [
        { id: 'admin', title: '🦅 Администратор', is_pinned: true },
        { id: 'broadcast', title: '📢 Рассылки', is_pinned: true },
      ]
    : [
        { id: 'admin', title: '🦅 Администратор', is_pinned: true },
        { id: 'broadcast', title: '📢 Рассылки', is_pinned: true },
      ];

  const filtered = chats.filter(c =>
    !filter || getChatDisplayName(c, currentUserId).toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div style={{ width: 285, borderRight: '1px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ padding: '11px 12px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <input style={S.input} placeholder="🔍 Поиск чатов..." value={filter} onChange={e => setFilter(e.target.value)} />
      </div>
      <div style={{ padding: '8px 10px', display: 'flex', gap: 6, borderBottom: '1px solid rgba(255,255,255,0.07)', flexWrap: 'wrap' }}>
        {role !== 'buyer' && (
          <button style={{ ...S.btn(), fontSize: 11 }} onClick={onNewChat}>✍️ Написать</button>
        )}
        {isAdmin && <button style={{ ...S.btn('rgba(168,85,247,0.2)'), fontSize: 11 }} onClick={onJoinChat}>🔗 Присоединиться</button>}
      </div>
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {pinned.map(c => (
          <ChatItem key={c.id} chat={c} selected={selected?.id === c.id}
            onSelect={onSelect} onHide={onHide} onPin={onPin}
            currentUserId={currentUserId} onlineSet={onlineSet} />
        ))}
        {filtered.length === 0
          ? <div style={{ color: '#6b7280', textAlign: 'center', padding: '30px 10px', fontSize: 13 }}>Нет чатов</div>
          : filtered.map(c => (
              <ChatItem key={c.id} chat={c} selected={selected?.id === c.id}
                onSelect={onSelect} onHide={onHide} onPin={onPin}
                currentUserId={currentUserId} onlineSet={onlineSet} />
            ))
        }
      </div>
    </div>
  );
}

/* ── Диалог ─────────────────────────────────────────────────────────── */
function ChatDialog({ chat, currentUser, onlineSet }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [showBroadcast, setShowBroadcast] = useState(false);
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
  const navigate = useNavigate();
  const socketRef = useRef(null);

  const displayName = chat ? getChatDisplayName(chat, currentUser?.id) : '';
  const other = chat ? (chat.participants || []).find(p => p.id !== currentUser?.id) : null;
  const partnerOnline = other ? onlineSet.has(other.id) : false;

  useEffect(() => {
    if (!chat) return;
    setMessages([]);
    setText('');

    if (chat.id === 'broadcast') {
      setMessages([{ id: 1, is_system: true, content: '📢 Чат рассылок. Только администратор может отправлять сообщения.' }]);
      return;
    }
    if (chat.id === 'admin') {
      setMessages([{ id: 1, is_system: true, content: '🦅 Это системный чат с администратором.' }]);
      return;
    }
    if (chat.type === 'order_room' || chat.is_order_room) {
      const ordId = chat.custom_order_id || chat.order_id;
      setMessages([
        { id: 1, is_system: true, content: `💬 Чат комнаты заказа #${ordId || chat.id}` },
        { id: 2, is_system: true, content: 'Нажмите кнопку выше для перехода в комнату заказа.' },
      ]);
      return;
    }

    setLoading(true);
    api.get(`/chats/${chat.id}/messages`)
      .then(r => setMessages(r.data?.messages || []))
      .catch(() => setMessages([{ id: 0, is_system: true, content: '⚠️ Не удалось загрузить сообщения.' }]))
      .finally(() => setLoading(false));
  }, [chat?.id]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const send = async () => {
    if (!text.trim() || !chat?.id || chat.id === 'admin' || chat.id === 'broadcast') return;
    const content = text;
    setText('');
    try {
      await api.post(`/chats/${chat.id}/messages`, { content });
      setMessages(m => [...m, {
        id: Date.now(), sender_id: currentUser?.id, sender_name: currentUser?.username,
        content, created_at: new Date().toISOString(),
      }]);
    } catch (e) {
      setText(content);
      alert(e.response?.data?.error || 'Ошибка отправки');
    }
  };

  const handleBroadcast = async (target, message) => {
    try {
      await api.post('/chats/broadcast', { target, content: message });
      setShowBroadcast(false);
      setMessages(m => [...m, { id: Date.now(), is_system: true, content: `✅ Рассылка отправлена: "${message}" → ${target}` }]);
    } catch (e) { alert(e.response?.data?.error || 'Ошибка рассылки'); }
  };

  if (!chat) return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6b7280' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 12 }}>💬</div>
        <div style={{ fontSize: 14 }}>Выберите чат для начала диалога</div>
      </div>
    </div>
  );

  const isOrderRoom = chat.type === 'order_room' || chat.is_order_room;
  const orderId = chat.custom_order_id || chat.order_id;
  const canInput = chat.id !== 'broadcast' && chat.id !== 'admin' && !isOrderRoom;

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Заголовок */}
      <div style={{ padding: '13px 18px', borderBottom: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', gap: 12, background: 'rgba(0,0,0,0.2)' }}>
        <div style={{ position: 'relative' }}>
          <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#1a3a6b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)' }}>
            {other?.avatar_url
              ? <img src={other.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : chat.id === 'admin' ? '🦅' : chat.id === 'broadcast' ? '📢' : isOrderRoom ? '📦' : (other?.username?.[0]?.toUpperCase() || '👤')}
          </div>
          {partnerOnline && (
            <div style={{ position: 'absolute', bottom: 1, right: 1, width: 10, height: 10, borderRadius: '50%', background: '#22c55e', border: '2px solid #080d14' }} />
          )}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ color: '#fff', fontWeight: 600, fontSize: 14 }}>{displayName}</div>
          {!['admin', 'broadcast'].includes(String(chat.id)) && (
            <div style={{ color: partnerOnline ? '#22c55e' : '#6b7280', fontSize: 11, fontWeight: partnerOnline ? 600 : 400 }}>
              {partnerOnline ? '● в сети' : '● не в сети'}
              {other && <span style={{ color: '#4b5563', marginLeft: 8 }}>ID: #{other.id}</span>}
            </div>
          )}
        </div>
        {chat.id === 'broadcast' && currentUser?.role === 'admin' && (
          <button onClick={() => setShowBroadcast(true)} style={S.btn('rgba(168,85,247,0.2)')}>📢 Рассылка</button>
        )}
        {isOrderRoom && orderId && (
          <button onClick={() => navigate(`/order-room/${orderId}`)} style={S.btn('#1a3a6b')}>🏠 Комната заказа</button>
        )}
      </div>

      {/* Сообщения */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {loading && <div style={{ color: '#6b7280', textAlign: 'center', padding: 20 }}>⏳ Загрузка...</div>}
        {messages.map((m, i) => {
          const isOwn = m.sender_id === currentUser?.id;
          if (m.is_system) return (
            <div key={m.id || i} style={{ display: 'flex', justifyContent: 'center' }}>
              <div style={{ background: 'rgba(74,122,181,0.1)', border: '1px solid rgba(74,122,181,0.2)', borderRadius: 10, padding: '5px 14px', color: '#93c5fd', fontSize: 12, fontStyle: 'italic', maxWidth: '80%', textAlign: 'center' }}>
                {m.content || m.text}
              </div>
            </div>
          );
          return (
            <div key={m.id || i} style={{ display: 'flex', justifyContent: isOwn ? 'flex-end' : 'flex-start' }}>
              <div style={{ maxWidth: '70%' }}>
                {!isOwn && <div style={{ color: '#4a7ab5', fontSize: 11, marginBottom: 3, fontWeight: 600 }}>{m.sender_name || m.username}</div>}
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
      {canInput && (
        <div style={{ padding: '11px 18px', borderTop: '1px solid rgba(255,255,255,0.07)', display: 'flex', gap: 10 }}>
          <input
            value={text} onChange={e => setText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), send())}
            placeholder="Написать сообщение..."
            style={{ flex: 1, padding: '9px 13px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', fontSize: 14, outline: 'none' }}
          />
          <button onClick={send} disabled={!text.trim()} style={{ padding: '9px 18px', background: 'linear-gradient(135deg,#1a3a6b,#0d2444)', border: '1px solid rgba(74,122,181,0.3)', borderRadius: 8, color: '#fff', cursor: 'pointer', fontSize: 16, opacity: text.trim() ? 1 : 0.4 }}>➤</button>
        </div>
      )}

      {showBroadcast && <BroadcastModal onClose={() => setShowBroadcast(false)} onSend={handleBroadcast} />}
    </div>
  );
}

/* ── Модал выбора комнаты заказа ─────────────────────────────────────── */
function OrderRoomModal({ onClose }) {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get('/orders/custom/list')
      .then(r => setOrders(r.data?.orders || []))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  const STATUS_LABEL = {
    discussion:   { label: 'В обсуждении', color: '#f59e0b' },
    paid:         { label: 'Оплачен',      color: '#22c55e' },
    in_progress:  { label: 'В работе',     color: '#3b82f6' },
    waiting_send: { label: 'Ожидает отправки', color: '#8b5cf6' },
    completed:    { label: 'Завершён',     color: '#10b981' },
    cancelled:    { label: 'Отменён',      color: '#ef4444' },
  };

  const filtered = orders.filter(o =>
    !search || (o.title || '').toLowerCase().includes(search.toLowerCase()) || String(o.id).includes(search)
  );

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.88)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(74,122,181,0.35)', borderRadius: 18, maxWidth: 560, width: '100%', padding: 28, position: 'relative', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <h3 style={{ color: '#fff', margin: 0, fontSize: 17, fontWeight: 700 }}>📦 Индивидуальные заказы</h3>
          <button onClick={onClose} style={{ background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, color: '#f87171', padding: '4px 10px', cursor: 'pointer', fontSize: 14 }}>✕</button>
        </div>
        <input style={{ ...S.input, marginBottom: 14 }} placeholder="Поиск по названию или ID..." value={search} onChange={e => setSearch(e.target.value)} />
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {loading && <div style={{ color: '#6b7280', textAlign: 'center', padding: '30px 0' }}>⏳ Загрузка...</div>}
          {!loading && filtered.length === 0 && <div style={{ color: '#6b7280', textAlign: 'center', padding: '30px 0', fontSize: 14 }}>Нет индивидуальных заказов</div>}
          {filtered.map(o => {
            const st = STATUS_LABEL[o.status] || { label: o.status || '—', color: '#9ca3af' };
            return (
              <div key={o.id} onClick={() => { navigate(`/order-room/${o.id}`); onClose(); }}
                style={{ padding: '13px 16px', borderRadius: 10, marginBottom: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', cursor: 'pointer' }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(74,122,181,0.12)'}
                onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                  <span style={{ color: '#fff', fontWeight: 600, fontSize: 14 }}>{o.title || `Заказ #${o.id}`}</span>
                  <span style={{ padding: '2px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: `${st.color}22`, color: st.color, border: `1px solid ${st.color}44` }}>{st.label}</span>
                </div>
                <div style={{ color: '#6b7280', fontSize: 12, display: 'flex', gap: 14 }}>
                  <span>ID: #{o.id}</span>
                  <span>📅 {o.created_at?.slice(0, 10)}</span>
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
          <button onClick={() => { navigate('/custom-order'); onClose(); }}
            style={{ width: '100%', padding: '11px', background: 'linear-gradient(135deg,rgba(26,58,107,0.8),rgba(13,36,68,0.8))', border: '1px solid rgba(74,122,181,0.4)', borderRadius: 10, color: '#93c5fd', fontSize: 14, cursor: 'pointer', fontWeight: 600 }}>
            + Создать новый индивидуальный заказ
          </button>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════
   Основная страница ChatsPage
══════════════════════════════════════════════════════════════════════ */
export default function ChatsPage() {
  const { user } = useAuth();
  const role = user?.role || 'buyer';
  const { chatId: urlChatId } = useParams();
  const [searchParams] = useSearchParams();
  const [chats, setChats] = useState([]);
  const [selected, setSelected] = useState(null);
  const [showJoin, setShowJoin] = useState(false);
  const [showOrderRoom, setShowOrderRoom] = useState(false);
  const [loading, setLoading] = useState(true);
  // Множество онлайн-пользователей (Set of user IDs)
  const [onlineSet, setOnlineSet] = useState(new Set());
  const socketRef = useRef(null);

  /* ── WebSocket для отслеживания онлайн ─────────────────────────── */
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    const socket = socketIo('/', { auth: { token }, transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('user_online', ({ userId }) => {
      setOnlineSet(prev => new Set([...prev, userId]));
    });
    socket.on('user_offline', ({ userId }) => {
      setOnlineSet(prev => { const s = new Set(prev); s.delete(userId); return s; });
    });
    // Запрашиваем текущий список онлайн
    socket.on('online_list', (ids) => {
      setOnlineSet(new Set(ids));
    });
    socket.emit('get_online_list');

    return () => { socket.disconnect(); };
  }, []);

  const loadChats = async () => {
    try {
      const { data } = await api.get('/chats');
      const list = data?.chats || [];
      setChats(list);
      if (urlChatId) {
        const found = list.find(c => String(c.id) === String(urlChatId));
        if (found) setSelected(found);
      }
    } catch { setChats([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadChats(); }, []);

  // Параметр order=X
  useEffect(() => {
    const orderId = searchParams.get('order');
    if (orderId) {
      const orderChat = { id: `order-${orderId}`, type: 'order_room', custom_order_id: parseInt(orderId), participants: [] };
      setChats(prev => prev.find(c => c.id === orderChat.id) ? prev : [orderChat, ...prev]);
      setSelected(orderChat);
    }
  }, [searchParams]);

  const handleHide = (chat) => {
    if (String(chat.id).startsWith('order-')) {
      setChats(cs => cs.filter(c => c.id !== chat.id));
    } else {
      api.delete(`/chats/${chat.id}`).catch(() => {});
      setChats(cs => cs.filter(c => c.id !== chat.id));
    }
    if (selected?.id === chat.id) setSelected(null);
  };

  const handlePin = (chat) => {
    api.put(`/chats/${chat.id}/pin`, { pinned: !chat.is_pinned }).catch(() => {});
    setChats(cs => cs.map(c => c.id === chat.id ? { ...c, is_pinned: !c.is_pinned } : c));
  };

  const handleJoin = async (chatId) => {
    try {
      await api.post('/chats/join', { chat_id: chatId });
      await loadChats();
      setShowJoin(false);
    } catch { alert('Чат не найден или нет доступа'); }
  };

  const handleNewChat = async () => {
    const idStr = prompt('Введите ID пользователя для нового чата:');
    if (!idStr) return;
    const targetId = parseInt(idStr);
    if (isNaN(targetId)) { alert('Некорректный ID'); return; }
    try {
      await api.post('/chats', { target_user_id: targetId, type: 'direct' });
      await loadChats();
    } catch (e) { alert(e.response?.data?.error || 'Ошибка'); }
  };

  return (
    <div style={S.page}>
      <div style={S.title}>
        💬 Чаты
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e' }} />
          <span style={{ color: '#22c55e', fontSize: 12 }}>{onlineSet.size} в сети</span>
          {role !== 'dealer' && (
            <button onClick={() => setShowOrderRoom(true)}
              style={{ ...S.btn('rgba(59,130,246,0.25)'), fontSize: 12, fontWeight: 600, padding: '7px 16px', border: '1px solid rgba(59,130,246,0.4)' }}>
              📦 Окно индивидуального заказа
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div style={{ color: '#6b7280', textAlign: 'center', padding: '80px 0' }}>⏳ Загрузка чатов...</div>
      ) : (
        <div style={S.wrap}>
          <ChatList
            chats={chats} selected={selected} onSelect={setSelected}
            role={role} onNewChat={handleNewChat} onJoinChat={() => setShowJoin(true)}
            onHide={handleHide} onPin={handlePin}
            currentUserId={user?.id} onlineSet={onlineSet}
          />
          <ChatDialog chat={selected} currentUser={user} onlineSet={onlineSet} />
        </div>
      )}

      {showJoin && <JoinChatModal onClose={() => setShowJoin(false)} onJoin={handleJoin} />}
      {showOrderRoom && <OrderRoomModal onClose={() => setShowOrderRoom(false)} />}
    </div>
  );
}