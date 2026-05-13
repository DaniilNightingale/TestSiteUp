import React, { useEffect, useState } from 'react'
import { Row, Col, Card, Input, Select, Slider, Button, Tag, Typography, Space, Badge, Spin, Empty, message, Modal, Form, DatePicker, TimePicker } from 'antd'
import { ShoppingCartOutlined, HeartOutlined, EyeOutlined, SearchOutlined, CalendarOutlined } from '@ant-design/icons'
import api from '../../utils/api'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import dayjs from 'dayjs'

const { Title, Text } = Typography
const { Meta } = Card

export default function CatalogPage() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [filters, setFilters] = useState({ search: '', category_id: '', page: 1, limit: 16, min_price: '', max_price: '' })
  const [measureModal, setMeasureModal] = useState(false)
  const [measureProductId, setMeasureProductId] = useState(null)
  const [measureForm] = Form.useForm()

  const openMeasureModal = (productId = null) => {
    measureForm.resetFields()
    setMeasureProductId(productId)
    if (productId) measureForm.setFieldsValue({ product_id: productId })
    setMeasureModal(true)
  }
  const navigate = useNavigate()
  const { user } = useAuth()

  useEffect(() => {
    api.get('/products/categories/list').then(r => setCategories(r.data.categories || [])).catch(() => {})
  }, [])

  useEffect(() => {
    loadProducts()
  }, [filters.page, filters.category_id])

  const loadProducts = async () => {
    setLoading(true)
    try {
      const p = new URLSearchParams()
      Object.entries(filters).forEach(([k, v]) => v && p.set(k, v))
      const { data } = await api.get(`/products?${p}`)
      setProducts(data.products || [])
      setTotal(data.total || 0)
    } finally { setLoading(false) }
  }

  const addToCart = async (product) => {
    if (!user) { message.warning('Войдите в аккаунт'); return }
    try {
      await api.post('/cart', { product_id: product.id, item_type: 'product', quantity: 1 })
      message.success(`"${product.name}" добавлен в корзину`)
    } catch (e) { message.error(e.response?.data?.error || 'Ошибка') }
  }

  const addToFav = async (product) => {
    if (!user) { message.warning('Войдите в аккаунт'); return }
    try {
      await api.post('/cart/favorites', { product_id: product.id, item_type: 'product' })
      message.success('Добавлено в избранное')
    } catch { message.error('Ошибка') }
  }

  return (
    <div>
      <Title level={2} style={{ fontFamily: 'Bebas Neue', color: '#fff', letterSpacing: 3, marginBottom: 24 }}>
        КАТАЛОГ ТОВАРОВ
      </Title>

      {/* Filters */}
      <Card style={{ background: '#0c1320', border: '1px solid #1a2535', borderRadius: 10, marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <Title level={5} style={{ color: '#fff', margin: 0 }}>Фильтры</Title>
          <Button type="primary" icon={<CalendarOutlined />} onClick={() => openMeasureModal()}
            style={{ background: '#1e6fa8', borderColor: '#1e6fa8', borderRadius: 8 }}>
            📏 Подать заявку на замер
          </Button>
        </div>
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} md={8}>
            <Input
              prefix={<SearchOutlined />}
              placeholder="Поиск товаров..."
              value={filters.search}
              onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
              onPressEnter={loadProducts}
              allowClear
            />
          </Col>
          <Col xs={24} md={6}>
            <Select
              style={{ width: '100%' }}
              placeholder="Категория"
              value={filters.category_id || undefined}
              onChange={v => setFilters(f => ({ ...f, category_id: v || '', page: 1 }))}
              allowClear
              options={categories.map(c => ({ value: String(c.id), label: c.name }))}
            />
          </Col>
          <Col xs={12} md={4}>
            <Input placeholder="Цена от" value={filters.min_price} onChange={e => setFilters(f => ({ ...f, min_price: e.target.value }))} type="number" />
          </Col>
          <Col xs={12} md={4}>
            <Input placeholder="Цена до" value={filters.max_price} onChange={e => setFilters(f => ({ ...f, max_price: e.target.value }))} type="number" />
          </Col>
          <Col xs={24} md={2}>
            <Button type="primary" onClick={loadProducts} block>Найти</Button>
          </Col>
        </Row>
      </Card>

      {/* Stats */}
      <Text style={{ color: '#6b8aaa', fontSize: 12, marginBottom: 16, display: 'block' }}>
        Найдено товаров: {total}
      </Text>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}><Spin size="large" /></div>
      ) : products.length === 0 ? (
        <Empty description={<Text style={{ color: '#6b8aaa' }}>Товары не найдены</Text>} />
      ) : (
        <Row gutter={[16, 16]}>
          {products.map(p => (
            <Col xs={24} sm={12} md={8} lg={6} key={p.id}>
              <Card
                hoverable
                style={{ background: '#0c1320', border: '1px solid #1a2535', borderRadius: 10, overflow: 'hidden' }}
                cover={
                  <div
                    style={{ height: 180, background: '#111a27', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', overflow: 'hidden' }}
                    onClick={() => navigate(`/product/${p.id}`)}
                  >
                    {(() => {
                      try {
                        const imgs = JSON.parse(p.images_json || '[]')
                        return imgs[0]
                          ? <img src={imgs[0]} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          : <div style={{ color: '#2a3a4a', fontSize: 48 }}>📦</div>
                      } catch { return <div style={{ color: '#2a3a4a', fontSize: 48 }}>📦</div> }
                    })()}
                  </div>
                }
                actions={user?.role === 'buyer' ? [
                  <Button key="cart" type="text" icon={<ShoppingCartOutlined />} style={{ color: '#4a9fd4' }} onClick={() => addToCart(p)} />,
                  <Button key="fav" type="text" icon={<HeartOutlined />} style={{ color: '#9b59b6' }} onClick={() => addToFav(p)} />,
                  <Button key="view" type="text" icon={<EyeOutlined />} style={{ color: '#7bc8a4' }} onClick={() => navigate(`/product/${p.id}`)} />,
                ] : [
                  <Button key="view" type="text" icon={<EyeOutlined />} style={{ color: '#7bc8a4' }} onClick={() => navigate(`/product/${p.id}`)}>Подробнее</Button>
                ]}
              >
                <Meta
                  title={<Text style={{ color: '#cdd6e0', fontSize: 14, fontWeight: 500 }} ellipsis>{p.name}</Text>}
                  description={
                    <div>
                      <Tag color="blue" style={{ fontSize: 10 }}>{p.category_name || 'Без категории'}</Tag>
                      <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ color: '#7bc8a4', fontSize: 18, fontFamily: 'Bebas Neue', letterSpacing: 1 }}>
                          {Number(p.price).toLocaleString()} ₽
                        </Text>
                        {p.stock > 0
                          ? <Tag color="green" style={{ fontSize: 10 }}>В наличии: {p.stock}</Tag>
                          : <Tag color="red" style={{ fontSize: 10 }}>Нет</Tag>
                        }
                      </div>
                    </div>
                  }
                />
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {/* Pagination */}
      {total > filters.limit && (
        <div style={{ textAlign: 'center', marginTop: 24 }}>
          <Space>
            <Button disabled={filters.page === 1} onClick={() => setFilters(f => ({ ...f, page: f.page - 1 }))}>← Пред.</Button>
            <Text style={{ color: '#8899aa' }}>Стр. {filters.page} из {Math.ceil(total / filters.limit)}</Text>
            <Button disabled={filters.page >= Math.ceil(total / filters.limit)} onClick={() => setFilters(f => ({ ...f, page: f.page + 1 }))}>След. →</Button>
          </Space>
        </div>
      )}

      {/* Модал заявки на замер */}
      <Modal
        title="📏 Заявка на замер"
        open={measureModal}
        onCancel={() => setMeasureModal(false)}
        onOk={() => measureForm.submit()}
        okText="Отправить заявку"
        okButtonProps={{ style: { background: '#1e6fa8', borderColor: '#1e6fa8' } }}
      >
        <Form form={measureForm} layout="vertical" onFinish={async (vals) => {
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
            message.success('✅ Заявка отправлена!')
            setMeasureModal(false)
            measureForm.resetFields()
          } catch (e) {
            message.error(e.response?.data?.error || 'Ошибка')
          }
        }}>
          <Form.Item name="title" label="Название заявки">
            <Input placeholder="Например: Замер карниза" />
          </Form.Item>
          <Form.Item name="product_id" label={<span>ID товара <span style={{ color: '#6b8aaa', fontWeight: 400, fontSize: 11 }}>(необязательно)</span></span>}>
            <Input placeholder="Автозаполняется при отправке из карточки товара" type="number" min={1} />
          </Form.Item>
          <Form.Item name="address" label="Адрес объекта" rules={[{ required: true }]}
            extra={<span style={{ color: '#6b8aaa', fontSize: 11 }}>Город из профиля: <strong>{user?.city || 'не указан'}</strong></span>}>
            <Input placeholder="Улица, дом, квартира..." />
          </Form.Item>
          <div style={{ display: 'flex', gap: 10 }}>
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