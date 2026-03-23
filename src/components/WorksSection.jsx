import ScrollStack, { ScrollStackItem } from './ScrollStack'

const PROJECTS = [
  { num: '001', title: 'Project Alpha',   tag: 'Identity & Brand',   desc: 'Visual identity, brand guidelines, digital assets' },
  { num: '002', title: 'Project Beta',    tag: 'Digital Experience', desc: 'Web design, interaction, frontend development' },
  { num: '003', title: 'Project Gamma',   tag: 'Motion & Film',      desc: 'Title sequences, motion graphics, direction' },
  { num: '004', title: 'Project Delta',   tag: 'Web & Interactive',  desc: 'Interactive installation, generative systems' },
  { num: '005', title: 'Project Epsilon', tag: 'Art Direction',      desc: 'Editorial design, photography direction' },
  { num: '006', title: 'Project Zeta',    tag: 'Campaign',           desc: 'Integrated campaign, social, OOH' },
]

export default function WorksSection() {
  return (
    /* Override section defaults — needs to grow with its scroll content */
    <section
      id="works"
      style={{ height: 'auto', overflow: 'visible', background: '#000', paddingTop: '5rem' }}
    >
      {/* Label */}
      <div style={{ padding: '0 6vw 2.5rem' }}>
        <p style={{
          fontFamily: 'var(--font-display)',
          fontSize: '0.7rem',
          letterSpacing: '0.22em',
          textTransform: 'uppercase',
          color: 'rgba(255,255,255,0.28)',
        }}>
          Selected Works
        </p>
      </div>

      <ScrollStack
        useWindowScroll={true}
        itemDistance={140}
        itemScale={0.025}
        itemStackDistance={22}
        stackPosition="22%"
        scaleEndPosition="10%"
        baseScale={0.84}
      >
        {PROJECTS.map(({ num, title, tag, desc }) => (
          <ScrollStackItem key={num}>
            <div style={{
              height: '78vh',
              background: '#0b0b0b',
              border: '1px solid rgba(255,255,255,0.07)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              padding: '2.2rem 6vw 2.4rem',
            }}>

              {/* Top row — number + tag */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '0.68rem',
                  letterSpacing: '0.2em',
                  color: 'rgba(255,255,255,0.22)',
                }}>
                  {num}
                </span>
                <span style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '0.68rem',
                  letterSpacing: '0.16em',
                  textTransform: 'uppercase',
                  color: 'rgba(255,255,255,0.22)',
                }}>
                  {tag}
                </span>
              </div>

              {/* Centre — big title */}
              <h3 style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: 'clamp(3.5rem, 7.5vw, 7.5rem)',
                lineHeight: 0.9,
                letterSpacing: '-0.03em',
                color: '#fff',
                margin: 0,
              }}>
                {title}
              </h3>

              {/* Bottom row — desc + view link */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '2rem' }}>
                <p style={{
                  fontFamily: 'var(--font-body)',
                  fontWeight: 300,
                  fontSize: '0.85rem',
                  lineHeight: 1.65,
                  color: 'rgba(255,255,255,0.28)',
                  maxWidth: '40ch',
                  margin: 0,
                }}>
                  {desc}
                </p>
                <span
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '0.68rem',
                    letterSpacing: '0.2em',
                    textTransform: 'uppercase',
                    color: 'rgba(255,255,255,0.35)',
                    borderBottom: '1px solid rgba(255,255,255,0.2)',
                    paddingBottom: '3px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    transition: 'color 0.2s, border-color 0.2s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.color = '#fff'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.8)' }}
                  onMouseLeave={e => { e.currentTarget.style.color = 'rgba(255,255,255,0.35)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.2)' }}
                >
                  View →
                </span>
              </div>
            </div>
          </ScrollStackItem>
        ))}
      </ScrollStack>
    </section>
  )
}
