import React, { useEffect, useState } from 'react'
import { Table, Tag, Button, Space, Typography, Switch, Input, message, Popconfirm } from 'antd'
import { CheckCircleOutlined, ClockCircleOutlined, DeleteOutlined, EyeOutlined } from '@ant-design/icons'
import api from '../../utils/api'

const { Title, Text } = Typography

export default function AdminProductsPage() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/products', { params: { admin: true, limit: 200 } })
      setProducts(data.products || data || [])
    } catch { setProducts([]) }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const moderate = async (id, val) => {
    try { await api.put(`/products/${id}/moderate`, { is_moderated: val ? 1 : 0 }); message.success(val ? 'Одобрено' : 'Снято с публикации'); load() }
    catch { message.error('Ошибка') }
  }

  const del = async id => {
    try { await api.delete(`/products/${id}`); message.success('Товар удалён'); load() }
    catch { message.error('Ошибка') }
  }

  const filtered = products.filter(p =>
    !search || p.name?.toLowerCase().includes(search.toLowerCase())
  )

  const columns = [
    { title: '№', dataIndex: 'id', width: 60, render: v => <Text style={{ color: '#4a9fd4' }}>#{v}</Text> },
    { title: 'Название', dataIndex: 'name', render: v => <Text style={{ color: '#cdd6e0', fontWeight: 600 }}>{v}</Text> },
    { title: 'Диллер', dataIndex: 'dealer_name', render: v => <Text style={{ color: '#8899aa' }}>{v || '—'}</Text> },
    { title: 'Категория', dataIndex: 'category_name', render: v => v || '—' },
    { title: 'Цена', dataIndex: 'price', render: v => <Text style={{ color: '#4caf87' }}>{Number(v || 0).toLocaleString('ru-RU')} ₽</Text> },
    { title: 'Остаток', dataIndex: 'stock', width: 90 },
    {
      title: 'Модерация', dataIndex: 'is_moderated', width: 140,
      render: (v, r) => (
        <Switch
          checked={!!v}
          checkedChildren={<CheckCircleOutlined />}
          unCheckedChildren={<ClockCircleOutlined />}
          onChange={val => moderate(r.id, val)}
          style={{ background: v ? '#4caf87' : undefined }}
        />
      )
    },
    {
      title: '', width: 60,
      render: (_, r) => (
        <Popconfirm title="Удалить товар?" onConfirm={() => del(r.id)} okButtonProps={{ danger: true }}>
          <Button type="text" icon={<DeleteOutlined />} style={{ color: '#e05252' }} />
        </Popconfirm>
      )
    }
  ]

  return (
    <div>
      <Title level={4} style={{ color: '#cdd6e0', marginBottom: 20, fontFamily: "'Bebas Neue', serif", letterSpacing: 2, fontSize: 24 }}>
        УПРАВЛЕНИЕ ТОВАРАМИ
      </Title>

      <Input.Search placeholder="Поиск по названию..." value={search} onChange={e => setSearch(e.target.value)}
        style={{ width: 300, marginBottom: 16 }} allowClear />

      <Table dataSource={filtered} columns={columns} rowKey="id" loading={loading}
        pagination={{ pageSize: 20, showTotal: t => `Всего: ${t}` }}
        style={{ background: '#0c1320' }} />
    </div>
  )
}
