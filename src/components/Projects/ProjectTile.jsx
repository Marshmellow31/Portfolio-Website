import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import GalleryImage from '../GalleryImage';

/* The whole box is the link. It holds still until someone points at it: the
   cover is the only image loaded up front, and hovering or focusing the tile
   steps through the other screens with a crossfade. */
const STEP = 1500;
const SIZES = '(min-width: 1024px) 24vw, (min-width: 640px) 32vw, 48vw';

export default function ProjectTile({ project }) {
  const images = project.images?.length ? project.images : [project.cover];
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);
  const many = images.length > 1;

  useEffect(() => {
    if (!active || !many) return undefined;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const first = setTimeout(() => setIndex(1), 450);
    const timer = setInterval(() => setIndex((i) => (i + 1) % images.length), STEP);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [active, many, images.length]);

  const start = (e) => { if (e.pointerType !== 'touch') setActive(true); };
  const stop = () => { setActive(false); setIndex(0); };
  /* Load only what is showing and what comes next. */
  const wanted = (i) => i === 0 || (active && i <= index + 1);

  return (
    <Link
      to={`/projects/${project.slug}`}
      data-cursor="View"
      onPointerEnter={start}
      onPointerLeave={stop}
      onFocus={() => setActive(true)}
      onBlur={stop}
      className="group flex h-full flex-col no-underline rounded-2xl overflow-hidden border border-border bg-[#0a0a0c] hover:border-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors duration-300"
    >
      <div className="relative aspect-[4/3] flex-none bg-[#060607] overflow-hidden">
        {images.map((src, i) => (wanted(i) ? (
          <GalleryImage
            key={src}
            src={src}
            alt={i === 0 ? `${project.title} preview` : ''}
            sizes={SIZES}
            loading={i === 0 ? 'lazy' : 'eager'}
            className={`absolute inset-0 h-full w-full object-contain p-2.5 lg:p-3 transition-[opacity,transform] duration-500 ease-out group-hover:scale-[1.025] ${
              i === index ? 'opacity-100' : 'opacity-0'
            } ${project.hasShot ? '' : 'p-6'}`}
          />
        ) : null))}

        {many && (
          <div className="absolute inset-x-3 bottom-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300" aria-hidden="true">
            {images.map((src, i) => (
              <span
                key={src}
                className={`h-[2px] flex-1 rounded-full transition-colors duration-300 ${i <= index ? 'bg-white' : 'bg-white/25'}`}
              />
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col px-4 py-3.5 lg:px-5 lg:py-4 border-t border-border">
        {/* one line, always — a wrapping badge makes every card in the row
            taller than it needs to be */}
        <div className="flex items-center gap-2 mb-2 min-w-0">
          <span
            className={`flex-none font-mono text-[10px] tracking-[.08em] whitespace-nowrap rounded-[3px] px-1.5 py-0.5 ${
              project.live ? 'text-black bg-white' : 'text-white/75 border border-white/20'
            }`}
          >
            {project.live ? 'LIVE' : project.statusLabel || 'IN DEVELOPMENT'}
          </span>
          <span className="hidden sm:block font-mono text-[10px] tracking-[.08em] text-text-faint uppercase truncate">
            {project.type}
          </span>
        </div>

        <h3 className="m-0 font-semibold text-[15px] lg:text-[17px] leading-snug text-text-bright tracking-tight group-hover:text-white transition-colors">
          {project.title}
        </h3>
        <div className="font-mono text-[10px] lg:text-[10.5px] tracking-[.06em] text-text-faint truncate mt-1.5">
          {project.stackLine}
        </div>
      </div>
    </Link>
  );
}
