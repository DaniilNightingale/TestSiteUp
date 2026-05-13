import React, { useEffect, useState } from 'react'
import { Table, Button, Space, Typography, Modal, Form, Input, Select, InputNumber, Switch, Tag, message, Popconfirm, DatePicker } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, GiftOutlined } from '@ant-design/icons'
import api from '../../utils/api'
import dayjs from 'dayjs'

const { Title, Text } = Typography
const { RangePicker } = DatePicker

export default function DealerPromotionsPage() {
  const [promos, setPromos] = useState([])
  const [loading, setLoading] = useState(true)
  const [products, setProducts] = useState([])
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form] = Form.useForm()

  const load = async () => {
    setLoading(true)
    try {
      const [pData, prData] = await Promise.all([
        api.get('/products', { params: { my: true } }),
        api.get('/products/promotions')
      ])
      setProducts(pData.products || pData || [])
      setPromos(prData.promotions || prData || [])
    } catch { setPromos([]) }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const openCreate = () => { setEditing(null); form.resetFields(); setModal(true) }
  const openEdit = r => {
    setEditing(r)
    form.setFieldsValue({
      ...r,
      dates: r.starts_at && r.ends_at ? [dayjs(r.starts_at), dayjs(r.ends_at)] : null,
      is_active: !!r.is_active
    })
    setModal(true)
  }

  const save = async vals => {
    const { dates, ...rest } = vals
    const payload = {
      ...rest,
      starts_at: dates ? dates[0].toISOString() : null,
      ends_at: dates ? dates[1].toISOString() : null,
    }
    try {
      if (editing) {
        await api.put(`/products/promotions/${editing.id}`, payload)
        message.success('Обновлено')
      } else {
        await api.post('/products/promotions', payload)
        message.success('Акция создана')
      }
      setModal(false); load()
    } catch (e) { message.error(e.message || 'Ошибка') }
  }

  const del = async id => {
    try { await api.delete(`/products/promotions/${id}`); message.success('Удалено'); load() }
    catch { message.error('Ошибка') }
  }

  const columns = [
    { title: '№', dataIndex: 'id', width: 60, render: v => <Text style={{ color: '#4a9fd4' }}>#{v}</Text> },
    { title: 'Название', dataIndex: 'title', render: v => <Text style={{ color: '#cdd6e0', fontWeight: 600 }}>{v}</Text> },
    { title: 'Скидка', width: 100,
      render: (_, r) => <Text style={{ color: '#f0b429', fontWeight: 700 }}>
        {r.discount_value}{r.discount_type === 'percent' ? '%' : ' ₽'}
      </Text>
    },
    { title: 'Период', width: 200,
      render: (_, r) => <Text style={{ color: '#8899aa', fontSize: 12 }}>
        {r.starts_at ? dayjs(r.starts_at).format('DD.MM') : '—'} — {r.ends_at ? dayjs(r.ends_at).format('DD.MM.YYYY') : '—'}
      </Text>
    },
    { title: 'Активна', dataIndex: 'is_active', width: 90,
      render: v => <Tag color={v ? '#4caf87' : '#6b8aaa'} style={{ borderRadius: 6 }}>{v ? 'Да' : 'Нет'}</Tag>
    },
    { title: '', width: 90,
      render: (_, r) => (
        <Space>
          <Button type="text" icon={<EditOutlined />} onClick={() => openEdit(r)} style={{ color: '#4a9fd4' }} />
          <Popconfirm title="Удалить акцию?" onConfirm={() => del(r.id)} okButtonProps={{ danger: true }}>
            <Button type="text" icon={<DeleteOutlined />} style={{ color: '#e05252' }} />
          </Popconfirm>
        </Space>
      )
    }
  ]

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Title level={4} style={{ color: '#cdd6e0', margin: 0, fontFamily: "'Bebas Neue', serif", letterSpacing: 2, fontSize: 24 }}>
          АКЦИИ
        </Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}
          style={{ background: '#1e6fa8', borderColor: '#1e6fa8', borderRadius: 8 }}>
          Создать акцию
        </Button>
      </div>

      <Table dataSource={promos} columns={columns} rowKey="id" loading={loading}
        pagination={{ pageSize: 15 }} style={{ background: '#0c1320' }} />

      <Modal title={editing ? 'Редактировать акцию' : 'Новая акция'}
        open={modal} onCancel={() => setModal(false)} onOk={() => form.submit()}
        okText="Сохранить" okButtonProps={{ style: { background: '#1e6fa8', borderColor: '#1e6fa8' } }}
        width={520}>
        <Form form={form} layout="vertical" onFinish={save}>
          <Form.Item name="title" label="Название акции" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="product_id" label="Товар">
            <Select options={products.map(p => ({ value: p.id, label: p.name }))} allowClear showSearch />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="discount_value" label="Размер скидки" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} min={0} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="discount_type" label="Тип" initialValue="percent">
                <Select options={[{ value: 'percent', label: 'Процент (%)' }, { value: 'fixed', label: 'Фиксировано (₽)' }]} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="dates" label="Период акции">
            <RangePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="is_active" label="Активна" valuePropName="checked" initialValue={true}>
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
