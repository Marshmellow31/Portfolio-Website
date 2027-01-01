import { Link } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';

/* Where to go next, for visitors who land straight on one project. */
const LINKS = [
  { to: '/f1', image: '/more/f1.webp', title: 'F1 Grand Prix', text: 'Race a 3D Formula car in your browser. Nothing to install.' },
  { to: '/creative', image: '/more/creative.webp', title: 'Car reels', text: 'The automotive videos I make as @guywithblack350.' },
  { to: '/projects/esp32-smart-ac', image: '/more/smart-ac.webp', title: 'ESP32 Smart AC', text: 'How I made an ordinary air conditioner smart.' },
];

export default function MoreFromHarshil() {
  return (
    <section aria-labelledby="more-heading" className="border-t border-border px-[clamp(20px,6vw,96px)] py-[clamp(48px,6vw,88px)]">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <h2 id="more-heading" className="m-0 font-bold text-text-bright" style={{ fontSize: 'clamp(24px,2.6vw,36px)', letterSpacing: '-0.03em', lineHeight: 1.15 }}>More from Harshil</h2>
        <Link to="/projects" className="inline-flex items-center gap-2 py-1 text-[14px] text-text-muted no-underline hover:text-text-bright">All projects <FiArrowRight aria-hidden="true" /></Link>
      </div>
      <div className="grid gap-x-6 gap-y-9 md:grid-cols-3">
        {LINKS.map((item) => (
          <Link key={item.to} to={item.to} className="group block no-underline">
            <div className="overflow-hidden rounded-xl border border-border-strong bg-surface">
              <img src={item.image} alt="" width="800" height="450" loading="lazy" decoding="async" className="block aspect-video h-auto w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" />
            </div>
            <div className="mt-4 text-[17px] font-semibold text-text-bright underline-offset-4 group-hover:underline">{item.title}</div>
            <p className="mt-1.5 mb-0 text-[14px] leading-relaxed text-text-muted">{item.text}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
