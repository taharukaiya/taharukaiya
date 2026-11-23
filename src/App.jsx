import { useEffect, useState } from 'react'
import { MotionConfig } from 'framer-motion'
import { defaults, navLinks } from './data/content'
import { PortfolioContext } from './data/PortfolioContext'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import About from './components/About'
import Skills from './components/Skills'
import Projects from './components/Projects'
import Experience from './components/Experience'
import Education from './components/Education'
import Achievements from './components/Achievements'
import Extra from './components/Extra'
import Contact from './components/Contact'
import Footer from './components/Footer'
import GlobalParticles from './components/GlobalParticles'

export default function App() {
  const [content, setContent] = useState(defaults)
  const [motionAllowed, setMotionAllowed] = useState(false)
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: no-preference)')
    const update = () => setMotionAllowed(media.matches)
    update()
    media.addEventListener('change', update)
    const controller = new AbortController()
    fetch('/api/portfolio', { signal: controller.signal }).then(async response => {
      if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
        setContent((await response.json()).content)
      }
    }).catch(() => {})
    return () => { controller.abort(); media.removeEventListener('change', update) }
  }, [])
  useEffect(() => {
    document.title = content.personalInfo.name + ' | ' + content.personalInfo.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', content.personalInfo.bio)
  }, [content])
  const visible = { skills: Object.values(content.skills).some(list => list.length), projects: content.projects.length,
    education: content.education.length, achievements: content.achievements.length,
    publications: content.publications.length, experience: content.experience.length }
  const links = [...navLinks]
  if (visible.experience) links.splice(4, 0, { href: '#experience', label: 'Experience' })
  const navigation = links.filter(link => visible[link.href.slice(1)] === undefined || visible[link.href.slice(1)])
  return <PortfolioContext.Provider value={{ ...content, navLinks: navigation }}>
    <MotionConfig reducedMotion="user">
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="relative min-h-screen overflow-x-hidden w-full">
        {motionAllowed && <GlobalParticles />}
        <div className="orb orb-1" /><div className="orb orb-2" /><div className="orb orb-3" />
        <Navbar />
        <main className="relative z-10" id="main">
          <Hero key={JSON.stringify(content.personalInfo.taglines) + content.personalInfo.title} /><About />
          {!!visible.skills && <Skills />}{!!visible.projects && <Projects />}
          {!!visible.experience && <Experience />}{!!visible.education && <Education />}
          {!!visible.achievements && <Achievements />}{!!(visible.publications || content.extracurricular.length) && <Extra />}
          <Contact />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  </PortfolioContext.Provider>
}
