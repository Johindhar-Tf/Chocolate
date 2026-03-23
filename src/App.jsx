import Navbar from './components/Navbar'
import HeroSection from './components/HeroSection'
import WorksSection from './components/WorksSection'
import AboutSection from './components/AboutSection'
import ContactSection from './components/ContactSection'

export default function App() {
  // Lenis is owned by WorksSection's ScrollStack (useWindowScroll=true),
  // which sets window._lenis on mount so Navbar.scrollTo still works.
  return (
    <>
      <Navbar />
      <main>
        <HeroSection />
        <WorksSection />
        <AboutSection />
        <ContactSection />
      </main>
    </>
  )
}
