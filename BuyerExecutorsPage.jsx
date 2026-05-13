import React, { useEffect, useState } from 'react'
import { Row, Col, Card, Typography, Avatar, Tag, Button, Input, Empty, Spin, message, Modal, Divider, Select } from 'antd'
import { MessageOutlined, StarFilled, EyeOutlined, StopOutlined, CalendarOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import api from '../../utils/api'
import dayjs from 'dayjs'

const { Title, Text } = Typography

const SERVICE_LABELS = [
  { key: 'has_print',     label: '🖨 Печать',         color: '#3b82f6' },
  { key: 'has_paint',     label: '🎨 Покраска',       color: '#a855f7' },
  { key: 'has_modeling',  label: '🔳 Моделирование', color: '#ec4899' },
  { key: 'has_equipment', label: '⚙️ Аренда обор.',  color: '#f97316' },
  { key: 'only_complex',  label: '🔗 Комплекс',       color: '#ef4444' },
]

export default function BuyerExecutorsPage() {
  const [executors, setExecutors] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [serviceFilter, setServiceFilter] = useState([])
  const [detailEx, setDetailEx] = useState(null)
  const [portfolio, setPortfolio] = useState([])
  const [portfolioLoading, setPortfolioLoading] = useState(false)
  const [showPortfolio, setShowPortfolio] = useState(false)
  const [blacklistLoading, setBlacklistLoading] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    ;(async () => {
      setLoading(true)
      try {
        const { data } = await api.get('/users/executors')
        setExecutors(data.executors || data || [])
      } catch { setExecutors([]) }
      setLoading(false)
    })()
  }, [])

  const filtered = executors.filter(ex => {
    const matchSearch = !search ||
      (ex.username || ex.full_name || '').toLowerCase().includes(search.toLowerCase())
    const matchService = serviceFilter.length === 0 ||
      serviceFilter.every(k => ex[k])
    return matchSearch && matchService
  })

  const handleWriteToExecutor = async (executor, e) => {
    e?.stopPropagation()
    try {
      const { data } = await api.post('/chats', { target_user_id: executor.id, type: 'direct' })
      const chatId = data?.chat_id || data?.id
      navigate(chatId ? `/chats/${chatId}` : '/chats')
    } catch {
      message.info('Переход в чаты...')
      navigate('/chats')
    }
  }

  const openDetail = (ex) => {
    setDetailEx(ex)
    setShowPortfolio(false)
    setPortfolio([])
  }

  const loadPortfolio = async (executorId) => {
    setPortfolioLoading(true)
    try {
      const { data } = await api.get(`/executor/portfolio/${executorId}`)
      setPortfolio(data.portfolio || data || [])
      setShowPortfolio(true)
    } catch { message.error('Не удалось загрузить портфолио') }
    setPortfolioLoading(false)
  }

  const addToBlacklist = async (executorId, e) => {
    e?.stopPropagation()
    setBlacklistLoading(true)
    try {
      await api.post('/users/me/blacklist', { blocked_user_id: executorId })
      message.success('Исполнитель добавлен в чёрный список')
      setDetailEx(null)
      setExecutors(prev => prev.filter(e => e.id !== executorId))
    } catch (err) { message.error(err.response?.data?.error || 'Ошибка') }
    setBlacklistLoading(false)
  }

  return (
    <div>
      <Title level={4} style={{ color: '#cdd6e0', marginBottom: 20, fontFamily: "'Bebas Neue', serif", letterSpacing: 2, fontSize: 24 }}>
        КАТАЛОГ ИСПОЛНИТЕЛЕЙ
      </Title>

      {/* Фильтры */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <Input.Search placeholder="Поиск по никнейму..." value={search}
          onChange={e => setSearch(e.target.value)} style={{ width: 240 }} allowClear />
        <Select
          mode="multiple" placeholder="Фильтр по услугам"
          style={{ minWidth: 220 }} value={serviceFilter} onChange={setServiceFilter}
          allowClear maxTagCount={2}
          options={SERVICE_LABELS.map(s => ({ value: s.key, label: s.label }))}
        />
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}><Spin size="large" /></div>
      ) : filtered.length === 0 ? (
        <Empty description={<Text style={{ color: '#4a6070' }}>Исполнители не найдены</Text>}
          image={Empty.PRESENTED_IMAGE_SIMPLE} style={{ padding: '60px 0' }} />
      ) : (
        <Row gutter={[16, 16]}>
          {filtered.map(ex => (
            <Col xs={24} sm={12} md={8} lg={6} key={ex.id}>
              <Card
                style={{ background: '#0a0f18', border: '1px solid #1a2535', borderRadius: 14, height: '100%' }}
                bodyStyle={{ padding: 18 }}
                hoverable
              >
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                  <Avatar size={56} style={{ background: '#1e6fa833', color: '#4a9fd4', fontSize: 22, fontWeight: 700, marginBottom: 10 }}>
                    {(ex.username || ex.full_name || 'E')[0].toUpperCase()}
                  </Avatar>

                  <Text style={{ color: '#cdd6e0', fontWeight: 700, fontSize: 14, marginBottom: 2, display: 'block' }}>
                    {ex.username || ex.full_name || '—'}
                  </Text>
                  <Text style={{ color: '#4a6070', fontSize: 11, marginBottom: 8, display: 'block' }}>
                    <CalendarOutlined style={{ marginRight: 4 }} />
                    Рег. {ex.created_at ? dayjs(ex.created_at).format('DD.MM.YYYY') : '—'}
                  </Text>

                  {/* Сервисные метки */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center', marginBottom: 10 }}>
                    {SERVICE_LABELS.map(s =>
                      ex[s.key] ? (
                        <Tag key={s.key} style={{ borderRadius: 20, background: `${s.color}22`, borderColor: `${s.color}44`, color: s.color, fontSize: 10, padding: '1px 7px', margin: 0 }}>
                          {s.label}
                        </Tag>
                      ) : null
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 12 }}>
                    <StarFilled style={{ color: '#f0b429', fontSize: 12 }} />
                    <Text style={{ color: '#f0b429', fontWeight: 700, fontSize: 13 }}>{Number(ex.rating || 0).toFixed(1)}</Text>
                    <Text style={{ color: '#4a6070', fontSize: 11 }}>({ex.reviews_count || 0} отз.)</Text>
                  </div>

                  <div style={{ display: 'flex', gap: 6, width: '100%' }}>
                    <Button size="small" icon={<EyeOutlined />}
                      style={{ flex: 1, borderColor: '#1a2535', color: '#8899aa', background: 'transparent' }}
                      onClick={() => openDetail(ex)}>
                      Подробнее
                    </Button>
                    <Button type="primary" size="small" icon={<MessageOutlined />}
                      style={{ flex: 1, background: '#1e6fa8', borderColor: '#1e6fa8' }}
                      onClick={(e) => handleWriteToExecutor(ex, e)}>
                      Написать
                    </Button>
                  </div>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {/* Модал детальной карточки исполнителя */}
      <Modal
        open={!!detailEx}
        onCancel={() => { setDetailEx(null); setShowPortfolio(false); setPortfolio([]) }}
        footer={null}
        width={600}
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Avatar size={40} style={{ background: '#1e6fa833', color: '#4a9fd4', fontWeight: 700 }}>
              {(detailEx?.username || 'E')[0]?.toUpperCase()}
            </Avatar>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{detailEx?.username}</div>
              <div style={{ color: '#6b8aaa', fontSize: 11, fontWeight: 400 }}>ID #{detailEx?.id}</div>
            </div>
          </div>
        }
      >
        {detailEx && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Услуги */}
            <div>
              <Text style={{ color: '#8899aa', fontSize: 12, display: 'block', marginBottom: 6 }}>Оказываемые услуги:</Text>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {SERVICE_LABELS.map(s =>
                  detailEx[s.key] ? (
                    <Tag key={s.key} style={{ borderRadius: 20, background: `${s.color}22`, borderColor: `${s.color}44`, color: s.color, fontSize: 11 }}>
                      {s.label}
                    </Tag>
                  ) : null
                )}
                {SERVICE_LABELS.every(s => !detailEx[s.key]) && (
                  <Text style={{ color: '#4a6070', fontSize: 12 }}>Не указано</Text>
                )}
              </div>
            </div>

            {/* Описание */}
            {detailEx.description && (
              <div>
                <Text style={{ color: '#8899aa', fontSize: 12, display: 'block', marginBottom: 4 }}>Описание:</Text>
                <div style={{ background: '#0a1628', borderRadius: 8, padding: '10px 14px' }}>
                  <Text style={{ color: '#cdd6e0', fontSize: 13 }}>{detailEx.description}</Text>
                </div>
              </div>
            )}

            {/* Цены + время */}
            <div style={{ display: 'flex', gap: 16 }}>
              {(detailEx.price_from || detailEx.price_to) && (
                <div style={{ flex: 1, background: '#0a1628', borderRadius: 8, padding: '10px 14px' }}>
                  <Text style={{ color: '#8899aa', fontSize: 11 }}>Цена</Text>
                  <div style={{ color: '#7bc8a4', fontFamily: 'Bebas Neue', fontSize: 18 }}>
                    {detailEx.price_from ? `от ${Number(detailEx.price_from).toLocaleString()} ₽` : ''}
                    {detailEx.price_to ? ` до ${Number(detailEx.price_to).toLocaleString()} ₽` : ''}
                  </div>
                </div>
              )}
              {(detailEx.time_from || detailEx.time_to) && (
                <div style={{ flex: 1, background: '#0a1628', borderRadius: 8, padding: '10px 14px' }}>
                  <Text style={{ color: '#8899aa', fontSize: 11 }}>Срок</Text>
                  <div style={{ color: '#4a9fd4', fontFamily: 'Bebas Neue', fontSize: 18 }}>
                    {detailEx.time_from ? `от ${detailEx.time_from} д.` : ''}
                    {detailEx.time_to ? ` до ${detailEx.time_to} д.` : ''}
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
              <Text style={{ color: '#8899aa', fontSize: 12 }}>На платформе с:</Text>
              <Text style={{ color: '#cdd6e0', fontSize: 12 }}>{detailEx.created_at ? dayjs(detailEx.created_at).format('DD.MM.YYYY') : '—'}</Text>
            </div>

            <Divider style={{ borderColor: '#1a2535', margin: '0' }} />

            {/* Портфолио */}
            <Button loading={portfolioLoading}
              style={{ borderColor: '#a78bfa', color: '#a78bfa', background: 'rgba(167,139,250,0.08)' }}
              onClick={() => showPortfolio ? setShowPortfolio(false) : loadPortfolio(detailEx.id)}>
              {showPortfolio ? '▲ Скрыть портфолио' : '🖼️ Посмотреть портфолио'}
            </Button>

            {showPortfolio && (
              <div style={{ maxHeight: 320, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {portfolio.length === 0 ? (
                  <Text style={{ color: '#4a6070', fontSize: 12, textAlign: 'center', padding: '20px 0' }}>Портфолио пусто</Text>
                ) : portfolio.map(p => (
                  <div key={p.id} style={{ background: '#0a1628', borderRadius: 10, padding: '12px 14px', border: '1px solid #1a2535' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <Text style={{ color: '#cdd6e0', fontWeight: 600, fontSize: 13 }}>Заказ #{p.order_id}</Text>
                      {p.rating && (
                        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                          <StarFilled style={{ color: '#f0b429', fontSize: 11 }} />
                          <Text style={{ color: '#f0b429', fontWeight: 700, fontSize: 12 }}>{p.rating}/10</Text>
                        </div>
                      )}
                    </div>
                    {p.review_text && <Text style={{ color: '#8899aa', fontSize: 12 }}>{p.review_text}</Text>}
                    {p.photos_json && (() => {
                      try {
                        const photos = JSON.parse(p.photos_json || '[]')
                        return photos.length > 0 ? (
                          <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                            {photos.map((url, i) => (
                              <img key={i} src={url} alt="" style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 6 }} />
                            ))}
                          </div>
                        ) : null
                      } catch { return null }
                    })()}
                  </div>
                ))}
              </div>
            )}

            <Divider style={{ borderColor: '#1a2535', margin: '0' }} />

            <div style={{ display: 'flex', gap: 8 }}>
              <Button type="primary" icon={<MessageOutlined />}
                style={{ flex: 1, background: '#1e6fa8', borderColor: '#1e6fa8' }}
                onClick={() => handleWriteToExecutor(detailEx)}>
                Написать в чат
              </Button>
              <Button icon={<StopOutlined />} loading={blacklistLoading} danger
                style={{ flex: 1 }}
                onClick={(e) => addToBlacklist(detailEx.id, e)}>
                Чёрный список
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}