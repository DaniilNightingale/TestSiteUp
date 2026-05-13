import React, { useEffect, useState } from 'react'
import { Table, Button, Space, Typography, Modal, Form, Input, Select, InputNumber, Switch, Tag, message, Popconfirm, Image } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, CheckCircleOutlined, ClockCircleOutlined } from '@ant-design/icons'
import api from '../../utils/api'

const { Title, Text } = Typography

export default function DealerProductsPage() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [categories, setCategories] = useState([])
  const [form] = Form.useForm()

  const load = async () => {
    setLoading(true)
    try {
      const [pData, cData] = await Promise.all([
        api.get('/products', { params: { my: true } }),
        api.get('/products/categories')
      ])
      setProducts(pData.products || pData || [])
      setCategories(cData.categories || cData || [])
    } catch { setProducts([]) }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const openCreate = () => { setEditing(null); form.resetFields(); setModal(true) }
  const openEdit = r => { setEditing(r); form.setFieldsValue({ ...r, is_active: !!r.is_active }); setModal(true) }

  const save = async vals => {
    try {
      if (editing) {
        await api.put(`/products/${editing.id}`, vals)
        message.success('Товар обновлён')
      } else {
        await api.post('/products', vals)
        message.success('Товар добавлен — ожидает модерации')
      }
      setModal(false); load()
    } catch (e) { message.error(e.message || 'Ошибка') }
  }

  const del = async id => {
    try { await api.delete(`/products/${id}`); message.success('Удалено'); load() }
    catch { message.error('Ошибка') }
  }

  const columns = [
    { title: '№', dataIndex: 'id', width: 60, render: v => <Text style={{ color: '#4a9fd4' }}>#{v}</Text> },
    { title: 'Название', dataIndex: 'name', render: v => <Text style={{ color: '#cdd6e0', fontWeight: 600 }}>{v}</Text> },
    { title: 'Категория', dataIndex: 'category_name', render: v => v || '—' },
    { title: 'Цена', dataIndex: 'price', render: v => <Text style={{ color: '#4caf87' }}>{Number(v).toLocaleString('ru-RU')} ₽</Text> },
    { title: 'Остаток', dataIndex: 'stock', width: 90, render: v => <Text style={{ color: v > 0 ? '#cdd6e0' : '#e05252' }}>{v}</Text> },
    {
      title: 'Модерация', dataIndex: 'is_moderated', width: 130,
      render: v => v
        ? <Tag color="#4caf87" icon={<CheckCircleOutlined />} style={{ borderRadius: 6 }}>Одобрен</Tag>
        : <Tag color="#f0b429" icon={<ClockCircleOutlined />} style={{ borderRadius: 6 }}>На проверке</Tag>
    },
    {
      title: 'Активен', dataIndex: 'is_active', width: 90,
      render: v => <Switch checked={!!v} size="small" disabled />
    },
    {
      title: '', width: 90,
      render: (_, r) => (
        <Space>
          <Button type="text" icon={<EditOutlined />} onClick={() => openEdit(r)} style={{ color: '#4a9fd4' }} />
          <Popconfirm title="Удалить товар?" onConfirm={() => del(r.id)} okButtonProps={{ danger: true }}>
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
          МОИ ТОВАРЫ
        </Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}
          style={{ background: '#1e6fa8', borderColor: '#1e6fa8', borderRadius: 8 }}>
          Добавить товар
        </Button>
      </div>

      <Table dataSource={products} columns={columns} rowKey="id" loading={loading}
        pagination={{ pageSize: 15 }} style={{ background: '#0c1320' }} />

      <Modal title={editing ? 'Редактировать товар' : 'Новый товар'}
        open={modal} onCancel={() => setModal(false)} onOk={() => form.submit()}
        okText="Сохранить" okButtonProps={{ style: { background: '#1e6fa8', borderColor: '#1e6fa8' } }}
        width={600}>
        <Form form={form} layout="vertical" onFinish={save}>
          <Form.Item name="name" label="Название" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="Описание">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="category_id" label="Категория">
            <Select options={categories.map(c => ({ value: c.id, label: c.name }))} allowClear />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="price" label="Цена (₽)" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} min={0} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="stock" label="Остаток" initialValue={0}>
                <InputNumber style={{ width: '100%' }} min={0} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="is_active" label="Активен" valuePropName="checked" initialValue={true}>
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
