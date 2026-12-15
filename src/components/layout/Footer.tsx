import { Link } from 'react-router-dom';
import { BharatVerseLogo } from '../brand/BharatVerseLogo';

const FOOTER_COLUMNS = [
  {
    title: 'Chronology & Archive',
    links: [
      { label: 'Explore History', to: '/explore' },
      { label: 'Interactive Timeline', to: '/timeline' },
      { label: 'Historical Eras', to: '/eras' },
      { label: 'Historical Places', to: '/places' },
    ],
  },
  {
    title: 'People & Polities',
    links: [
      { label: 'Historical Figures', to: '/people' },
      { label: 'Dynasties & Kingdoms', to: '/dynasties' },
      { label: 'Curated Collections', to: '/collections' },
      { label: 'Saved Items', to: '/saved' },
    ],
  },
  {
    title: 'Key Periods',
    links: [
      { label: 'Indus Valley & Prehistory', to: '/eras/indus-valley-civilization' },
      { label: 'Mauryan Empire', to: '/eras/mauryan-empire' },
      { label: 'Gupta & Classical Age', to: '/eras/gupta-and-classical-age' },
      { label: 'Colonial Era & Freedom Struggle', to: '/eras/colonial-era-and-independence' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="relative z-10 border-t border-white/[0.06] bg-charcoal/70 backdrop-blur-sm">
      <div className="container-content py-16">
        <div className="mb-12 grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <BharatVerseLogo variant="horizontal" className="h-12 w-auto" />
            <p className="mt-5 max-w-md font-body text-sm leading-relaxed text-ink-muted">
              A dedicated digital archive of the Indian subcontinent&apos;s history — documenting
              verified events, historical figures, ruling dynasties, archaeological sites, and
              primary evidence across millennia.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.title}>
                <h3 className="mb-4 font-body text-xs font-semibold uppercase tracking-wider text-bronze">
                  {col.title}
                </h3>
                <ul className="space-y-2.5">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        to={link.to}
                        className="font-body text-sm text-ink-muted transition-colors duration-200 hover:text-ink"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 border-t border-white/[0.06] pt-8 sm:flex-row sm:items-center">
          <p className="font-body text-xs text-ink-muted">
            © {new Date().getFullYear()} BharatVerse Digital Historical Archive.
          </p>
          <p className="font-body text-xs text-ink-muted">
            History-only editorial scope · Primary evidence & verified chronology
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
