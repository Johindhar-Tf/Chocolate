export default function HeroSection() {
  return (
    <section id="hero" style={{ background: '#000' }}>
      {/* Spline scene — full viewport, no other content */}
      <iframe
        src="https://my.spline.design/distortingtypography-xbPIuylqMIWyVgnXLqcDAMiE/"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          border: 'none',
          zIndex: 1,
        }}
        title="Spline interactive background"
        loading="eager"
        allow="autoplay"
      />
    </section>
  )
}
