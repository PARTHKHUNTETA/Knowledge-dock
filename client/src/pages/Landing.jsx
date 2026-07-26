import LandingNav from '../components/Landing/LandingNav'
import Hero from '../components/Landing/Hero'
import Features from '../components/Landing/Features'
import ScreensGrid from '../components/Landing/ScreensGrid'
import FinalCTA from '../components/Landing/FinalCTA'
import LandingFooter from '../components/Landing/LandingFooter'

export default function Landing() {
  return (
    <div className="min-h-full bg-background-dark text-text-primary overflow-x-hidden">
      <LandingNav />
      <main>
        <Hero />
        <Features />
        <ScreensGrid />
        <FinalCTA />
      </main>
      <LandingFooter />
    </div>
  )
}
