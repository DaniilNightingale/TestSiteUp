import React, { useEffect, useState } from 'react'
import { Row, Col, Card, Statistic, Table, Tag, Button, Typography, Space, Badge } from 'antd'
import { TeamOutlined, ShoppingCartOutlined, AppstoreOutlined, BarChartOutlined, CheckCircleOutlined, ClockCircleOutlined } from '@ant-design/icons'
import api from '../../utils/api'

const { Title, Text } = Typography

export default function AdminDashboard() {
  const [stats, setStats] = useState({ users: 0, orders: 0, products: 0 })
  const [recentOrders, setRecentOrders] = useState([])
  const [recentUsers, setRecentUsers] = useState([])

  useEffect(() => {
    api.get('/users?limit=5').then(r => {
      setRecentUsers(r.data.users || [])
      setStats(s => ({ ...s, users: r.data.total || 0 }))
    }).catch(() => {})
    api.get('/orders?limit=5').then(r => {
      setRecentOrders(r.data.orders || [])
      setStats(s => ({ ...s, orders: r.data.orders?.length || 0 }))
    }).catch(() => {})
    api.get('/products?limit=1').then(r => {
      setStats(s => ({ ...s, products: r.data.total || 0 }))
    }).catch(() => {})
  }, [])

  const statusTag = (s) => {
    const map = { new: ['Новый','blue'], confirmed: ['Подтверждён','cyan'], in_progress: ['В работе','orange'],
      completed: ['Завершён','green'], cancelled: ['Отменён','red'] }
    const [label, color] = map[s] || [s, 'default']
    return <Tag color={color}>{label}</Tag>
  }

  const roleTag = (r) => {
    const map = { admin: ['Адм','volcano'], buyer: ['Покуп','blue'], executor: ['Исп','green'], dealer: ['Дил','orange'] }
    const [l, c] = map[r] || [r, 'default']
    return <Tag color={c}>{l}</Tag>
  }

  return (
    <div>
      <Title level={2} style={{ fontFamily: 'Bebas Neue', color: '#fff', letterSpacing: 3, marginBottom: 24 }}>
        ПАНЕЛЬ УПРАВЛЕНИЯ
      </Title>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {[
          { title: 'Пользователи', value: stats.users, icon: <TeamOutlined />, color: '#1a3a5c' },
          { title: 'Заказы', value: stats.orders, icon: <ShoppingCartOutlined />, color: '#0d2d4a' },
          { title: 'Товары', value: stats.products, icon: <AppstoreOutlined />, color: '#162a3e' },
          { title: 'Выручка', value: '—', icon: <BarChartOutlined />, color: '#0a2035', suffix: '₽' },
        ].map((item, i) => (
          <Col xs={24} sm={12} lg={6} key={i}>
            <Card style={{ background: '#0c1320', border: '1px solid #1a2535', borderRadius: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Statistic
                  title={<Text style={{ color: '#6b8aaa', fontSize: 12 }}>{item.title}</Text>}
                  value={item.value}
                  suffix={item.suffix}
                  valueStyle={{ color: '#e0eaf4', fontFamily: 'Bebas Neue', fontSize: 32, letterSpacing: 2 }}
                />
                <div style={{ width: 48, height: 48, background: item.color, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, color: '#4a9fd4' }}>
                  {item.icon}
                </div>
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card
            title={<Text style={{ color: '#cdd6e0', fontFamily: 'Bebas Neue', letterSpacing: 2, fontSize: 16 }}>ПОСЛЕДНИЕ ЗАКАЗЫ</Text>}
            style={{ background: '#0c1320', border: '1px solid #1a2535', borderRadius: 10 }}
          >
            <Table
              dataSource={recentOrders}
              rowKey="id"
              pagination={false}
              size="small"
              columns={[
                { title: '#', dataIndex: 'id', width: 50, render: v => <Text style={{ color: '#4a7fa8', fontFamily: 'JetBrains Mono', fontSize: 12 }}>#{v}</Text> },
                { title: 'Покупатель', dataIndex: 'buyer_name', render: v => <Text style={{ color: '#cdd6e0' }}>{v}</Text> },
                { title: 'Сумма', dataIndex: 'total_amount', render: v => <Text style={{ color: '#7bc8a4' }}>{Number(v).toLocaleString()} ₽</Text> },
                { title: 'Статус', dataIndex: 'status', render: statusTag },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card
            title={<Text style={{ color: '#cdd6e0', fontFamily: 'Bebas Neue', letterSpacing: 2, fontSize: 16 }}>НОВЫЕ ПОЛЬЗОВАТЕЛИ</Text>}
            style={{ background: '#0c1320', border: '1px solid #1a2535', borderRadius: 10 }}
          >
            <Table
              dataSource={recentUsers}
              rowKey="id"
              pagination={false}
              size="small"
              columns={[
                { title: 'Имя', dataIndex: 'full_name', render: v => <Text style={{ color: '#cdd6e0' }}>{v || '—'}</Text> },
                { title: 'Роль', dataIndex: 'role', render: roleTag },
                { title: 'Email', dataIndex: 'email', render: v => <Text style={{ color: '#6b8aaa', fontSize: 11 }}>{v}</Text> },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </div>
  )
}
