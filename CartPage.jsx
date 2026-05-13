import React, { useEffect, useState } from 'react'
import { Table, Button, Typography, Space, Form, Input, Switch, message, Card, Divider, Empty, Modal, Spin } from 'antd'
import { DeleteOutlined, ShoppingOutlined, SafetyCertificateOutlined, GiftOutlined } from '@ant-design/icons'
import api from '../../utils/api'
import { useNavigate } from 'react-router-dom'

const { Title, Text } = Typography

export default function CartPage() {
  const [items, setItems] = useState([])
  const [paySettings, setPaySettings] = useState(null)
  const [loading, setLoading] = useState(false)
  const [ordering, setOrdering] = useState(false)
  const [promoCode, setPromoCode] = useState('')
  const [promoDiscount, setPromoDiscount] = useState(null)
  const [promoChecking, setPromoChecking] = useState(false)
  const [gExec, setGExec] = useState(false)
  const [gDel, setGDel] = useState(false)
  const [payModal, setPayModal] = useState(false)
  const [createdOrderId, setCreatedOrderId] = useState(null)
  const navigate = useNavigate()

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/cart')
      setItems(data.items || [])
      setPaySettings(data.payment_settings || null)
    } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const removeItem = async (id) => {
    try { await api.delete(`/cart/${id}`); load() }
    catch { message.error('Ошибка удаления') }
  }

  const checkPromo = async () => {
    if (!promoCode.trim()) return
    setPromoChecking(true)
    try {
      const { data } = await api.post('/cart/promo', { code: promoCode })
      setPromoDiscount(data)
      message.success(`Промокод применён: -${data.discount}${data.type === 'percent' ? '%' : ' ₽'}`)
    } catch (e) {
      setPromoDiscount(null)
      message.error(e.response?.data?.error || 'Промокод не найден')
    } finally { setPromoChecking(false) }
  }

  const gExecPct = parseFloat(paySettings?.guarantee_executor_percent || 5)
  const gDelPct  = parseFloat(paySettings?.guarantee_delivery_percent || 3)

  const rawTotal = items.reduce((s, i) => s + (i.display_price || i.price || 0) * (i.quantity || 1), 0)
  let discount = 0
  if (promoDiscount) {
    discount = promoDiscount.type === 'percent' ? rawTotal * (promoDiscount.discount / 100) : promoDiscount.discount
  }
  let finalTotal = rawTotal - discount
  if (gExec) finalTotal += finalTotal * (gExecPct / 100)
  if (gDel)  finalTotal += finalTotal * (gDelPct / 100)

  const placeOrder = async () => {
    if (!items.length) { message.error('Корзина пуста'); return }
    setOrdering(true)
    try {
      const { data } = await api.post('/orders', {
        promo_code: promoDiscount ? promoCode : undefined,
        guarantee_executor: gExec,
        guarantee_delivery: gDel,
      })
      setCreatedOrderId(data.order_id)
      setPayModal(true)
      load()
    } catch (e) {
      message.error(e.response?.data?.error || 'Ошибка оформления заказа')
    } finally { setOrdering(false) }
  }

  const confirmPaid = async () => {
    message.success('Заявка на проверку оплаты отправлена администратору!')
    setPayModal(false)
    navigate('/orders')
  }

  const columns = [
    {
      title: 'Товар', key: 'name',
      render: r => (
        <div>
          <Text style={{ color: '#cdd6e0', fontWeight: 600 }}>{r.product_name || '—'}</Text>
          {r.executor_name && <div style={{ color: '#6b8aaa', fontSize: 11 }}>Исполнитель: {r.executor_name}</div>}
          {r.height && <div style={{ color: '#6b8aaa', fontSize: 11 }}>Высота: {r.height} мм</div>}
        </div>
      )
    },
    { title: 'Кол-во', dataIndex: 'quantity', width: 70, render: v => <Text style={{ color: '#cdd6e0' }}>{v}</Text> },
    {
      title: 'Цена', key: 'price', width: 120,
      render: r => <Text style={{ color: '#7bc8a4', fontFamily: 'Bebas Neue', fontSize: 17, letterSpacing: 1 }}>
        {Number(r.display_price || r.price || 0).toLocaleString()} ₽
      </Text>
    },
    {
      title: '', key: 'del', width: 44,
      render: r => <Button danger size="small" icon={<DeleteOutlined />} onClick={() => removeItem(r.id)} />
    }
  ]

  return (
    <div style={{ maxWidth: 820, margin: '0 auto' }}>
      <Title level={2} style={{ fontFamily: 'Bebas Neue', color: '#fff', letterSpacing: 3, marginBottom: 24 }}>КОРЗИНА</Title>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}><Spin size="large" /></div>
      ) : items.length === 0 ? (
        <Card style={{ background: '#0c1320', border: '1px solid #1a2535', borderRadius: 10 }}>
          <Empty description={<Text style={{ color: '#6b8aaa' }}>Корзина пуста</Text>}>
            <Button type="primary" icon={<ShoppingOutlined />} onClick={() => navigate('/catalog')}>Перейти в каталог</Button>
          </Empty>
        </Card>
      ) : (
        <>
          {/* Список товаров */}
          <Card style={{ background: '#0c1320', border: '1px solid #1a2535', borderRadius: 10, marginBottom: 16 }}>
            <Table dataSource={items} rowKey="id" columns={columns} pagination={false} loading={loading}
              style={{ background: 'transparent' }} />
          </Card>

          {/* Гарантии */}
          <Card style={{ background: '#0c1320', border: '1px solid #1a2535', borderRadius: 10, marginBottom: 16 }}
            title={<Text style={{ color: '#cdd6e0', fontFamily: 'Bebas Neue', letterSpacing: 2, fontSize: 15 }}>🛡️ ГАРАНТИИ</Text>}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <Text style={{ color: '#cdd6e0' }}>Гарантия исполнителя</Text>
                  <Text style={{ color: '#6b8aaa', fontSize: 11, display: 'block' }}>+{gExecPct}% к стоимости</Text>
                </div>
                <Switch checked={gExec} onChange={setGExec} style={{ background: gExec ? '#1e6fa8' : undefined }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <Text style={{ color: '#cdd6e0' }}>Гарантия доставки</Text>
                  <Text style={{ color: '#6b8aaa', fontSize: 11, display: 'block' }}>+{gDelPct}% к стоимости</Text>
                </div>
                <Switch checked={gDel} onChange={setGDel} style={{ background: gDel ? '#1e6fa8' : undefined }} />
              </div>
            </div>
          </Card>

          {/* Промокод + Итог + Оплата */}
          <Card style={{ background: '#0c1320', border: '1px solid #1a2535', borderRadius: 10 }}
            title={<Text style={{ color: '#cdd6e0', fontFamily: 'Bebas Neue', letterSpacing: 2, fontSize: 15 }}>💳 ОПЛАТА</Text>}>
            {/* Промокод */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
              <Input placeholder="Промокод..." value={promoCode} onChange={e => setPromoCode(e.target.value)}
                onPressEnter={checkPromo}
                prefix={<GiftOutlined style={{ color: promoDiscount ? '#7bc8a4' : '#4a6070' }} />}
                style={{ flex: 1 }} allowClear onClear={() => { setPromoDiscount(null); setPromoCode('') }} />
              <Button loading={promoChecking} onClick={checkPromo} style={{ borderColor: '#1e6fa8', color: '#4a9fd4' }}>Применить</Button>
            </div>

            {/* Расчёт */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Text style={{ color: '#8899aa' }}>Исходная сумма:</Text>
                <Text style={{ color: '#cdd6e0' }}>{rawTotal.toLocaleString()} ₽</Text>
              </div>
              {discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text style={{ color: '#7bc8a4' }}>Скидка по промокоду:</Text>
                  <Text style={{ color: '#7bc8a4' }}>−{Math.round(discount).toLocaleString()} ₽</Text>
                </div>
              )}
              {gExec && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text style={{ color: '#f0b429' }}>Гарантия исполнителя (+{gExecPct}%):</Text>
                  <Text style={{ color: '#f0b429' }}>+{Math.round((rawTotal - discount) * gExecPct / 100).toLocaleString()} ₽</Text>
                </div>
              )}
              {gDel && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text style={{ color: '#f0b429' }}>Гарантия доставки (+{gDelPct}%):</Text>
                  <Text style={{ color: '#f0b429' }}>+{Math.round((rawTotal - discount) * gDelPct / 100).toLocaleString()} ₽</Text>
                </div>
              )}
              <Divider style={{ borderColor: '#1a2535', margin: '8px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: '#fff', fontWeight: 700, fontSize: 16 }}>Итого к оплате:</Text>
                <Text style={{ color: '#7bc8a4', fontFamily: 'Bebas Neue', fontSize: 28, letterSpacing: 2 }}>
                  {Math.round(finalTotal).toLocaleString()} ₽
                </Text>
              </div>
            </div>

            <Button type="primary" size="large" block icon={<ShoppingOutlined />}
              loading={ordering} onClick={placeOrder}
              style={{ background: 'linear-gradient(135deg,#1e6fa8,#0d4f7a)', borderColor: '#1e6fa8', height: 48, fontSize: 16, fontFamily: 'Bebas Neue', letterSpacing: 2 }}>
              ОПЛАТИТЬ {Math.round(finalTotal).toLocaleString()} ₽
            </Button>
          </Card>
        </>
      )}

      {/* Модал реквизитов */}
      <Modal
        open={payModal}
        title={<span style={{ fontFamily: 'Bebas Neue', letterSpacing: 2, fontSize: 18 }}>💳 РЕКВИЗИТЫ ДЛЯ ОПЛАТЫ</span>}
        footer={null}
        onCancel={() => setPayModal(false)}
        centered
      >
        <div style={{ textAlign: 'center', padding: '10px 0 20px' }}>
          {paySettings?.payment_text && (
            <div style={{ background: '#0a1628', border: '1px solid #1a2535', borderRadius: 10, padding: '16px 20px', marginBottom: 20, textAlign: 'left' }}>
              <Text style={{ color: '#cdd6e0', whiteSpace: 'pre-line', fontSize: 13 }}>{paySettings.payment_text}</Text>
            </div>
          )}
          {paySettings?.qr_code_url && (
            <img src={paySettings.qr_code_url} alt="QR код оплаты" style={{ maxWidth: 200, borderRadius: 10, marginBottom: 20 }} />
          )}
          {!paySettings?.payment_text && !paySettings?.qr_code_url && (
            <div style={{ color: '#6b8aaa', marginBottom: 20 }}>
              Реквизиты уточните у администратора.
            </div>
          )}
          <Text style={{ color: '#8899aa', fontSize: 12, display: 'block', marginBottom: 20 }}>
            Заказ #{createdOrderId} создан со статусом «Ожидает оплаты»
          </Text>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <Button type="primary" size="large" icon={<SafetyCertificateOutlined />} onClick={confirmPaid}
              style={{ background: '#1e6fa8', borderColor: '#1e6fa8', fontFamily: 'Bebas Neue', letterSpacing: 1 }}>
              ОПЛАЧЕНО
            </Button>
            <Button size="large" onClick={() => setPayModal(false)}>Отмена</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}