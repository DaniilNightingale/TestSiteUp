import React from 'react';

export const S = {
  page: { color: '#e5e7eb' },
  title: { color: '#fff', fontSize: 22, fontWeight: 700, marginBottom: 20 },
  card: { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 12 },
  input: { background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', padding: '8px 12px', fontSize: 14, outline: 'none', width: '100%', boxSizing: 'border-box' },
  select: { background: '#0d1420', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', padding: '8px 12px', fontSize: 14, outline: 'none' },
  btn: (color = '#1a3a6b') => ({
    background: color, border: 'none', borderRadius: 7, color: '#fff', padding: '8px 16px',
    cursor: 'pointer', fontSize: 13, fontWeight: 500, transition: 'opacity 0.15s',
    whiteSpace: 'nowrap'
  }),
  label: { color: '#9ca3af', fontSize: 12, marginBottom: 6, display: 'block', fontWeight: 500 },
};

export function StatusBadge({ status }) {
  const map = {
    pending: { label: 'Ожидает', color: '#f59e0b' },
    accepted: { label: 'Принято', color: '#22c55e' },
    completed: { label: 'Исполнено', color: '#4a7ab5' },
    rejected: { label: 'Отклонено', color: '#ef4444' },
    pending_payment: { label: 'Ждёт оплаты', color: '#f59e0b' },
    paid: { label: 'Оплачен', color: '#22c55e' },
    in_progress: { label: 'В работе', color: '#4a7ab5' },
    received: { label: 'Получен', color: '#a855f7' },
    cancelled: { label: 'Отменён', color: '#ef4444' },
    discussion: { label: 'Обсуждение', color: '#f59e0b' },
    open: { label: 'Открыт', color: '#22c55e' },
    dealer_pending: { label: 'Запрос диллера', color: '#a855f7' },
    active: { label: 'Активен', color: '#22c55e' },
  };
  const s = map[status] || { label: status, color: '#6b7280' };
  return (
    <span style={{ background: s.color + '22', color: s.color, padding: '3px 9px', borderRadius: 20, fontSize: 12, fontWeight: 500 }}>
      {s.label}
    </span>
  );
}

export function PageTitle({ children, actions }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
      <h2 style={S.title}>{children}</h2>
      {actions && <div style={{ display: 'flex', gap: 10 }}>{actions}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, width = 500 }) {
  if (!open) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: '#0d1420', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 16, width: '100%', maxWidth: width, maxHeight: '90vh', overflow: 'auto' }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid rgba(255,255,255,0.07)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ color: '#fff', margin: 0, fontSize: 16, fontWeight: 600 }}>{title}</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#6b7280', fontSize: 20, cursor: 'pointer' }}>×</button>
        </div>
        <div style={{ padding: 24 }}>{children}</div>
      </div>
    </div>
  );
}

export function FormField({ label, children }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <label style={S.label}>{label}</label>
      {children}
    </div>
  );
}

export function EmptyState({ icon = '📭', text = 'Ничего не найдено' }) {
  return (
    <div style={{ textAlign: 'center', padding: '48px 24px', color: '#6b7280' }}>
      <div style={{ fontSize: 48, marginBottom: 12 }}>{icon}</div>
      <div style={{ fontSize: 15 }}>{text}</div>
    </div>
  );
}
