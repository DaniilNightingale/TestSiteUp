import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

/* ─── Переменные стиля ────────────────────────────────── */
const card = {
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.07)',
  borderRadius: 14, padding: '20px',
};

/* ─── Большая кнопка ─────────────────────────────────── */
function BigBtn({ to, icon, label, color = '#1a3a6b', sub }) {
  const [hov, setHov] = useState(false);
  return (
    <Link to={to} style={{ textDecoration: 'none' }}>
      <div
        onMouseEnter={() => setHov(true)}
        onMouseLeave={() => setHov(false)}
        style={{
          background: hov ? `linear-gradient(135deg,${color}ee,#0d1b2a)` : `linear-gradient(135deg,${color}99,#080c14)`,
          border: hov ? '1px solid rgba(74,122,181,0.7)' : '1px solid rgba(74,122,181,0.2)',
          borderRadius: 16, padding: '28px 24px', cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 16, minHeight: 96,
          transform: hov ? 'translateY(-3px)' : 'none',
          transition: 'all 0.2s ease', boxShadow: hov ? '0 8px 32px rgba(26,58,107,0.4)' : 'none',
        }}>
        <span style={{ fontSize: 38 }}>{icon}</span>
        <div>
          <div style={{ color: '#fff', fontSize: 16, fontWeight: 700 }}>{label}</div>
          {sub && <div style={{ color: '#9ca3af', fontSize: 12, marginTop: 3 }}>{sub}</div>}
        </div>
      </div>
    </Link>
  );
}

/* ─── Статистика Администратора ──────────────────────── */
function AdminStats({ stats }) {
  const S = [
    { icon: '📦', label: 'Товаров на сайте', val: stats.total_products ?? 0,
      sub: `+${stats.new_products_hour ?? 0}/час · +${stats.new_products_today ?? 0}/день · +${stats.new_products_week ?? 0}/нед · +${stats.new_products_month ?? 0}/мес` },
    { icon: '🛒', label: 'Всего заказов', val: stats.total_orders ?? 0,
      sub: `+${stats.new_orders_hour ?? 0}/час · +${stats.new_orders_today ?? 0}/день · +${stats.new_orders_week ?? 0}/нед · +${stats.new_orders_month ?? 0}/мес` },
    { icon: '👥', label: 'Пользователей', val: stats.total_users ?? 0, sub: '' },
    { icon: '💬', label: 'Новых сообщений', val: stats.unread_messages ?? 0, sub: '' },
    { icon: '📋', label: 'Запросов ожидает', val: stats.pending_requests ?? 0, sub: 'заявки на замеры, модели, регистрацию' },
    { icon: '📏', label: 'Замеров ожидает', val: stats.pending_measurements ?? 0, sub: '' },
  ];
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: 14, marginTop: 24 }}>
      {S.map(c => (
        <div key={c.label} style={{ ...card, position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: 12, right: 14, fontSize: 28, opacity: 0.08 }}>{c.icon}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ fontSize: 18 }}>{c.icon}</span>
            <span style={{ color: '#9ca3af', fontSize: 12 }}>{c.label}</span>
          </div>
          <div style={{ color: '#fff', fontSize: 34, fontWeight: 800, lineHeight: 1 }}>{c.val}</div>
          {c.sub && <div style={{ color: '#4a7ab5', fontSize: 11, marginTop: 7, lineHeight: 1.5 }}>{c.sub}</div>}
        </div>
      ))}
    </div>
  );
}

/* ─── Кнопка ВКонтакте ───────────────────────────────── */
function VkBtn() {
  return (
    <div style={{ marginTop: 28 }}>
      <a href="https://vk.com" target="_blank" rel="noopener noreferrer"
        style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '11px 20px',
          background: 'rgba(0,119,255,0.12)', border: '1px solid rgba(0,119,255,0.3)',
          borderRadius: 10, color: '#60a5fa', textDecoration: 'none', fontSize: 14, fontWeight: 500 }}>
        💬 Свяжитесь с нами (ВКонтакте)
      </a>
    </div>
  );
}

/* ─── Главный компонент ──────────────────────────────── */
export default function MenuPage() {
  const { user } = useAuth();
  const role = user?.role || 'buyer';
  const [stats, setStats] = useState(null);

  useEffect(() => {
    if (role === 'admin') {
      api.get('/admin/stats').then(r => setStats(r.data)).catch(() => {});
    }
  }, [role]);

  /* Заголовок */
  const roleLabel = { admin: 'Панель администратора', buyer: 'Личный кабинет покупателя', executor: 'Панель исполнителя', dealer: 'Панель диллера' };

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ color: '#fff', fontSize: 24, fontWeight: 700, margin: 0 }}>
          Добро пожаловать, {user?.username} 👋
        </h1>
        <p style={{ color: '#6b7280', marginTop: 5, fontSize: 14 }}>{roleLabel[role]}</p>
      </div>

      {/* ── ADMIN ── */}
      {role === 'admin' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 8 }}>
            <BigBtn to="/catalog"  icon="📦" label="Каталог услуг"              color="#1a3a6b" sub="Все товары и услуги платформы" />
            <BigBtn to="/prices"   icon="💰" label="Управление ценами / Акции"  color="#0d2444" sub="Коэффициенты, акции, реквизиты" />
          </div>
          {stats ? <AdminStats stats={stats} /> : (
            <div style={{ color: '#6b7280', fontSize: 14, marginTop: 20 }}>Загрузка статистики...</div>
          )}
        </>
      )}

      {/* ── BUYER ── */}
      {role === 'buyer' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <BigBtn to="/catalog"    icon="🏪" label="Каталог услуг"           color="#1a3a6b" sub="Готовые изделия и услуги" />
            <BigBtn to="/executors"  icon="👷" label="Заказ исполнителей"      color="#0d2444" sub="Индивидуальный заказ" />
          </div>
          <VkBtn />
        </>
      )}

      {/* ── EXECUTOR ── */}
      {role === 'executor' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <BigBtn to="/catalog"          icon="🏪" label="Каталог услуг"              color="#1a3a6b" sub="Все товары и услуги" />
            <BigBtn to="/executor/services" icon="⚙️" label="Управление товарами и услугами" color="#0d2444" sub="Мои услуги, редактирование" />
          </div>
          <VkBtn />
        </>
      )}

      {/* ── DEALER ── */}
      {role === 'dealer' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <BigBtn to="/catalog"          icon="🏪" label="Каталог товаров"       color="#1a3a6b" sub="Выбрать товары на реализацию" />
            <BigBtn to="/dealer/inventory" icon="📦" label="Редактировать свои товары" color="#0d2444" sub="Наличие, цены продажи" />
          </div>
          <VkBtn />
        </>
      )}
    </div>
  );
}
