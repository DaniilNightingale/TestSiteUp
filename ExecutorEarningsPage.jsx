import React, { useEffect, useState } from 'react'
import { Row, Col, Card, Statistic, Typography, Table, Tag } from 'antd'
import { WalletOutlined, RiseOutlined, CheckCircleOutlined } from '@ant-design/icons'
import api from '../../utils/api'
import dayjs from 'dayjs'

const { Title, Text } = Typography

export default function ExecutorEarningsPage() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    (async () => {
      setLoading(true)
      try {
        const { data } = await api.get('/orders', { params: { status: 'done' } })
        setOrders(data?.orders || (Array.isArray(data) ? data : []))
      } catch { setOrders([]) }
      setLoading(false)
    })()
  }, [])

  const totalEarned = orders.reduce((s, o) => s + (o.total_amount || 0), 0)
  const thisMonth = orders.filter(o => dayjs(o.updated_at).month() === dayjs().month())
  const monthEarned = thisMonth.reduce((s, o) => s + (o.total_amount || 0), 0)

  const columns = [
    { title: '№ заказа', dataIndex: 'id', width: 90, render: v => <Text style={{ color: '#4a9fd4' }}>#{v}</Text> },
    { title: 'Покупатель', dataIndex: 'buyer_name', render: v => v || '—' },
    { title: 'Сумма', dataIndex: 'total_amount', render: v => <Text style={{ color: '#4caf87', fontWeight: 700 }}>{Number(v || 0).toLocaleString('ru-RU')} ₽</Text> },
    { title: 'Дата выполнения', dataIndex: 'updated_at', render: v => dayjs(v).format('DD.MM.YYYY') },
    { title: 'Статус', dataIndex: 'status', render: () => <Tag color="#4caf87" icon={<CheckCircleOutlined />} style={{ borderRadius: 6 }}>Выполнен</Tag> },
  ]

  return (
    <div>
      <Title level={4} style={{ color: '#cdd6e0', marginBottom: 20, fontFamily: "'Bebas Neue', serif", letterSpacing: 2, fontSize: 24 }}>
        ЗАРАБОТОК
      </Title>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        {[
          { title: 'Всего заработано', value: `${totalEarned.toLocaleString('ru-RU')} ₽`, color: '#4caf87', icon: <WalletOutlined /> },
          { title: 'За этот месяц', value: `${monthEarned.toLocaleString('ru-RU')} ₽`, color: '#f0b429', icon: <RiseOutlined /> },
          { title: 'Выполнено заказов', value: orders.length, color: '#4a9fd4', icon: <CheckCircleOutlined /> },
          { title: 'В этом месяце', value: thisMonth.length, color: '#a78bfa', icon: <CheckCircleOutlined /> },
        ].map(s => (
          <Col span={6} key={s.title}>
            <Card style={{ background: '#0a0f18', border: '1px solid #1a2535', borderRadius: 10 }} bodyStyle={{ padding: '16px 20px' }}>
              <Statistic
                title={<span style={{ color: '#6b8aaa', fontSize: 12 }}>{s.title}</span>}
                value={s.value}
                valueStyle={{ color: s.color, fontSize: 20, fontWeight: 700 }}
                prefix={React.cloneElement(s.icon, { style: { fontSize: 16, marginRight: 6, color: s.color } })}
              />
            </Card>
          </Col>
        ))}
      </Row>

      <Table dataSource={orders} columns={columns} rowKey="id" loading={loading}
        pagination={{ pageSize: 15 }} style={{ background: '#0c1320' }} />
    </div>
  )
}
