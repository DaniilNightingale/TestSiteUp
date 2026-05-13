import React, { useEffect, useState } from 'react'
import { Table, Tag, Button, Typography, Modal, Form, Input, DatePicker, TimePicker, message } from 'antd'
import { PlusOutlined, CalendarOutlined } from '@ant-design/icons'
import api from '../../utils/api'
import dayjs from 'dayjs'

const { Title, Text } = Typography

const STATUS_MAP = {
  pending:   { label: 'Ожидает',   color: '#f0b429' },
  accepted:  { label: 'Принят',    color: '#4caf87' },
  completed: { label: 'Выполнен',  color: '#4a9fd4' },
  cancelled: { label: 'Отменён',   color: '#e05252' },
}

export default function BuyerMeasurementsPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [form] = Form.useForm()

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/measurements/my')
      setItems(data.measurements || data || [])
    } catch { setItems([]) }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const create = async vals => {
    try {
      await api.post('/measurements', {
        title: vals.title || 'Замер',
        address: vals.address,
        height: vals.height,
        width: vals.width || null,
        depth: vals.depth || null,
        catalog_product_id: vals.product_id || null,
        notes: vals.notes,
        preferred_date: vals.date?.format('YYYY-MM-DD'),
        preferred_time: vals.time?.format('HH:mm'),
      })
      message.success('Заявка на замер отправлена!')
      setModal(false); form.resetFields(); load()
    } catch (e) { message.error(e.response?.data?.error || e.message || 'Ошибка') }
  }

  const cancel = async id => {
    try { await api.put(`/measurements/${id}`, { status: 'cancelled' }); load() }
    catch { message.error('Ошибка') }
  }

  const columns = [
    { title: '№', dataIndex: 'id', width: 60, render: v => <Text style={{ color: '#4a9fd4' }}>#{v}</Text> },
    { title: 'Адрес', dataIndex: 'address', render: v => <Text style={{ color: '#cdd6e0' }}>{v}</Text> },
    { title: 'Дата', width: 130,
      render: (_, r) => <Text style={{ color: '#8899aa', fontSize: 12 }}>
        {r.preferred_date ? dayjs(r.preferred_date).format('DD.MM.YYYY') : '—'}
        {r.preferred_time && ` · ${r.preferred_time}`}
      </Text>
    },
    { title: 'Статус', dataIndex: 'status', width: 130,
      render: s => { const st = STATUS_MAP[s] || { label: s, color: '#888' }; return <Tag color={st.color} style={{ borderRadius: 6 }}>{st.label}</Tag> }
    },
    { title: 'Заметки', dataIndex: 'notes', render: v => <Text style={{ color: '#6b8aaa', fontSize: 12 }}>{v || '—'}</Text> },
    { title: '', width: 90,
      render: (_, r) => r.status === 'pending' && (
        <Button size="small" danger onClick={() => cancel(r.id)} style={{ borderRadius: 6 }}>Отменить</Button>
      )
    }
  ]

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Title level={4} style={{ color: '#cdd6e0', margin: 0, fontFamily: "'Bebas Neue', serif", letterSpacing: 2, fontSize: 24 }}>
          ВЫЗОВ ЗАМЕРЩИКА
        </Title>
        <Button type="primary" icon={<CalendarOutlined />} onClick={() => { form.resetFields(); setModal(true) }}
          style={{ background: '#1e6fa8', borderColor: '#1e6fa8', borderRadius: 8 }}>
          Записаться
        </Button>
      </div>

      <Table dataSource={items} columns={columns} rowKey="id" loading={loading}
        pagination={{ pageSize: 15 }} style={{ background: '#0c1320' }} />

      <Modal title="📏 Записаться на замер" open={modal} onCancel={() => setModal(false)}
        onOk={() => form.submit()} okText="Отправить заявку"
        okButtonProps={{ style: { background: '#1e6fa8', borderColor: '#1e6fa8' } }}
        width={560}>
        <Form form={form} layout="vertical" onFinish={create}>
          <Form.Item name="title" label="Название заявки">
            <Input placeholder="Например: Замер карниза в гостиной" />
          </Form.Item>
          <Form.Item name="address" label="Адрес объекта" rules={[{ required: true, message: 'Укажите адрес' }]}>
            <Input placeholder="г. Москва, ул. Пушкина, д. 1, кв. 5" />
          </Form.Item>
          <Form.Item
            name="product_id"
            label={<span>ID товара <span style={{ color: '#6b8aaa', fontWeight: 400, fontSize: 11 }}>(необязательно — если замер для конкретного товара из каталога)</span></span>}
          >
            <Input placeholder="Например: 42" type="number" min={1} />
          </Form.Item>
          <div style={{ display: 'flex', gap: 12 }}>
            <Form.Item name="height" label="Высота (мм)" style={{ flex: 1 }}>
              <Input placeholder="2700" type="number" min={1} />
            </Form.Item>
            <Form.Item name="width" label="Ширина (мм)" style={{ flex: 1 }}>
              <Input placeholder="1500" type="number" min={1} />
            </Form.Item>
            <Form.Item name="depth" label="Глубина (мм)" style={{ flex: 1 }}>
              <Input placeholder="300" type="number" min={1} />
            </Form.Item>
          </div>
          <Form.Item name="date" label="Желаемая дата">
            <DatePicker style={{ width: '100%' }} disabledDate={d => d && d < dayjs().startOf('day')} />
          </Form.Item>
          <Form.Item name="time" label="Желаемое время">
            <TimePicker style={{ width: '100%' }} format="HH:mm" minuteStep={30} />
          </Form.Item>
          <Form.Item name="notes" label="Примечания">
            <Input.TextArea rows={3} placeholder="Дополнительная информация..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}