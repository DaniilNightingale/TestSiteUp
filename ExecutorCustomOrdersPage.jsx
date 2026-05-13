import React, { useEffect, useState } from 'react'
import { Table, Tag, Button, Typography, Space, message, Modal, Form, Input } from 'antd'
import { EyeOutlined, CheckOutlined } from '@ant-design/icons'
import api from '../../utils/api'
import dayjs from 'dayjs'

const { Title, Text } = Typography

export default function ExecutorCustomOrdersPage() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [detail, setDetail] = useState(null)
  const [offerModal, setOfferModal] = useState(null)
  const [form] = Form.useForm()

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/orders/custom', { params: { open: true } })
      setOrders(data.orders || data || [])
    } catch { setOrders([]) }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const sendOffer = async vals => {
    try {
      await api.post(`/orders/custom/${offerModal}/offer`, vals)
      message.success('Предложение отправлено')
      setOfferModal(null); form.resetFields()
    } catch (e) { message.error(e.message || 'Ошибка') }
  }

  const columns = [
    { title: '№', dataIndex: 'id', width: 60, render: v => <Text style={{ color: '#4a9fd4' }}>#{v}</Text> },
    { title: 'Заказ', dataIndex: 'title', render: v => <Text style={{ color: '#cdd6e0', fontWeight: 600 }}>{v}</Text> },
    { title: 'Бюджет', width: 160,
      render: (_, r) => <Text style={{ color: '#4caf87' }}>
        {r.budget_min ? `${Number(r.budget_min).toLocaleString('ru-RU')}` : '—'}
        {r.budget_max ? ` — ${Number(r.budget_max).toLocaleString('ru-RU')} ₽` : ''}
      </Text>
    },
    { title: 'Срок', dataIndex: 'deadline', width: 110, render: v => v ? dayjs(v).format('DD.MM.YYYY') : '—' },
    { title: 'Статус', dataIndex: 'status', width: 130,
      render: s => <Tag color={s === 'open' ? '#4a9fd4' : '#f0b429'} style={{ borderRadius: 6 }}>
        {s === 'open' ? 'Открыт' : s}
      </Tag>
    },
    { title: '', width: 130,
      render: (_, r) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => setDetail(r)} style={{ borderColor: '#1a2535', color: '#8899aa', borderRadius: 6 }}>
            Детали
          </Button>
          {r.status === 'open' && (
            <Button size="small" type="primary" icon={<CheckOutlined />}
              style={{ background: '#4caf87', borderColor: '#4caf87', borderRadius: 6 }}
              onClick={() => { form.resetFields(); setOfferModal(r.id) }}>
              Откликнуться
            </Button>
          )}
        </Space>
      )
    }
  ]

  return (
    <div>
      <Title level={4} style={{ color: '#cdd6e0', marginBottom: 20, fontFamily: "'Bebas Neue', serif", letterSpacing: 2, fontSize: 24 }}>
        БИРЖА ЗАКАЗОВ
      </Title>
      <Table dataSource={orders} columns={columns} rowKey="id" loading={loading}
        pagination={{ pageSize: 15 }} style={{ background: '#0c1320' }} />

      <Modal title="Детали заказа" open={!!detail} onCancel={() => setDetail(null)} footer={null} width={500}>
        {detail && (
          <div>
            <Title level={5} style={{ color: '#cdd6e0', marginBottom: 12 }}>{detail.title}</Title>
            <Text style={{ color: '#8899aa', display: 'block', marginBottom: 16 }}>{detail.description}</Text>
            {[
              ['Бюджет', detail.budget_min && `от ${Number(detail.budget_min).toLocaleString('ru-RU')} ₽`],
              ['Срок', detail.deadline && dayjs(detail.deadline).format('DD.MM.YYYY')],
            ].map(([k, v]) => v ? (
              <div key={k} style={{ display: 'flex', gap: 12, marginBottom: 8 }}>
                <Text style={{ color: '#6b8aaa', width: 80 }}>{k}</Text>
                <Text style={{ color: '#cdd6e0' }}>{v}</Text>
              </div>
            ) : null)}
            {detail.status === 'open' && (
              <Button type="primary" style={{ marginTop: 16, background: '#4caf87', borderColor: '#4caf87', borderRadius: 8 }}
                onClick={() => { setDetail(null); form.resetFields(); setOfferModal(detail.id) }}>
                Откликнуться
              </Button>
            )}
          </div>
        )}
      </Modal>

      <Modal title="Откликнуться на заказ" open={!!offerModal} onCancel={() => setOfferModal(null)}
        onOk={() => form.submit()} okText="Отправить предложение"
        okButtonProps={{ style: { background: '#4caf87', borderColor: '#4caf87' } }}>
        <Form form={form} layout="vertical" onFinish={sendOffer}>
          <Form.Item name="message" label="Ваше предложение" rules={[{ required: true }]}>
            <Input.TextArea rows={4} placeholder="Опишите как вы выполните данный заказ и укажите вашу стоимость..." />
          </Form.Item>
          <Form.Item name="price" label="Ваша стоимость (₽)">
            <Input type="number" placeholder="Введите сумму" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
