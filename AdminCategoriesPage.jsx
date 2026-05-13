import React, { useEffect, useState } from 'react'
import { Table, Button, Space, Typography, Modal, Form, Input, Switch, message, Popconfirm, Tag } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
import api from '../../utils/api'

const { Title, Text } = Typography

export default function AdminCategoriesPage() {
  const [cats, setCats] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form] = Form.useForm()

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/products/categories')
      setCats(data.categories || data || [])
    } catch { setCats([]) }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const openCreate = () => { setEditing(null); form.resetFields(); setModal(true) }
  const openEdit = r => { setEditing(r); form.setFieldsValue({ ...r, is_active: !!r.is_active }); setModal(true) }

  const save = async vals => {
    try {
      if (editing) {
        await api.put(`/products/categories/${editing.id}`, vals)
        message.success('Обновлено')
      } else {
        await api.post('/products/categories', vals)
        message.success('Создано')
      }
      setModal(false); load()
    } catch (e) { message.error(e.message || 'Ошибка') }
  }

  const del = async id => {
    try { await api.delete(`/products/categories/${id}`); message.success('Удалено'); load() }
    catch { message.error('Нельзя удалить категорию с товарами') }
  }

  const columns = [
    { title: '№', dataIndex: 'id', width: 60, render: v => <Text style={{ color: '#4a9fd4' }}>#{v}</Text> },
    { title: 'Название', dataIndex: 'name', render: v => <Text style={{ color: '#cdd6e0', fontWeight: 600 }}>{v}</Text> },
    { title: 'Slug', dataIndex: 'slug', render: v => <Tag style={{ borderRadius: 6, background: '#142030', borderColor: '#1a2535', color: '#8899aa' }}>{v}</Tag> },
    { title: 'Порядок', dataIndex: 'sort_order', width: 90 },
    { title: 'Активна', dataIndex: 'is_active', width: 90, render: v => <Switch checked={!!v} size="small" disabled /> },
    {
      title: '', width: 90,
      render: (_, r) => (
        <Space>
          <Button type="text" icon={<EditOutlined />} onClick={() => openEdit(r)} style={{ color: '#4a9fd4' }} />
          <Popconfirm title="Удалить категорию?" onConfirm={() => del(r.id)} okButtonProps={{ danger: true }}>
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
          КАТЕГОРИИ
        </Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}
          style={{ background: '#1e6fa8', borderColor: '#1e6fa8', borderRadius: 8 }}>
          Новая категория
        </Button>
      </div>

      <Table dataSource={cats} columns={columns} rowKey="id" loading={loading}
        pagination={{ pageSize: 20 }} style={{ background: '#0c1320' }} />

      <Modal title={editing ? 'Редактировать категорию' : 'Новая категория'}
        open={modal} onCancel={() => setModal(false)} onOk={() => form.submit()}
        okText="Сохранить" okButtonProps={{ style: { background: '#1e6fa8', borderColor: '#1e6fa8' } }}>
        <Form form={form} layout="vertical" onFinish={save}>
          <Form.Item name="name" label="Название" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="slug" label="Slug (URL-ключ)" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="sort_order" label="Порядок сортировки" initialValue={0}><Input type="number" /></Form.Item>
          <Form.Item name="is_active" label="Активна" valuePropName="checked" initialValue={true}><Switch /></Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
