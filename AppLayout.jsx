import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const MENUS = {
  admin: [
    { label: 'Главная',        path: '/',              icon: '🏠' },
    { label: 'Пользователи',   path: '/users',         icon: '👥' },
    { label: 'Заказы',         path: '/orders',        icon: '📦' },
    { label: 'Замеры',         path: '/measurements',  icon: '📏' },
    { label: 'Запросы',        path: '/requests',      icon: '📋' },
    { label: 'Избранное',      path: '/favorites',     icon: '❤️' },
    { label: 'Чаты',           path: '/chats',         icon: '💬' },
    { label: 'База моделей',   path: '/models',        icon: '🗂️' },
    { label: 'Профиль',        path: '/profile',       icon: '👤' },
  ],
  buyer: [
    { label: 'Главная',        path: '/',              icon: '🏠' },
    { label: 'Заказы',         path: '/orders',        icon: '📦' },
    { label: 'Замеры',         path: '/measurements',  icon: '📏' },
    { label: 'Запросы',        path: '/requests',      icon: '📋' },
    { label: 'Мои отзывы',     path: '/reviews',       icon: '⭐' },
    { label: 'Мои модели',     path: '/my-models',     icon: '🗂️' },
    { label: 'Чаты',           path: '/chats',         icon: '💬' },
    { label: 'Избранное',      path: '/favorites',     icon: '❤️' },
    { label: 'Корзина',        path: '/cart',          icon: '🛒' },
    { label: 'Профиль',        path: '/profile',       icon: '👤' },
  ],
  executor: [
    { label: 'Главная',        path: '/',              icon: '🏠' },
    { label: 'Заказы',         path: '/executor/orders',        icon: '📦' },
    { label: 'Замеры',         path: '/executor/measurements',  icon: '📏' },
    { label: 'Мои товары',     path: '/executor/services',      icon: '🛒' },
    { label: 'Портфолио',      path: '/portfolio',              icon: '🎨' },
    { label: 'Запросы диллеров', path: '/executor/dealer-requests', icon: '🏪' },
    { label: 'Корзина',        path: '/cart',          icon: '🛒' },
    { label: 'Чаты',           path: '/chats',         icon: '💬' },
    { label: 'Избранное',      path: '/favorites',     icon: '❤️' },
    { label: 'База моделей',   path: '/models',        icon: '🗂️' },
    { label: 'Профиль',        path: '/profile',       icon: '👤' },
  ],
  dealer: [
    { label: 'Главная',        path: '/',              icon: '🏠' },
    { label: 'Запросы товаров',path: '/dealer/requests',icon: '📋' },
    { label: 'Замеры',         path: '/measurements',  icon: '📏' },
    { label: 'Наличие товара', path: '/dealer/inventory',icon: '📦' },
    { label: 'Корзина',        path: '/dealer/cart',   icon: '🛒' },
    { label: 'Чаты',           path: '/chats',         icon: '💬' },
    { label: 'Избранное',      path: '/favorites',     icon: '❤️' },
    { label: 'Профиль',        path: '/profile',       icon: '👤' },
  ],
};

const ROLE_LABELS = { admin: 'Администратор', buyer: 'Покупатель', executor: 'Исполнитель', dealer: 'Диллер' };
const ROLE_COLORS = { admin: '#4a7ab5', buyer: '#22c55e', executor: '#f59e0b', dealer: '#a855f7' };

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const role = user?.role || 'buyer';
  const menuItems = MENUS[role] || MENUS.buyer;
  const sideW = collapsed ? 60 : 220;

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#0a0a0f', fontFamily: "'Segoe UI', sans-serif", color: '#e5e7eb' }}>

      {/* ── Sidebar ── */}
      <aside style={{
        width: sideW, minWidth: sideW, background: 'rgba(255,255,255,0.02)',
        borderRight: '1px solid rgba(255,255,255,0.06)',
        display: 'flex', flexDirection: 'column',
        position: 'fixed', top: 0, left: 0, bottom: 0, zIndex: 100,
        transition: 'width 0.22s cubic-bezier(.4,0,.2,1)', overflow: 'hidden'
      }}>
        {/* Logo */}
        <div style={{ padding: collapsed ? '14px 10px' : '14px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'space-between', gap: 8 }}>
          {!collapsed && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <div style={{ width: 30, height: 30, borderRadius: 7, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.15)', flexShrink: 0 }}><img src="/logo.jpg" alt="logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>
              <div>
                <div style={{ color: '#fff', fontSize: 11, fontWeight: 700, letterSpacing: 0.5 }}>NIGHTINGALE</div>
                <div style={{ color: '#4a7ab5', fontSize: 8, letterSpacing: 2 }}>EMPIRE · ЦИФРА</div>
              </div>
            </div>
          )}
          {collapsed && <div style={{ width: 30, height: 30, borderRadius: 7, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.15)' }}><img src="/logo.jpg" alt="logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>}
          <button onClick={() => setCollapsed(c => !c)} title={collapsed ? 'Развернуть' : 'Свернуть'}
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 5, color: '#9ca3af', cursor: 'pointer', padding: '3px 6px', fontSize: 11, flexShrink: 0 }}>
            {collapsed ? '▶' : '◀'}
          </button>
        </div>

        {/* User info */}
        <div style={{ padding: collapsed ? '10px 0' : '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'flex-start', gap: 9 }}>
          <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#1a3a6b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, overflow: 'hidden', border: `2px solid ${ROLE_COLORS[role]}44`, flexShrink: 0 }}>
            {user?.avatar_url ? <img src={user.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '👤'}
          </div>
          {!collapsed && (
            <div style={{ minWidth: 0 }}>
              <div style={{ color: '#fff', fontSize: 12, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.username}</div>
              <div style={{ fontSize: 10, color: ROLE_COLORS[role], fontWeight: 600, letterSpacing: 0.5 }}>{ROLE_LABELS[role]}</div>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: collapsed ? '8px 4px' : '8px 6px', overflowY: 'auto', overflowX: 'hidden' }}>
          {menuItems.map(item => (
            <NavLink key={item.path + item.label} to={item.path} end={item.path === '/'}
              title={collapsed ? item.label : undefined}
              style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: collapsed ? 0 : 8,
                padding: collapsed ? '9px 0' : '7px 10px',
                justifyContent: collapsed ? 'center' : 'flex-start',
                borderRadius: 7, marginBottom: 2, textDecoration: 'none',
                color: isActive ? '#fff' : '#9ca3af',
                fontWeight: isActive ? 600 : 400, fontSize: 12.5,
                background: isActive ? 'rgba(26,58,107,0.6)' : 'transparent',
                borderLeft: collapsed ? 'none' : (isActive ? '2px solid #4a7ab5' : '2px solid transparent'),
                transition: 'all 0.14s',
              })}>
              <span style={{ fontSize: 15, flexShrink: 0 }}>{item.icon}</span>
              {!collapsed && item.label}
            </NavLink>
          ))}
        </nav>

        {/* Logout */}
        <div style={{ padding: collapsed ? '8px 4px' : '8px 6px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <button onClick={handleLogout} title="Выйти" style={{
            width: '100%', padding: collapsed ? '8px 0' : '7px', background: 'rgba(220,38,38,0.1)',
            border: '1px solid rgba(220,38,38,0.2)', borderRadius: 7, color: '#f87171',
            cursor: 'pointer', fontSize: collapsed ? 15 : 12.5, fontWeight: 500,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5
          }}>
            {collapsed ? '🚪' : '🚪 Выйти'}
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <main style={{ marginLeft: sideW, flex: 1, minHeight: '100vh', padding: '24px', overflowX: 'hidden', transition: 'margin-left 0.22s cubic-bezier(.4,0,.2,1)' }}>
        <Outlet />
      </main>
    </div>
  );
}