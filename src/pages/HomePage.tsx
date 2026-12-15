import HeroSection from '../components/home/HeroSection';
import ExplorationGrid from '../components/home/ExplorationGrid';
import FeaturedFiguresSection from '../components/home/FeaturedFiguresSection';
import CivilizationsCarousel from '../components/home/CivilizationsCarousel';
import { usePageMetadata } from '../lib/seo';

export function HomePage() {
  usePageMetadata(
    'Explore the History of Bharat',
    'Discover Indian history through verified chronologies, historical personalities, dynasties, archaeological sites, and primary sources.',
  );

  return (
    <>
      <HeroSection />
      <ExplorationGrid />
      <FeaturedFiguresSection />
      <CivilizationsCarousel />
    </>
  );
}

export default HomePage;
