import { useState, useEffect } from 'react'
import { Calendar, Clock, Users, AlertCircle, CheckCircle2 } from 'lucide-react'
import { format, isBefore, isAfter, parseISO, isEqual } from 'date-fns'
import { supabase } from './supabaseClient'
import './App.css'

function App() {
  const [meetings, setMeetings] = useState([])
  const [loading, setLoading] = useState(true)
  
  const [title, setTitle] = useState('')
  const [participantsStr, setParticipantsStr] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetchMeetings()
  }, [])

  const fetchMeetings = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('meetings')
        .select('*')
        .order('start_time', { ascending: true })
      
      if (error) throw error
      setMeetings(data || [])
    } catch (err) {
      console.error('Error fetching meetings:', err)
      setError('Не удалось загрузить встречи. Проверьте подключение к Supabase.')
    } finally {
      setLoading(false)
    }
  }

  const checkOverlap = (newStart, newEnd, newParticipants) => {
    for (const meeting of meetings) {
      const existingStart = parseISO(meeting.start_time)
      const existingEnd = parseISO(meeting.end_time)
      
      // Check time overlap
      // Two intervals overlap if: A.start < B.end AND B.start < A.end
      const timeOverlaps = isBefore(newStart, existingEnd) && isBefore(existingStart, newEnd)
      
      if (timeOverlaps) {
        // Check participant overlap
        const existingParticipants = meeting.participants || []
        const overlappingParticipant = newParticipants.find(p => 
          existingParticipants.some(ep => ep.toLowerCase() === p.toLowerCase())
        )
        
        if (overlappingParticipant) {
          return `Участник "${overlappingParticipant}" уже занят в это время (встреча: "${meeting.title}").`
        }
      }
    }
    return null
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    
    if (!title || !participantsStr || !startTime || !endTime) {
      setError('Пожалуйста, заполните все поля')
      return
    }

    const start = new Date(startTime)
    const end = new Date(endTime)

    if (!isBefore(start, end)) {
      setError('Время начала должно быть раньше времени окончания')
      return
    }
    
    const participants = participantsStr.split(',').map(p => p.trim()).filter(p => p)
    
    if (participants.length < 2) {
      setError('Укажите как минимум двух участников (через запятую)')
      return
    }

    const overlapError = checkOverlap(start, end, participants)
    if (overlapError) {
      setError(overlapError)
      return
    }

    try {
      setSubmitting(true)
      const { data, error: insertError } = await supabase
        .from('meetings')
        .insert([
          {
            title,
            participants,
            start_time: start.toISOString(),
            end_time: end.toISOString()
          }
        ])
        .select()

      if (insertError) throw insertError

      setSuccess('Встреча успешно добавлена!')
      setTitle('')
      setParticipantsStr('')
      setStartTime('')
      setEndTime('')
      
      // Update local state
      if (data && data[0]) {
        setMeetings(prev => [...prev, data[0]].sort((a, b) => 
          new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
        ))
      } else {
        fetchMeetings()
      }
      
      setTimeout(() => setSuccess(null), 3000)
    } catch (err) {
      console.error('Error adding meeting:', err)
      setError('Ошибка при сохранении встречи: ' + err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <div className="bubbles">
        {[...Array(12)].map((_, i) => <div key={i} className="bubble"></div>)}
      </div>
      <div className="app-container">
      <header>
        <h1>SyncSpace</h1>
        <p className="subtitle">Календарь встреч команды</p>
      </header>

      <main className="main-content">
        <section className="glass-panel">
          <h2 style={{ marginBottom: '1.5rem', fontSize: '1.25rem' }}>Запланировать встречу</h2>
          
          {error && (
            <div className="error-message">
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          )}
          
          {success && (
            <div className="success-message">
              <CheckCircle2 size={20} />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Тема встречи</label>
              <input 
                type="text" 
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Например: Синхронизация по дизайну"
              />
            </div>
            
            <div className="form-group">
              <label>Участники (через запятую)</label>
              <input 
                type="text" 
                value={participantsStr}
                onChange={e => setParticipantsStr(e.target.value)}
                placeholder="Иван, Анна, Мария"
              />
            </div>
            
            <div className="form-group">
              <label>Начало</label>
              <input 
                type="datetime-local" 
                value={startTime}
                onChange={e => setStartTime(e.target.value)}
              />
            </div>
            
            <div className="form-group">
              <label>Окончание</label>
              <input 
                type="datetime-local" 
                value={endTime}
                onChange={e => setEndTime(e.target.value)}
              />
            </div>
            
            <button type="submit" disabled={submitting}>
              {submitting ? 'Сохранение...' : 'Забронировать'}
            </button>
          </form>
        </section>

        <section className="glass-panel">
          <h2 style={{ marginBottom: '1.5rem', fontSize: '1.25rem' }}>Предстоящие встречи</h2>
          
          {loading ? (
            <div className="empty-state">
              <p>Загрузка расписания...</p>
            </div>
          ) : meetings.length === 0 ? (
            <div className="empty-state">
              <Calendar size={48} />
              <p>Пока нет запланированных встреч</p>
            </div>
          ) : (
            <div className="meeting-list">
              {meetings.map(meeting => (
                <div key={meeting.id} className="meeting-card">
                  <div className="meeting-title">{meeting.title}</div>
                  
                  <div className="meeting-meta">
                    <div>
                      <Clock size={16} />
                      {format(parseISO(meeting.start_time), 'dd.MM.yyyy HH:mm')} - {format(parseISO(meeting.end_time), 'HH:mm')}
                    </div>
                  </div>
                  
                  <div className="meeting-meta" style={{ marginTop: '0.75rem' }}>
                    <div>
                      <Users size={16} />
                      <div>
                        {meeting.participants.map((p, i) => (
                          <span key={i} className="participants-tag">{p}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
    </>
  )
}

export default App
