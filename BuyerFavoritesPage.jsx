import React, { useEffect, useState } from 'react'
import { Row, Col, Card, Button, Typography, Empty, Tag, Popconfirm, message } from 'antd'
import { HeartFilled, ShoppingCartOutlined, DeleteOutlined } from '@ant-design/icons'
import api from '../../utils/api'

const { Title, Text } = Typography

export default function BuyerFavoritesPage() {
  const [favorites, setFavorites] = useState([])
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/products/favorites')
      setFavorites(data.favorites || data || [])
    } catch { setFavorites([]) }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const remove = async id => {
    try { await api.delete(`/products/favorites/${id}`); message.success('Удалено из избранного'); load() }
    catch { message.error('Ошибка') }
  }

  const addToCart = async item => {
    try {
      await api.post('/cart', { product_id: item.product_id, quantity: 1, item_type: 'product' })
      message.success('Добавлено в корзину')
    } catch { message.error('Ошибка') }
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <HeartFilled style={{ color: '#e05252', fontSize: 22 }} />
        <Title level={4} style={{ color: '#cdd6e0', margin: 0, fontFamily: "'Bebas Neue', serif", letterSpacing: 2, fontSize: 24 }}>
          ИЗБРАННОЕ
        </Title>
        <Text style={{ color: '#6b8aaa' }}>({favorites.length} позиций)</Text>
      </div>

      {favorites.length === 0 && !loading ? (
        <Empty description={<Text style={{ color: '#4a6070' }}>Нет избранных товаров</Text>}
          image={Empty.PRESENTED_IMAGE_SIMPLE} style={{ padding: '60px 0' }} />
      ) : (
        <Row gutter={[16, 16]}>
          {favorites.map(fav => (
            <Col xs={24} sm={12} md={8} lg={6} key={fav.id}>
              <Card
                style={{ background: '#0a0f18', border: '1px solid #1a2535', borderRadius: 12, height: '100%' }}
                bodyStyle={{ padding: 16, display: 'flex', flexDirection: 'column', height: '100%' }}
                cover={
                  <div style={{ height: 160, background: '#142030', borderRadius: '12px 12px 0 0',
                    display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: '#2a4060', fontSize: 32 }}>📦</Text>
                  </div>
                }
              >
                <Text style={{ color: '#cdd6e0', fontWeight: 600, marginBottom: 6, display: 'block' }}>{fav.product_name || fav.name}</Text>
                <Text style={{ color: '#4caf87', fontWeight: 700, fontSize: 16, marginBottom: 12, display: 'block' }}>
                  {Number(fav.price || 0).toLocaleString('ru-RU')} ₽
                </Text>
                <div style={{ marginTop: 'auto', display: 'flex', gap: 8 }}>
                  <Button type="primary" icon={<ShoppingCartOutlined />} size="small" onClick={() => addToCart(fav)}
                    style={{ flex: 1, background: '#1e6fa8', borderColor: '#1e6fa8', borderRadius: 6 }}>
                    В корзину
                  </Button>
                  <Popconfirm title="Убрать из избранного?" onConfirm={() => remove(fav.id)}>
                    <Button size="small" icon={<DeleteOutlined />} danger style={{ borderRadius: 6 }} />
                  </Popconfirm>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </div>
  )
}
