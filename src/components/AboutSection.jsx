const STATS = [
  { value: '12+', label: 'Years' },
  { value: '80+', label: 'Projects' },
  { value: '3',   label: 'Studios' },
]

export default function AboutSection() {
  return (
    <section
      id="about"
      style={{
        background: '#050505',
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        alignItems: 'center',
        padding: '0 6vw',
        gap: '4rem',
      }}
    >
      {/* Left */}
      <div>
        <p style={{
          fontFamily: 'var(--font-display)',
          fontSize: '0.7rem',
          letterSpacing: '0.22em',
          textTransform: 'uppercase',
          color: 'rgba(255,255,255,0.30)',
          marginBottom: '2rem',
        }}>
          About Us
        </p>
        <h2 style={{
          fontFamily: 'var(--font-display)',
          fontWeight: 700,
          fontSize: 'clamp(2.8rem, 5vw, 5rem)',
          lineHeight: 0.95,
          letterSpacing: '-0.02em',
          color: '#fff',
          marginBottom: '2rem',
        }}>
          We make things that move people
        </h2>
        <p style={{
          fontFamily: 'var(--font-body)',
          fontWeight: 300,
          fontSize: '1rem',
          lineHeight: 1.7,
          color: 'rgba(255,255,255,0.45)',
          maxWidth: '38ch',
        }}>
          A small studio obsessed with the intersection of craft and technology.
          We design digital experiences that feel alive — built for brands who
          refuse to be forgettable.
        </p>
      </div>

      {/* Right — stats */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '3rem',
        borderLeft: '1px solid rgba(255,255,255,0.08)',
        paddingLeft: '4rem',
      }}>
        {STATS.map(({ value, label }) => (
          <div key={label}>
            <p style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: 'clamp(3rem, 5vw, 5.5rem)',
              lineHeight: 1,
              color: '#fff',
              letterSpacing: '-0.02em',
            }}>
              {value}
            </p>
            <p style={{
              fontFamily: 'var(--font-display)',
              fontSize: '0.72rem',
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.30)',
              marginTop: '0.35rem',
            }}>
              {label}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}
