import { useEffect, useState } from 'react'

const LINKS = [
  { id: 'works',   label: 'Works' },
  { id: 'about',   label: 'About Us' },
  { id: 'contact', label: 'Contact' },
]

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive]     = useState(null)

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 80)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Highlight active section via IntersectionObserver
  useEffect(() => {
    const sections = LINKS.map(l => document.getElementById(l.id)).filter(Boolean)
    const obs = new IntersectionObserver(
      entries => {
        entries.forEach(e => {
          if (e.isIntersecting) setActive(e.target.id)
        })
      },
      { threshold: 0.5 }
    )
    sections.forEach(s => obs.observe(s))
    return () => obs.disconnect()
  }, [])

  function scrollTo(id) {
    const el = document.getElementById(id)
    if (!el) return
    // Use Lenis if available, otherwise native
    if (window._lenis) {
      window._lenis.scrollTo(el, { offset: 0, duration: 1.4 })
    } else {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <nav
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 200,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '1.4rem 2.5rem',
        background: scrolled ? 'rgba(0,0,0,0.88)' : 'transparent',
        backdropFilter: scrolled ? 'none' : 'none',
        borderBottom: scrolled ? '1px solid rgba(255,255,255,0.07)' : '1px solid transparent',
        transition: 'background 0.45s ease, border-color 0.45s ease',
      }}
    >
      {/* Wordmark */}
      <button
        onClick={() => scrollTo('hero')}
        style={{
          background: 'none',
          border: 'none',
          color: '#fff',
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: '1rem',
          letterSpacing: '0.22em',
          textTransform: 'uppercase',
          cursor: 'pointer',
          padding: 0,
        }}
      >
        WWW
      </button>

      {/* Nav links */}
      <ul
        style={{
          list: 'none',
          display: 'flex',
          gap: '2.8rem',
          margin: 0,
          padding: 0,
        }}
      >
        {LINKS.map(({ id, label }) => (
          <li key={id}>
            <button
              onClick={() => scrollTo(id)}
              style={{
                background: 'none',
                border: 'none',
                color: '#fff',
                fontFamily: 'var(--font-display)',
                fontWeight: active === id ? 600 : 300,
                fontSize: '0.82rem',
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                cursor: 'pointer',
                padding: '0.2rem 0',
                opacity: active === id ? 1 : 0.55,
                borderBottom: active === id ? '1px solid rgba(255,255,255,0.6)' : '1px solid transparent',
                transition: 'opacity 0.25s ease, font-weight 0.25s ease, border-color 0.25s ease',
              }}
              onMouseEnter={e => { e.currentTarget.style.opacity = '1' }}
              onMouseLeave={e => { e.currentTarget.style.opacity = active === id ? '1' : '0.55' }}
            >
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
