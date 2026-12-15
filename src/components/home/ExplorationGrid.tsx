import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  Compass,
  Crown,
  Flag,
  Landmark,
  Scroll,
  Swords,
  Users,
} from 'lucide-react';
import { DISCOVERY_GATEWAYS } from '../../lib/constants';
import { useInView } from '../../lib/hooks';

const GATEWAY_ICONS: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  archaeology: Compass,
  crown: Crown,
  landmark: Landmark,
  flag: Flag,
  users: Users,
  swords: Swords,
  compass: Compass,
  building: Building2,
  scroll: Scroll,
};

export function ExplorationGrid() {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.05 });

  return (
    <section className="container-content py-20">
      <div className="mb-10 max-w-2xl">
        <div className="mb-3 flex items-center gap-2">
          <span className="h-px w-10 bg-bronze/40" />
          <span className="font-body text-xs font-semibold uppercase tracking-[0.2em] text-bronze">
            Historical Gateways
          </span>
        </div>
        <h2 className="mb-3 font-heading text-h2 font-medium leading-tight text-ink">
          Navigate Centuries of History
        </h2>
        <p className="font-body text-body-lg text-ink-secondary">
          Enter the archive by historical period, biographical record, ruling dynasty, archaeological
          site, or primary inscription.
        </p>
      </div>

      <div ref={ref} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {DISCOVERY_GATEWAYS.map((item, i) => {
          const Icon = GATEWAY_ICONS[item.icon] ?? Compass;
          return (
            <Link
              key={item.id}
              to={item.to}
              className="card-editorial group relative flex flex-col justify-between overflow-hidden p-5 animate-fade-up"
              style={{
                animationDelay: `${i * 0.04}s`,
                animationPlayState: inView ? 'running' : 'paused',
              }}
            >
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08]"
                    style={{ backgroundColor: `${item.color}18` }}
                  >
                    <Icon className="h-5 w-5" style={{ color: item.color }} />
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-ink-muted transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-bronze" />
                </div>
                <h3 className="mb-1.5 font-heading text-xl font-medium text-ink">{item.title}</h3>
                <p className="font-body text-xs leading-relaxed text-ink-muted">{item.subtitle}</p>
              </div>
              <span className="mt-4 inline-block font-body text-xs font-medium text-bronze opacity-80 transition-opacity group-hover:opacity-100">
                Open section
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default ExplorationGrid;
