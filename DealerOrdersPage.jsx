import React, { useEffect, useState } from 'react'
import { Table, Tag, Typography, Row, Col, Card, Statistic } from 'antd'
import api from '../../utils/api'
import dayjs from 'dayjs'

const { Title, Text } = Typography

const STATUS_MAP = {
  new:         { label: 'Новый',    color: '#4a9fd4' },
  processing:  { label: 'В работе', color: '#f0b429' },
  shipped:     { label: 'Отправлен',color: '#a78bfa' },
  delivered:   { label: 'Доставлен',color: '#4caf87' },
  cancelled:   { label: 'Отменён',  color: '#e05252' },
}

export default function DealerOrdersPage() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    (async () => {
      setLoading(true)
      try {
        const { data } = await api.get('/orders', { params: { dealer: true } })
        setOrders(data.orders || data || [])
      } catch { setOrders([]) }
      setLoading(false)
    })()
  }, [])

  const totalRevenue = orders.reduce((s, o) => s + (o.total_amount || 0), 0)

  const columns = [
    { title: '№', dataIndex: 'id', width: 70, render: v => <Text style={{ color: '#4a9fd4' }}>#{v}</Text> },
    { title: 'Покупатель', dataIndex: 'buyer_name', render: v => v || '—' },
    { title: 'Сумма', dataIndex: 'total_amount', render: v => <Text style={{ color: '#4caf87', fontWeight: 700 }}>{Number(v || 0).toLocaleString('ru-RU')} ₽</Text> },
    {
      title: 'Статус', dataIndex: 'status', width: 130,
      render: s => { const st = STATUS_MAP[s] || { label: s, color: '#888' }; return <Tag color={st.color} style={{ borderRadius: 6 }}>{st.label}</Tag> }
    },
    { title: 'Адрес', dataIndex: 'address', render: v => <Text style={{ color: '#8899aa', fontSize: 12 }}>{v || '—'}</Text> },
    { title: 'Дата', dataIndex: 'created_at', width: 120, render: v => dayjs(v).format('DD.MM.YYYY') },
  ]

  return (
    <div>
      <Title level={4} style={{ color: '#cdd6e0', marginBottom: 20, fontFamily: "'Bebas Neue', serif", letterSpacing: 2, fontSize: 24 }}>
        МОИ ПРОДАЖИ
      </Title>
      <Row gutter={16} style={{ marginBottom: 24 }}>
        {[
          { title: 'Всего продаж', value: orders.length, color: '#4a9fd4' },
          { title: 'Выручка', value: `${totalRevenue.toLocaleString('ru-RU')} ₽`, color: '#4caf87' },
          { title: 'Новых сегодня', value: orders.filter(o => dayjs(o.created_at).isSame(dayjs(), 'day')).length, color: '#f0b429' },
        ].map(s => (
          <Col span={8} key={s.title}>
            <Card style={{ background: '#0a0f18', border: '1px solid #1a2535', borderRadius: 10 }} bodyStyle={{ padding: '16px 20px' }}>
              <Statistic title={<span style={{ color: '#6b8aaa', fontSize: 12 }}>{s.title}</span>}
                value={s.value} valueStyle={{ color: s.color, fontSize: 22, fontWeight: 700 }} />
            </Card>
          </Col>
        ))}
      </Row>
      <Table dataSource={orders} columns={columns} rowKey="id" loading={loading}
        pagination={{ pageSize: 15 }} style={{ background: '#0c1320' }} />
    </div>
  )
}
