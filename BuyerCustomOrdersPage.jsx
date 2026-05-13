import React, { useEffect, useState } from 'react'
import { Table, Tag, Button, Typography, Card, Modal, Form, Input, InputNumber, DatePicker, message, Space } from 'antd'
import { PlusOutlined, MessageOutlined } from '@ant-design/icons'
import api from '../../utils/api'
import dayjs from 'dayjs'

const { Title, Text } = Typography

const STATUS_MAP = {
  open:       { label: 'Открыт',   color: '#4a9fd4' },
  in_review:  { label: 'На рассмотрении', color: '#f0b429' },
  assigned:   { label: 'Назначен', color: '#a78bfa' },
  in_progress:{ label: 'В работе', color: '#4caf87' },
  done:       { label: 'Выполнен', color: '#4caf87' },
  cancelled:  { label: 'Отменён',  color: '#e05252' },
}

export default function BuyerCustomOrdersPage() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [form] = Form.useForm()

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/orders/custom')
      setOrders(data.orders || data || [])
    } catch { setOrders([]) }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const create = async vals => {
    try {
      await api.post('/orders/custom', {
        ...vals,
        deadline: vals.deadline?.toISOString()
      })
      message.success('Индивидуальный заказ создан!')
      setModal(false); form.resetFields(); load()
    } catch (e) { message.error(e.message || 'Ошибка') }
  }

  const columns = [
    { title: '№', dataIndex: 'id', width: 60, render: v => <Text style={{ color: '#4a9fd4' }}>#{v}</Text> },
    { title: 'Название', dataIndex: 'title', render: v => <Text style={{ color: '#cdd6e0', fontWeight: 600 }}>{v}</Text> },
    { title: 'Бюджет', width: 160,
      render: (_, r) => <Text style={{ color: '#4caf87' }}>
        {r.budget_min ? `${Number(r.budget_min).toLocaleString('ru-RU')}` : '—'}
        {r.budget_max ? ` — ${Number(r.budget_max).toLocaleString('ru-RU')} ₽` : ' ₽'}
      </Text>
    },
    { title: 'Срок', dataIndex: 'deadline', width: 110, render: v => v ? dayjs(v).format('DD.MM.YYYY') : '—' },
    { title: 'Статус', dataIndex: 'status', width: 160,
      render: s => { const st = STATUS_MAP[s] || { label: s, color: '#888' }; return <Tag color={st.color} style={{ borderRadius: 6 }}>{st.label}</Tag> }
    },
    { title: 'Дата', dataIndex: 'created_at', width: 110, render: v => dayjs(v).format('DD.MM.YYYY') },
  ]

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Title level={4} style={{ color: '#cdd6e0', margin: 0, fontFamily: "'Bebas Neue', serif", letterSpacing: 2, fontSize: 24 }}>
          ИНДИВИДУАЛЬНЫЕ ЗАКАЗЫ
        </Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { form.resetFields(); setModal(true) }}
          style={{ background: '#1e6fa8', borderColor: '#1e6fa8', borderRadius: 8 }}>
          Новый заказ
        </Button>
      </div>

      <Table dataSource={orders} columns={columns} rowKey="id" loading={loading}
        pagination={{ pageSize: 15 }} style={{ background: '#0c1320' }} />

      <Modal title="Новый индивидуальный заказ" open={modal} onCancel={() => setModal(false)}
        onOk={() => form.submit()} okText="Отправить"
        okButtonProps={{ style: { background: '#1e6fa8', borderColor: '#1e6fa8' } }}
        width={560}>
        <Form form={form} layout="vertical" onFinish={create}>
          <Form.Item name="title" label="Название заказа" rules={[{ required: true }]}>
            <Input placeholder="Например: Изготовление кресла на заказ" />
          </Form.Item>
          <Form.Item name="description" label="Подробное описание" rules={[{ required: true }]}>
            <Input.TextArea rows={4} placeholder="Опишите что именно вам нужно..." />
          </Form.Item>
          <Space style={{ display: 'flex', gap: 16 }}>
            <Form.Item name="budget_min" label="Бюджет от (₽)" style={{ flex: 1, marginBottom: 0 }}>
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>
            <Form.Item name="budget_max" label="до (₽)" style={{ flex: 1, marginBottom: 0 }}>
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>
          </Space>
          <Form.Item name="deadline" label="Желаемый срок" style={{ marginTop: 16 }}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
