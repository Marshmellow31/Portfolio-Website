import { selectedWork, projectGroups } from '../data/portfolio';
import ProjectTile from '../components/Projects/ProjectTile';
import { SectionCell } from '../components/Projects/SectionCell';
import SectionNav from '../components/Projects/SectionNav';
import useSEO from '../utils/useSEO';
import { projectsDescription } from '../data/seo';

/* The track floor drives everything: on a desktop it's wide enough that the
   screenshots are actually readable, it shrinks with the viewport so narrower
   screens trade tile size for more tiles per row, and it bottoms out at 160px
   so phones keep the two-up layout they already had. */
const TRACKS = 'repeat(auto-fill, minmax(clamp(160px, 21vw, 310px), 1fr))';

function SectionBlock({ group, index }) {
  return (
    <section>
      <SectionCell group={group} index={index} first={index === 0} />
      <div
        className="grid gap-3 md:gap-4 mt-[clamp(14px,2vh,20px)]"
        style={{ gridTemplateColumns: TRACKS }}
      >
        {group.projects.map((p) => (
          <ProjectTile key={p.slug} project={p} />
        ))}
      </div>
    </section>
  );
}

const navItems = projectGroups.map((group, index) => ({
  id: group.id,
  label: group.label,
  count: group.count,
  number: String(index + 1).padStart(2, '0'),
}));

export default function Projects() {
  useSEO({
    title: 'Projects',
    description: projectsDescription,
    path: '/projects',
  });

  const projectYears = selectedWork.map((p) => Number(p.year)).filter(Boolean);
  const years = `${Math.min(...projectYears)} — ${Math.max(...projectYears)}`;
  const stats = [
    [selectedWork.length, 'Projects'],
    [selectedWork.filter((p) => p.live).length, 'Live'],
    [projectGroups.length, 'Categories'],
  ];

  return (
    <div className="min-h-screen px-[clamp(16px,4vw,64px)]">
      {/* Masthead. Kept short enough that the first row of tiles still clears
          the fold, but with enough structure that it doesn't read as a stray
          line of text above a toolbar. */}
      <header className="pt-[clamp(64px,9vh,88px)] pb-[clamp(16px,2.5vh,26px)]">
        <div className="flex items-center gap-4">
          <span className="font-mono text-[10px] tracking-[.26em] uppercase text-text-faint whitespace-nowrap">
            Project Index
          </span>
          <span className="flex-1 h-px bg-border" />
          <span className="font-mono text-[10px] tracking-[.26em] uppercase text-text-faint whitespace-nowrap tabular-nums">
            {years}
          </span>
        </div>

        <h1
          className="m-0 mt-[clamp(14px,2vh,22px)] font-bold text-text-bright"
          style={{ fontSize: 'clamp(38px,6vw,86px)', letterSpacing: '-0.05em', lineHeight: 0.9 }}
        >
          ALL PROJECTS
        </h1>

        <div className="mt-[clamp(14px,2.2vh,24px)] flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
          <p className="m-0 max-w-[52ch] text-text-dim text-[13.5px] md:text-[15px] leading-relaxed">
            Products I built because I wanted them to exist, research, academic systems,
            internship work and paid client builds. Every one opens into a full case study.
          </p>
          <div className="flex gap-[clamp(24px,3vw,48px)]">
            {stats.map(([value, label]) => (
              <div key={label}>
                <div
                  className="font-bold text-text-bright tabular-nums"
                  style={{ fontSize: 'clamp(22px,2.2vw,34px)', letterSpacing: '-0.04em', lineHeight: 1 }}
                >
                  {String(value).padStart(2, '0')}
                </div>
                <div className="font-mono text-[10px] tracking-[.18em] uppercase text-text-faint mt-1.5">
                  {label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </header>

      <SectionNav items={navItems} />

      {projectGroups.map((group, index) => (
        <SectionBlock key={group.id} group={group} index={index} />
      ))}

      <div className="h-[clamp(40px,6vh,80px)]" />
    </div>
  );
}
