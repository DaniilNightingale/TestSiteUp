import React, { useEffect, useState } from 'react'
import { Table, Tag, Button, Typography, Switch, message, Popconfirm } from 'antd'
import { CheckCircleOutlined, DeleteOutlined } from '@ant-design/icons'
import api from '../../utils/api'

const { Title, Text } = Typography

export default function AdminServicesPage() {
  const [services, setServices] = useState([])
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/services', { params: { admin: true } })
      setServices(data.services || data || [])
    } catch { setServices([]) }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const toggleActive = async (id, val) => {
    try { await api.put(`/services/${id}`, { is_active: val ? 1 : 0 }); load() }
    catch { message.error('Ошибка') }
  }

  const del = async id => {
    try { await api.delete(`/services/${id}`); message.success('Удалено'); load() }
    catch { message.error('Ошибка') }
  }

  const columns = [
    { title: '№', dataIndex: 'id', width: 60, render: v => <Text style={{ color: '#4a9fd4' }}>#{v}</Text> },
    { title: 'Название', dataIndex: 'title', render: v => <Text style={{ color: '#cdd6e0', fontWeight: 600 }}>{v}</Text> },
    { title: 'Исполнитель', dataIndex: 'executor_name', render: v => <Text style={{ color: '#8899aa' }}>{v || '—'}</Text> },
    { title: 'Цена', dataIndex: 'price',
      render: (v, r) => <Text style={{ color: '#4caf87' }}>
        {v ? `${Number(v).toLocaleString('ru-RU')} ₽` : 'Договорная'}
        {r.price_type === 'from' && ' (от)'}
      </Text>
    },
    { title: 'Активна', dataIndex: 'is_active', width: 90,
      render: (v, r) => <Switch checked={!!v} size="small" onChange={val => toggleActive(r.id, val)} style={{ background: v ? '#4caf87' : undefined }} />
    },
    { title: '', width: 60,
      render: (_, r) => (
        <Popconfirm title="Удалить услугу?" onConfirm={() => del(r.id)} okButtonProps={{ danger: true }}>
          <Button type="text" icon={<DeleteOutlined />} style={{ color: '#e05252' }} />
        </Popconfirm>
      )
    }
  ]

  return (
    <div>
      <Title level={4} style={{ color: '#cdd6e0', marginBottom: 20, fontFamily: "'Bebas Neue', serif", letterSpacing: 2, fontSize: 24 }}>
        УПРАВЛЕНИЕ УСЛУГАМИ
      </Title>
      <Table dataSource={services} columns={columns} rowKey="id" loading={loading}
        pagination={{ pageSize: 20 }} style={{ background: '#0c1320' }} />
    </div>
  )
}
