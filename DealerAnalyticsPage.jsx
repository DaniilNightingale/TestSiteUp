import React, { useEffect, useState } from 'react'
import { Row, Col, Card, Statistic, Typography, Table, Tag, Progress } from 'antd'
import { ArrowUpOutlined, ShoppingOutlined, EyeOutlined, StarOutlined } from '@ant-design/icons'
import api from '../../utils/api'
import dayjs from 'dayjs'

const { Title, Text } = Typography

export default function DealerAnalyticsPage() {
  const [orders, setOrders] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    (async () => {
      setLoading(true)
      try {
        const [oRes, pRes] = await Promise.all([
          api.get('/orders', { params: { dealer: true } }),
          api.get('/products', { params: { my: true } })
        ])
        const oData = oRes.data; const pData = pRes.data
        setOrders(oData?.orders || (Array.isArray(oData) ? oData : []))
        setProducts(pData?.products || (Array.isArray(pData) ? pData : []))
      } catch {}
      setLoading(false)
    })()
  }, [])

  const totalRevenue = orders.reduce((s, o) => s + (o.total_amount || 0), 0)
  const monthOrders = orders.filter(o => dayjs(o.created_at).isSame(dayjs(), 'month'))
  const monthRevenue = monthOrders.reduce((s, o) => s + (o.total_amount || 0), 0)
  const activeProducts = products.filter(p => p.is_active && p.is_moderated).length

  const topProducts = [...products]
    .sort((a, b) => (b.stock_sold || 0) - (a.stock_sold || 0))
    .slice(0, 5)

  return (
    <div>
      <Title level={4} style={{ color: '#cdd6e0', marginBottom: 20, fontFamily: "'Bebas Neue', serif", letterSpacing: 2, fontSize: 24 }}>
        АНАЛИТИКА
      </Title>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {[
          { title: 'Всего выручки', value: `${totalRevenue.toLocaleString('ru-RU')} ₽`, color: '#4caf87', icon: <ArrowUpOutlined /> },
          { title: 'В этом месяце', value: `${monthRevenue.toLocaleString('ru-RU')} ₽`, color: '#f0b429', icon: <ArrowUpOutlined /> },
          { title: 'Заказов', value: orders.length, color: '#4a9fd4', icon: <ShoppingOutlined /> },
          { title: 'Активных товаров', value: activeProducts, color: '#a78bfa', icon: <EyeOutlined /> },
        ].map(s => (
          <Col span={6} key={s.title}>
            <Card style={{ background: '#0a0f18', border: '1px solid #1a2535', borderRadius: 10 }} bodyStyle={{ padding: '16px 20px' }}>
              <Statistic
                title={<span style={{ color: '#6b8aaa', fontSize: 12 }}>{s.title}</span>}
                value={s.value} valueStyle={{ color: s.color, fontSize: 20, fontWeight: 700 }}
              />
            </Card>
          </Col>
        ))}
      </Row>

      <Row gutter={16}>
        <Col span={12}>
          <Card title={<span style={{ color: '#cdd6e0', fontFamily: "'Bebas Neue', serif", letterSpacing: 1 }}>ТОП ТОВАРЫ</span>}
            style={{ background: '#0a0f18', border: '1px solid #1a2535', borderRadius: 12 }}
            headStyle={{ borderBottom: '1px solid #1a2535' }}>
            {products.slice(0, 5).map((p, i) => (
              <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                <Text style={{ color: '#4a9fd4', fontWeight: 700, width: 20 }}>#{i + 1}</Text>
                <div style={{ flex: 1 }}>
                  <Text style={{ color: '#cdd6e0', fontSize: 13 }}>{p.name}</Text>
                  <Progress
                    percent={Math.round(((p.stock || 0) / (Math.max(...products.map(x => x.stock || 1)))) * 100)}
                    showInfo={false} strokeColor="#1e6fa8" trailColor="#1a2535" size="small"
                    style={{ marginBottom: 0 }}
                  />
                </div>
                <Text style={{ color: '#4caf87', fontSize: 12 }}>{Number(p.price).toLocaleString('ru-RU')} ₽</Text>
              </div>
            ))}
            {products.length === 0 && <Text style={{ color: '#4a6070' }}>Нет данных</Text>}
          </Card>
        </Col>

        <Col span={12}>
          <Card title={<span style={{ color: '#cdd6e0', fontFamily: "'Bebas Neue', serif", letterSpacing: 1 }}>ПОСЛЕДНИЕ ЗАКАЗЫ</span>}
            style={{ background: '#0a0f18', border: '1px solid #1a2535', borderRadius: 12 }}
            headStyle={{ borderBottom: '1px solid #1a2535' }}>
            {orders.slice(0, 6).map(o => (
              <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, padding: '6px 0', borderBottom: '1px solid #121d2a' }}>
                <Text style={{ color: '#8899aa', fontSize: 12 }}>#{o.id} · {dayjs(o.created_at).format('DD.MM')}</Text>
                <Text style={{ color: '#4caf87', fontWeight: 600 }}>{Number(o.total_amount || 0).toLocaleString('ru-RU')} ₽</Text>
              </div>
            ))}
            {orders.length === 0 && <Text style={{ color: '#4a6070' }}>Нет заказов</Text>}
          </Card>
        </Col>
      </Row>
    </div>
  )
}
