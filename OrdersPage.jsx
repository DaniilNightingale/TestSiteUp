import React, { useEffect, useState } from 'react'
import { Table, Tag, Button, Typography, Space, Modal, Descriptions, Badge, Select, message } from 'antd'
import { EyeOutlined, MessageOutlined } from '@ant-design/icons'
import api from '../../utils/api'
import { useAuth } from '../../context/AuthContext'
import { useNavigate } from 'react-router-dom'

const { Title, Text } = Typography

const STATUS_MAP = {
  new: ['Новый', 'blue'],
  confirmed: ['Подтверждён', 'cyan'],
  in_progress: ['В работе', 'orange'],
  measuring: ['Замер', 'purple'],
  completed: ['Завершён', 'green'],
  cancelled: ['Отменён', 'red'],
  disputed: ['Спор', 'volcano'],
}

export default function OrdersPage() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const { user } = useAuth()
  const navigate = useNavigate()

  const openChatForOrder = (orderId, executorId) => {
    // В реальном проекте здесь был бы API для получения chatId заказа
    // Пока переходим в /chats с параметрами
    navigate(`/chats?order=${orderId}&executor=${executorId}`)
  }

  const load = async () => {
    setLoading(true)
    try {
      const endpoint = user?.role === 'executor' ? '/orders' : user?.role === 'admin' ? '/orders' : '/orders'
      const { data } = await api.get(endpoint)
      setOrders(data.orders || [])
    } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const openOrder = async (id) => {
    try {
      const { data } = await api.get(`/orders/${id}`)
      setSelected(data)
      setModalOpen(true)
    } catch { message.error('Ошибка загрузки') }
  }

  const updateStatus = async (id, status) => {
    try {
      await api.patch(`/orders/${id}/status`, { status })
      message.success('Статус обновлён')
      load()
      setModalOpen(false)
    } catch { message.error('Ошибка') }
  }

  const columns = [
    { title: '#', dataIndex: 'id', width: 70, render: v => <Text style={{ color: '#4a7fa8', fontFamily: 'JetBrains Mono', fontSize: 12 }}>#{v}</Text> },
    { title: 'Покупатель', dataIndex: 'buyer_name', render: v => <Text style={{ color: '#cdd6e0' }}>{v || '—'}</Text> },
    { title: 'Адрес', dataIndex: 'address', render: v => <Text style={{ color: '#8899aa', fontSize: 12 }} ellipsis>{v || '—'}</Text> },
    { title: 'Сумма', dataIndex: 'total_amount', render: v => <Text style={{ color: '#7bc8a4', fontFamily: 'Bebas Neue', fontSize: 16 }}>{Number(v).toLocaleString()} ₽</Text> },
    {
      title: 'Статус', dataIndex: 'status', render: s => {
        const [label, color] = STATUS_MAP[s] || [s, 'default']
        return <Tag color={color}>{label}</Tag>
      }
    },
    { title: 'Дата', dataIndex: 'created_at', render: v => <Text style={{ color: '#6b8aaa', fontSize: 11 }}>{v?.split('T')[0] || v}</Text> },
    {
      title: '', key: 'action', render: (_, r) => (
        <Space size="small">
          <Button size="small" icon={<EyeOutlined />} onClick={() => openOrder(r.id)}>Открыть</Button>
          {r.executor_id && (
            <Button size="small" icon={<MessageOutlined />} style={{ color: '#60a5fa' }}
              onClick={() => openChatForOrder(r.id, r.executor_id)}>Написать</Button>
          )}
        </Space>
      )
    }
  ]

  return (
    <div>
      <Title level={2} style={{ fontFamily: 'Bebas Neue', color: '#fff', letterSpacing: 3, marginBottom: 24 }}>
        {user?.role === 'admin' ? 'ВСЕ ЗАКАЗЫ' : 'МОИ ЗАКАЗЫ'}
      </Title>

      <Table dataSource={orders} rowKey="id" columns={columns} loading={loading} />

      <Modal
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        title={<Text style={{ color: '#cdd6e0', fontFamily: 'Bebas Neue', letterSpacing: 2, fontSize: 18 }}>ЗАКАЗ #{selected?.id}</Text>}
        width={700}
      >
        {selected && (
          <div>
            <Descriptions column={2} size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Покупатель">{selected.buyer_name}</Descriptions.Item>
              <Descriptions.Item label="Email">{selected.buyer_email}</Descriptions.Item>
              <Descriptions.Item label="Адрес">{selected.address || '—'}</Descriptions.Item>
              <Descriptions.Item label="Сумма"><Text style={{ color: '#7bc8a4' }}>{Number(selected.total_amount).toLocaleString()} ₽</Text></Descriptions.Item>
              <Descriptions.Item label="Статус">
                {(() => { const [l, c] = STATUS_MAP[selected.status] || [selected.status, 'default']; return <Tag color={c}>{l}</Tag> })()}
              </Descriptions.Item>
              <Descriptions.Item label="Примечание">{selected.notes || '—'}</Descriptions.Item>
            </Descriptions>

            {selected.items?.length > 0 && (
              <Table
                dataSource={selected.items}
                rowKey="id"
                size="small"
                pagination={false}
                columns={[
                  { title: 'Товар/Услуга', key: 'name', render: r => r.product_name || r.service_title || '—' },
                  { title: 'Исполнитель', dataIndex: 'executor_name', render: v => v || '—' },
                  { title: 'Кол-во', dataIndex: 'quantity' },
                  { title: 'Цена', dataIndex: 'price', render: v => `${Number(v).toLocaleString()} ₽` },
                ]}
              />
            )}

            {(user?.role === 'admin' || user?.role === 'executor') && (
              <div style={{ marginTop: 16 }}>
                <Text style={{ color: '#8899aa', marginRight: 12 }}>Изменить статус:</Text>
                <Select
                  style={{ width: 180 }}
                  value={selected.status}
                  onChange={v => updateStatus(selected.id, v)}
                  options={Object.entries(STATUS_MAP).map(([k, [l]]) => ({ value: k, label: l }))}
                />
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}