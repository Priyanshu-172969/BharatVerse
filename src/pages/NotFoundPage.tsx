import { Link } from 'react-router-dom';
import { Compass, ArrowRight } from 'lucide-react';
import { BharatVerseLogo } from '../components/brand/BharatVerseLogo';
import { useEras } from '../lib/queries';
import { usePageMetadata } from '../lib/seo';

export function NotFoundPage() {
  usePageMetadata('Archive Entry Not Found', 'The requested historical page could not be found.');
  const { data: eras } = useEras();

  return (
    <div className="relative flex min-h-[calc(100vh-72px)] flex-col items-center justify-center overflow-hidden px-6 text-center">
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.04]">
        <BharatVerseLogo variant="emblem" className="h-[400px] w-[400px]" />
      </div>

      <div className="relative z-10 max-w-xl">
        <div className="mb-6 font-heading text-8xl font-medium text-bronze">404</div>
        <h1 className="mb-4 font-heading text-h2 font-medium text-ink">Record Not Found</h1>
        <p className="mb-10 font-body text-body-lg text-ink-secondary">
          The page you requested does not exist in the BharatVerse archive. Explore our verified
          eras or open the chronological timeline below.
        </p>

        {eras && eras.length > 0 && (
          <div className="mb-10 flex flex-wrap justify-center gap-2">
            {eras.slice(0, 5).map((era) => (
              <Link key={era.id} to={`/eras/${era.slug}`} className="chip hover:chip-bronze">
                {era.name}
              </Link>
            ))}
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-4">
          <Link to="/" className="btn-primary">
            <Compass className="h-4 w-4" />
            Return Home
          </Link>
          <Link to="/timeline" className="btn-secondary">
            Open Timeline
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default NotFoundPage;
