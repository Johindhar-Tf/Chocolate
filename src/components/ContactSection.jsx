import { useState } from 'react'

export default function ContactSection() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)

  function handleSubmit(e) {
    e.preventDefault()
    if (email.trim()) setSent(true)
  }

  return (
    <section
      id="contact"
      style={{
        background: '#000',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '3rem',
      }}
    >
      <p style={{
        fontFamily: 'var(--font-display)',
        fontSize: '0.7rem',
        letterSpacing: '0.22em',
        textTransform: 'uppercase',
        color: 'rgba(255,255,255,0.30)',
      }}>
        Contact
      </p>

      <h2 style={{
        fontFamily: 'var(--font-display)',
        fontWeight: 700,
        fontSize: 'clamp(3.5rem, 8vw, 8rem)',
        lineHeight: 0.9,
        letterSpacing: '-0.03em',
        color: '#fff',
        textAlign: 'center',
      }}>
        Reach Out.
      </h2>

      <p style={{
        fontFamily: 'var(--font-body)',
        fontWeight: 300,
        fontSize: '1rem',
        color: 'rgba(255,255,255,0.38)',
        textAlign: 'center',
        maxWidth: '36ch',
        lineHeight: 1.65,
      }}>
        Have a project in mind? We'd love to hear about it.
        Drop your email and we'll be in touch.
      </p>

      {sent ? (
        <p style={{
          fontFamily: 'var(--font-display)',
          fontSize: '0.85rem',
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
          color: '#fff',
          opacity: 0.6,
        }}>
          Message received —
        </p>
      ) : (
        <form
          onSubmit={handleSubmit}
          style={{ display: 'flex', gap: 0, width: '100%', maxWidth: '460px' }}
        >
          <input
            type="email"
            placeholder="your@email.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            style={{
              flex: 1,
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.18)',
              borderRight: 'none',
              color: '#fff',
              fontFamily: 'var(--font-body)',
              fontWeight: 300,
              fontSize: '0.92rem',
              padding: '1rem 1.4rem',
              outline: 'none',
              letterSpacing: '0.02em',
            }}
            onFocus={e  => (e.target.style.borderColor = 'rgba(255,255,255,0.55)')}
            onBlur={e   => (e.target.style.borderColor = 'rgba(255,255,255,0.18)')}
          />
          <button
            type="submit"
            style={{
              background: '#fff',
              border: '1px solid #fff',
              color: '#000',
              fontFamily: 'var(--font-display)',
              fontWeight: 600,
              fontSize: '0.78rem',
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              padding: '1rem 1.8rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'background 0.2s, color 0.2s',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = '#000'; e.currentTarget.style.color = '#fff' }}
            onMouseLeave={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.color = '#000' }}
          >
            Send
          </button>
        </form>
      )}
    </section>
  )
}
