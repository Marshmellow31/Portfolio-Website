import PayMatrixPreview from '../components/PayMatrixPreview';
import PayMatrixAvailability from '../components/PayMatrixAvailability';
import { lazy, Suspense, useState, useRef } from 'react';
import { motion, AnimatePresence, useInView, useReducedMotion } from 'framer-motion';
import { Reveal, CountUp } from '../components/Reveal/Reveal';
import CopyButton from '../components/CopyButton';
import GithubActivity from '../components/GithubActivity/GithubActivity';
import { Link } from 'react-router-dom';
import { workHistory, selectedWork, getProjectBySlug } from '../data/portfolio';
import { testimonials } from '../data/testimonials';
import useMediaQuery from '../utils/useMediaQuery';
import useSEO from '../utils/useSEO';
import { DEFAULT_DESCRIPTION, PORTRAIT } from '../../site.config.mjs';
import { FiArrowUpRight } from 'react-icons/fi';
import { FaJava, FaDatabase, FaGithub, FaLinkedin } from 'react-icons/fa';
import { FaInstagram } from 'react-icons/fa6';
import {
  SiTypescript, SiJavascript, SiPython, SiCplusplus, SiKotlin,
  SiReact, SiSvelte, SiTailwindcss, SiFramer,
  SiNodedotjs, SiExpress, SiFirebase, SiMysql,
  SiAndroid, SiFlutter,
  SiGit, SiDocker, SiVercel, SiEslint
} from 'react-icons/si';

const mergedPRs = [
  { name: 'Grafana', detail: 'TypeScript · clipboard actions in transformation debug', number: '#133167', href: 'https://github.com/grafana/grafana/pull/133167' },
  { name: 'Actual Budget', detail: 'TypeScript · typed sync error and recovery UI', number: '#8963', href: 'https://github.com/actualbudget/actual/pull/8963' },
  { name: 'LocalSend Website', detail: 'Nuxt · locale metadata fix', number: '#186', href: 'https://github.com/localsend/website/pull/186' },
];

const socialDock = [
  { Icon: FaGithub, color: '#ffffff', label: 'GitHub', href: 'https://github.com/Marshmellow31' },
  { Icon: FaLinkedin, color: '#0A66C2', label: 'LinkedIn', href: 'https://linkedin.com/in/harshil-patel-5a7373333' },
  { Icon: FaInstagram, gradient: true, label: 'Instagram', href: 'https://www.instagram.com/harshil_3105_/' },
];

const stackIcons = [
  { Icon: SiTypescript, color: '#3178C6', name: 'TypeScript' },
  { Icon: SiJavascript, color: '#F7DF1E', name: 'JavaScript' },
  { Icon: SiPython, color: '#3776AB', name: 'Python' },
  { Icon: SiCplusplus, color: '#00599C', name: 'C++' },
  { Icon: FaJava, color: '#5382A1', name: 'Java' },
  { Icon: SiKotlin, color: '#7F52FF', name: 'Kotlin' },
  { Icon: FaDatabase, color: '#4479A1', name: 'SQL' },
  { Icon: SiReact, color: '#61DAFB', name: 'React' },
  { Icon: SiSvelte, color: '#FF3E00', name: 'Svelte' },
  { Icon: SiTailwindcss, color: '#06B6D4', name: 'Tailwind' },
  { Icon: SiFramer, color: '#0055FF', name: 'Framer' },
  { Icon: SiNodedotjs, color: '#339933', name: 'Node.js' },
  { Icon: SiExpress, color: '#FFFFFF', name: 'Express' }, // White for dark theme
  { Icon: SiFirebase, color: '#FFCA28', name: 'Firebase' },
  { Icon: SiMysql, color: '#4479A1', name: 'MySQL' },
  { Icon: SiAndroid, color: '#3DDC84', name: 'Android' },
  { Icon: SiFlutter, color: '#02569B', name: 'Flutter' },
  { Icon: SiGit, color: '#F05032', name: 'Git' },
  { Icon: SiVercel, color: '#FFFFFF', name: 'Vercel' }, // White for dark theme
  { Icon: SiDocker, color: '#2496ED', name: 'Docker' },
  { Icon: SiEslint, color: '#4B32C3', name: 'ESLint' }
];

const liveClients = selectedWork.filter((p) => p.live && ['client', 'internship'].includes(p.group)).length;

// Desktop-only: keeps the animated background off phones.
const StrandsBG = lazy(() => import('../components/StrandsBG/StrandsBG'));
const DriveTeaser = lazy(() => import('../components/DriveTeaser/DriveTeaser'));

/* Per-letter stagger reveal for the hero name */
function SplitLine({ text, delay = 0, reduced }) {
  if (reduced) return <span className="block">{text}</span>;
  return (
    <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
      {text.split('').map((ch, i) => (
        <motion.span
          key={i}
          className="inline-block"
          initial={{ y: '105%', rotate: 4 }}
          animate={{ y: 0, rotate: 0 }}
          transition={{ duration: 0.5, delay: delay + i * 0.02, ease: [0.22, 1, 0.36, 1] }}
        >
          {ch === ' ' ? ' ' : ch}
        </motion.span>
      ))}
    </span>
  );
}

export default function Home() {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [openAccordion, setOpenAccordion] = useState(null);
  const reducedMotion = useReducedMotion();
  useSEO({ description: DEFAULT_DESCRIPTION, path: '/' });
  const teaserRef = useRef(null);
  const teaserNear = useInView(teaserRef, { margin: '600px 0px', once: true });
  return (
    <div>
      {/* ──────────── HERO ──────────── */}
      <header
        id="top"
        className="relative min-h-screen flex items-center overflow-hidden border-b border-border"
      >
        {/* Strands WebGL background — only shown on larger screens (xl+) to prevent text overlap, completely removed on mobile */}
        {isDesktop && (
          <div className="hidden xl:block absolute inset-y-0 w-full left-[10%] md:left-[17%] z-[1] pointer-events-none [mask-image:linear-gradient(to_bottom,transparent,black_20%,black_80%,transparent)] md:[mask-image:linear-gradient(to_right,transparent_10%,black_40%)]">
            <Suspense fallback={null}>
              <StrandsBG />
            </Suspense>
          </div>
        )}

        <div className="relative z-10 w-full px-[clamp(20px,6vw,96px)] pt-[120px] pb-20 pointer-events-none">
          <div
            className="flex items-center gap-[14px] mb-7 flex-wrap"
            style={{ animation: 'hpFadeUp .8s ease both' }}
          >
            <div className="w-10 h-px bg-text" />
            <span className="mono-label">Software Engineer — IIIT Vadodara</span>
            <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[.14em] uppercase text-text border border-border-strong rounded-full px-3 py-1">
              <span className="w-[6px] h-[6px] rounded-full bg-text" style={{ animation: 'hpPulse 2s ease-in-out infinite' }} />
              Open to SDE Internships &amp; Roles
            </span>
          </div>

          <h1
            className="m-0 font-bold text-text-bright relative"
            style={{
              fontSize: isPhone ? 'min(21.5vw,96px)' : 'clamp(58px,11vw,168px)',
              letterSpacing: '-0.045em',
              lineHeight: 0.92,
            }}
          >
            {/* Real text for search engines and screen readers */}
            <span className="sr-only">Harshil Patel</span>
            {/* Animated text visually displayed but hidden from screen readers */}
            <span aria-hidden="true" className="block">
              <SplitLine text="Harshil" delay={0.15} reduced={reducedMotion} />
              <SplitLine text="Patel" delay={0.38} reduced={reducedMotion} />
            </span>
          </h1>

          <p
            className="mt-9 max-w-[620px] text-text-muted"
            style={{
              fontSize: 'clamp(17px,1.6vw,21px)',
              lineHeight: 1.55,
              animation: 'hpFadeUp .8s .25s ease both',
            }}
          >
            Software engineer building high-reliability web applications, native Android systems,
            and client software, with real users and strict correctness in mind.
          </p>

          {/* Phones: full-width primary, two-up secondary row, three-up socials.
              From sm up the wrappers use `contents`/`flex` so the desktop row is unchanged. */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4 mt-8 sm:mt-11 pointer-events-auto animate-[hpFadeUp_0.8s_ease_0.2s_both]">
            <Link
              to="/projects"
              className="inline-flex w-full sm:w-auto items-center justify-center bg-text text-bg no-underline text-[14px] sm:text-[13px] font-semibold px-[26px] h-[52px] sm:h-[46px] rounded-[4px] transition-colors hover:bg-white"
            >
              See projects
            </Link>
            <div className="flex gap-3 w-full sm:w-auto sm:contents">
              <button
                onClick={() => window.dispatchEvent(new CustomEvent('hp-terminal-toggle'))}
                aria-label="Open interactive terminal (Cmd or Ctrl plus K)"
                className="inline-flex flex-1 sm:flex-none items-center justify-between gap-4 text-text no-underline bg-[#111] border border-border-strong px-4 sm:px-5 h-[52px] sm:h-[46px] rounded-[6px] transition-colors hover:border-white/50 cursor-pointer shadow-lg"
              >
                <span className="font-mono text-[13px] font-medium text-text-muted">Terminal</span>
                <div className="flex items-center gap-1.5 ml-2 opacity-80">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-[#27c93f]"></div>
                </div>
              </button>
              <Link
                to="/creative"
                className="inline-flex flex-1 sm:flex-none items-center justify-center text-text no-underline text-[14px] sm:text-[13px] font-medium px-4 sm:px-[26px] h-[52px] sm:h-[46px] rounded-[4px] border border-border-strong transition-colors hover:border-white/50"
              >
                Creative side
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3 mt-3 sm:mt-4 pointer-events-auto animate-[hpFadeUp_0.8s_ease_0.3s_both]">
            {socialDock.map(({ Icon, color, gradient, label, href }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 text-text no-underline text-[12px] sm:text-[13px] font-medium px-2 sm:px-[26px] h-12 sm:h-[46px] rounded-[4px] border border-border-strong transition-colors hover:border-white/50"
              >
                {gradient ? (
                  <span
                    className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-[5px]"
                    style={{ background: 'radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285AEB 90%)' }}
                  >
                    <Icon size={11} color="#fff" />
                  </span>
                ) : (
                  <Icon size={15} style={{ color }} />
                )}
                {label}
              </a>
            ))}
          </div>
        </div>

        {/* SCROLL indicator */}
        <div
          className="absolute bottom-6 left-[clamp(20px,6vw,96px)] z-10 font-mono text-text-faint uppercase"
          style={{ fontSize: 10, letterSpacing: '.3em', animation: 'hpPulse 2.6s ease-in-out infinite' }}
        >
          Scroll
        </div>
      </header>

      <section id="featured-paymatrix" className="border-b border-border px-[clamp(20px,6vw,96px)] py-[clamp(56px,7vw,112px)]" aria-labelledby="paymatrix-heading">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-[clamp(48px,6vw,96px)]">
          <div>
            <p className="m-0 font-mono text-[11px] uppercase tracking-[.18em] text-text-muted">Web + Android · Featured project</p>
            <h2 id="paymatrix-heading" className="mb-0 mt-5 font-bold text-text-bright" style={{ fontSize: 'clamp(48px,6vw,88px)', lineHeight: 0.95 }}>
              paymatrix<span className="text-text-faint">.</span>
            </h2>
            <p className="mb-0 mt-7 max-w-[48ch] text-[16px] leading-relaxed text-text-muted sm:text-[18px]">
              Shared expenses, from the receipt to the final split. Scan a bill, divide it fairly, and see who owes whom—on the web or in the native Android app.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="font-mono text-[10px] tracking-[.1em] uppercase text-text-dim border border-white/10 rounded-full px-3 py-1 bg-white/[0.02] whitespace-nowrap">
                Precise splits
              </span>
              <span className="font-mono text-[10px] tracking-[.1em] uppercase text-text-dim border border-white/10 rounded-full px-3 py-1 bg-white/[0.02] whitespace-nowrap">
                Simplified balances
              </span>
              <span className="font-mono text-[10px] tracking-[.1em] uppercase text-text-dim border border-white/10 rounded-full px-3 py-1 bg-white/[0.02] whitespace-nowrap">
                UPI handoff
              </span>
              <span className="font-mono text-[10px] tracking-[.1em] uppercase text-text-dim border border-white/10 rounded-full px-3 py-1 bg-white/[0.02] whitespace-nowrap">
                React 19 + Kotlin Android
              </span>
            </div>
            <div className="mt-6 flex items-center gap-3" role="group" aria-label="Sample paymatrix profile pictures">
              <div className="flex -space-x-3">
                {[1, 3, 2, 0].map((n) => (
                  <img
                    key={n}
                    src={`/avatars/voxel-bot-${n}.svg`}
                    alt=""
                    width={44}
                    height={44}
                    loading="lazy"
                    decoding="async"
                    className="h-11 w-11 rounded-full border-2 border-black bg-surface"
                  />
                ))}
              </div>
            </div>
            <PayMatrixAvailability />
            <Link to="/projects/paymatrix" className="inline-flex min-h-12 items-center gap-2 text-[13px] font-medium text-text no-underline hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              Read the build story <FiArrowUpRight aria-hidden="true" />
            </Link>
          </div>
          <div className="min-w-0 w-full max-w-[600px] justify-self-center lg:w-[88%]">
            <PayMatrixPreview />
          </div>
        </div>
      </section>

      {/* ──────────── ABOUT ──────────── */}
      <section id="about" className="section-pad border-b border-border">
        <div className="grid gap-[clamp(40px,6vw,96px)] [grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))]">
          <Reveal>
            <div className="mono-label mb-4">01 — About</div>
            <figure className="m-0 mb-6 flex items-center gap-4">
              <img
                src={PORTRAIT.src}
                srcSet={`${PORTRAIT.thumbnail} 256w, ${PORTRAIT.src} 1024w`}
                sizes="96px"
                alt={PORTRAIT.alt}
                width={PORTRAIT.width}
                height={PORTRAIT.height}
                loading="lazy"
                decoding="async"
                className="block h-auto w-24 shrink-0"
              />
              <figcaption className="text-sm text-text-muted">Harshil Patel</figcaption>
            </figure>
            <h2
              className="m-0 mb-8 font-bold"
              style={{ fontSize: 'clamp(34px,4.5vw,64px)', lineHeight: 1 }}
            >
              Software that leaves the repo
            </h2>
            <p
              className="m-0 text-text-muted max-w-[620px]"
              style={{ fontSize: 'clamp(17px,1.5vw,20px)', lineHeight: 1.65, textWrap: 'pretty' }}
            >
              Third-year B.Tech CSE at IIIT Vadodara. I've shipped a shared-expense app on
              Google Play and the web, corporate sites from a summer internship, and builds for
              local businesses, across React, Kotlin, Postgres and Rust. I also study how drones
              lose and regain their position. I care most about the last 10%: speed, motion and correctness.
            </p>
          </Reveal>

          <Reveal className="flex flex-col justify-end">
            {[
              { label: 'PROJECTS, EACH WITH A CASE STUDY', target: selectedWork.length, suffix: '', link: '/projects' },
              { label: 'CLIENT WEBSITES LIVE', target: liveClients, suffix: '', link: '#experience' },
            ].map((s) => (
              <a
                key={s.label}
                href={s.link}
                className="group flex items-baseline justify-between py-[22px] border-t border-border no-underline text-current hover:bg-white/[0.02] transition-colors cursor-pointer"
              >
                <div className="font-mono text-[11px] tracking-[.14em] text-text-dim group-hover:text-white transition-colors">
                  {s.label}
                </div>
                <div className="flex items-center gap-4">
                  <CountUp
                    target={s.target}
                    suffix={s.suffix}
                    className="font-bold group-hover:text-white transition-colors"
                  />
                  <FiArrowUpRight className="text-[14px] opacity-0 group-hover:opacity-100 transition-opacity text-white/50" aria-hidden="true" />
                </div>
              </a>
            ))}
            <div className="flex items-baseline justify-between py-[22px] border-t border-b border-border">
              <div className="font-mono text-[11px] tracking-[.14em] text-text-dim">GRADUATING</div>
              <div className="font-bold" style={{ fontSize: 'clamp(32px,3.5vw,48px)', letterSpacing: '-0.03em' }}>
                2028
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ──────────── CAPABILITIES ──────────── */}
      <section id="capabilities" className="section-pad border-b border-border">
        <Reveal className="mb-[clamp(40px,6vw,72px)]">
          <div className="mono-label mb-4">02 — Capabilities</div>
          <h2 className="m-0 font-bold" style={{ fontSize: 'clamp(34px,4.5vw,64px)', lineHeight: 1 }}>
            Stack
          </h2>
        </Reveal>
        {/* Phones: a swipeable chip row — hover tooltips and a looping marquee don't suit touch. */}
        <ul className="sm:hidden m-0 -mx-[clamp(20px,6vw,96px)] flex list-none gap-2 overflow-x-auto px-[clamp(20px,6vw,96px)] pb-2 hide-scrollbar" aria-label="Technologies">
          {stackIcons.map((item) => (
            <li key={item.name} className="flex-none font-mono text-[12px] text-text border border-border-strong rounded-full px-4 py-2.5 bg-[#0a0a0c]">
              {item.name}
            </li>
          ))}
        </ul>
        <div className="relative overflow-hidden hidden sm:flex items-center py-12 bg-transparent">
          <style>{`
            @keyframes marquee {
              0% { transform: translateX(0); }
              100% { transform: translateX(-50%); }
            }
            .animate-marquee {
              animation: marquee 40s linear infinite;
              display: flex;
              width: max-content;
            }
            .animate-marquee:hover {
              animation-play-state: paused;
            }
          `}</style>
          
          {/* Fade masks for smooth entry/exit */}
          <div className="absolute inset-y-0 left-0 w-24 md:w-48 bg-gradient-to-r from-bg to-transparent z-10 pointer-events-none" />
          <div className="absolute inset-y-0 right-0 w-24 md:w-48 bg-gradient-to-l from-bg to-transparent z-10 pointer-events-none" />
          
          <div className="animate-marquee gap-[1.75rem] px-[0.875rem] sm:gap-[4.5rem] sm:px-[2.25rem]">
            {stackIcons.map((item, i) => (
              <div key={i} className="group relative flex justify-center">
                <item.Icon
                  className="text-[30px] sm:text-[60px] group-hover:scale-110 transition-transform duration-300 cursor-pointer"
                  style={{ color: item.color }}
                />
                <span className="absolute -bottom-8 opacity-0 group-hover:opacity-100 transition-opacity duration-300 text-[11px] font-mono tracking-widest text-text-muted whitespace-nowrap pointer-events-none">
                  {item.name}
                </span>
              </div>
            ))}
            {stackIcons.map((item, i) => (
              <div key={'dup'+i} aria-hidden="true" className="group relative flex justify-center">
                <item.Icon
                  className="text-[30px] sm:text-[60px] group-hover:scale-110 transition-transform duration-300 cursor-pointer"
                  style={{ color: item.color }}
                />
                <span className="absolute -bottom-8 opacity-0 group-hover:opacity-100 transition-opacity duration-300 text-[11px] font-mono tracking-widest text-text-muted whitespace-nowrap pointer-events-none">
                  {item.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ──────────── EXPERIENCE ──────────── */}
      {/* Sized so the whole list lands on one screen rather than making the
          reader scroll through six near-full-height rows. */}
      <section id="experience" className="border-b border-border" style={{ padding: 'clamp(44px,5.5vw,80px) 0' }}>
        <div className="px-[clamp(20px,6vw,96px)]">
          <Reveal className="mb-[clamp(24px,3vw,40px)]">
            <div className="mono-label mb-3">03 — Experience</div>
            <h2 className="m-0 font-bold uppercase tracking-tighter" style={{ fontSize: 'clamp(30px,3.6vw,52px)', lineHeight: 1 }}>
              Work History
            </h2>
          </Reveal>
        </div>

        <div className="border-t border-border flex flex-col">
          {workHistory.map((job, idx) => {
            const isOpen = openAccordion === idx;
            return (
              <div key={job.company} className="border-b border-border group flex flex-col">
                <button
                  onClick={() => setOpenAccordion(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full text-left px-[clamp(20px,6vw,96px)] py-3.5 md:py-4 flex flex-col md:flex-row md:items-center justify-between hover:bg-white/[0.02] transition-colors cursor-pointer"
                >
                  <h3
                    className={`m-0 font-bold uppercase tracking-tighter transition-colors duration-500 ${isOpen ? 'text-white' : 'text-white/70 group-hover:text-white'}`}
                    style={{ fontSize: 'clamp(24px,3.2vw,44px)', lineHeight: 1 }}
                  >
                    {job.company}
                  </h3>
                  <div className="flex flex-col items-start md:items-end mt-2 md:mt-0 opacity-80">
                    <span className="font-mono text-[10px] md:text-[11px] tracking-[.1em] uppercase">{job.role}</span>
                    <span className="text-text-muted mt-0.5 text-[12.5px]">{[job.period, job.location].filter(Boolean).join(' · ')}</span>
                  </div>
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="px-[clamp(20px,6vw,96px)] pb-8 pt-2 flex flex-col md:flex-row gap-12 md:gap-24">
                        {job.projects.map((proj, pIdx) => {
                          const linked = proj.slug ? getProjectBySlug(proj.slug) : null;
                          return (
                            <div key={pIdx} className="flex-1">
                              <h4 className="m-0 font-bold uppercase tracking-tighter text-[18px] md:text-[20px] mb-3 text-white">
                                {proj.name}
                              </h4>
                              <p className="text-[14px] md:text-[15px] leading-relaxed text-text-muted max-w-lg mb-6 text-pretty">
                                {proj.description}
                              </p>
                              <div className="flex flex-wrap gap-2 mb-5">
                                {proj.stack.map(tech => (
                                  <span key={tech} className="font-mono text-[10px] tracking-[.1em] uppercase text-text-dim border border-white/10 rounded-full px-3 py-1">
                                    {tech}
                                  </span>
                                ))}
                              </div>
                              {linked && (
                                <div className="flex items-center gap-5">
                                  <Link
                                    to={`/projects/${linked.slug}`}
                                    className="font-mono text-[11px] tracking-[.1em] uppercase text-text no-underline border-b border-white/30 pb-0.5 hover:border-white transition-colors"
                                  >
                                    See details →
                                  </Link>
                                  {linked.link && (
                                    <a
                                      href={linked.link}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="group inline-flex items-center gap-1 font-mono text-[11px] tracking-[.1em] uppercase text-text no-underline border-b border-white/30 pb-0.5 hover:border-white transition-colors"
                                    >
                                      <span>Visit</span>
                                      <FiArrowUpRight className="text-[12px] opacity-70 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
                                    </a>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* ──────────── OPEN SOURCE ──────────── */}
      <section id="open-source" className="section-pad border-b border-border">
        <Reveal className="mb-[clamp(32px,5vw,56px)]">
          <div className="mono-label mb-4">04 — Open source</div>
          <h2 className="m-0 font-bold" style={{ fontSize: 'clamp(34px,4.5vw,64px)', lineHeight: 1 }}>
            Merged upstream
          </h2>
        </Reveal>
        <ul className="m-0 list-none p-0 border-t border-border">
          {mergedPRs.map((pr) => (
            <li key={pr.href} className="border-b border-border">
              <a
                href={pr.href}
                target="_blank"
                rel="noreferrer"
                className="group flex min-h-[72px] items-center justify-between gap-4 py-3 no-underline text-current hover:bg-white/[0.02] transition-colors"
              >
                <span className="flex flex-col gap-1">
                  <span className="font-bold text-text-bright" style={{ fontSize: 'clamp(20px,2.4vw,30px)', letterSpacing: '-0.03em' }}>{pr.name}</span>
                  <span className="font-mono text-[10px] tracking-[.1em] text-text-muted">{pr.detail}</span>
                </span>
                <span className="inline-flex items-center gap-2 font-mono text-[11px] text-text border border-border-strong rounded-full px-3 py-1.5">
                  {pr.number}
                  <FiArrowUpRight className="opacity-60 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
                </span>
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-4 mb-0 font-mono text-[11px] tracking-[.08em] text-text-dim">+ 4 more pull requests open</p>
      </section>

      {/* ──────────── TESTIMONIALS + CLIENTS ──────────── */}
      <section id="trust" className="section-pad border-b border-border">
        <Reveal className="mb-[clamp(40px,6vw,72px)]">
          <div className="mono-label mb-4">05 — Word of mouth</div>
          <h2 className="m-0 font-bold" style={{ fontSize: 'clamp(34px,4.5vw,64px)', lineHeight: 1 }}>
            Clients say
          </h2>
        </Reveal>

        <div className="grid gap-px [grid-template-columns:repeat(auto-fit,minmax(280px,1fr))]" style={{ background: 'var(--color-border)' }}>
          {testimonials.map((t) => (
            <Reveal key={t.name}>
              <figure className="m-0 h-full p-7 md:p-9 bg-bg flex flex-col justify-between gap-8 hover:bg-white/[0.02] transition-colors">
                <blockquote className="m-0 text-text-muted" style={{ fontSize: 15, lineHeight: 1.7, textWrap: 'pretty' }}>
                  “{t.quote}”
                </blockquote>
                <figcaption>
                  <div className="font-semibold text-text text-[14px]">{t.name}</div>
                  <div className="font-mono text-[10px] tracking-[.14em] uppercase text-text-faint mt-1.5">{t.role}</div>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>

        {/* client wall */}
        <Reveal className="mt-[clamp(32px,4vw,56px)] pt-8 border-t border-border">
          <div className="flex flex-wrap items-baseline gap-x-[clamp(28px,5vw,64px)] gap-y-4">
            <span className="font-mono text-[10px] tracking-[.2em] text-text-faint uppercase">Shipped for</span>
            {['PickleRage', 'Bhumi Developers', 'BD Buildcon', 'Mann Beauty Studio', 'Hare Krishna', 'Taste of Punjab'].map((c) => (
              <span key={c} className="font-bold text-text-dim hover:text-text transition-colors" style={{ fontSize: 'clamp(17px,2vw,24px)', letterSpacing: '-0.02em' }}>
                {c}
              </span>
            ))}
          </div>
        </Reveal>
      </section>

      {/* ──────────── F1 RACING TEASER ──────────── */}
      {/* Hidden on phones — the 3D teaser and heatmap don't earn their weight there. */}
      <section id="drive" className="hidden sm:block section-pad border-b border-border">
        <Reveal className="mb-[clamp(32px,4vw,56px)]">
          <div className="mono-label mb-4">06 — Off the clock</div>
          <h2 className="m-0 font-bold" style={{ fontSize: 'clamp(34px,4.5vw,64px)', lineHeight: 1 }}>
            Work is monochrome.<br />Play isn't.
          </h2>
        </Reveal>
        <Reveal>
          <div ref={teaserRef}>
            {teaserNear ? (
              <Suspense fallback={<div className="h-[340px] md:h-[440px] rounded-2xl border border-border bg-surface" />}>
                <DriveTeaser />
              </Suspense>
            ) : (
              <div className="h-[340px] md:h-[440px] rounded-2xl border border-border bg-surface" />
            )}
          </div>
        </Reveal>
      </section>

      {/* ──────────── GITHUB ACTIVITY ──────────── */}
      <div className="hidden sm:block">
        <GithubActivity />
      </div>

      {/* ──────────── CONTACT ──────────── */}
      <section id="contact" style={{ padding: 'clamp(100px,12vw,180px) clamp(20px,6vw,96px)' }}>
        <Reveal>
          <div className="mono-label mb-6"><span className="sm:hidden">06</span><span className="hidden sm:inline">08</span> — Contact</div>
          <div className="flex items-center gap-4 sm:gap-6 flex-wrap">
            <a
              href="mailto:1080patelharshil@gmail.com"
              className="block text-text-bright no-underline break-words hover:underline"
              style={{
                fontSize: 'clamp(26px,4.6vw,72px)',
                fontWeight: 700,
                letterSpacing: '-0.04em',
                lineHeight: 1.05,
                textDecorationThickness: '2px',
                textUnderlineOffset: '8px',
              }}
            >
              1080patelharshil@gmail.com
            </a>
            <CopyButton text="1080patelharshil@gmail.com" />
          </div>
          <a
            href="/contact"
            className="sm:hidden mt-8 flex h-[52px] items-center justify-center rounded-[4px] bg-text text-bg no-underline text-[14px] font-semibold"
          >
            Get in touch
          </a>
          <div className="flex flex-wrap gap-7 mt-12">
            <a
              href="https://github.com/Marshmellow31"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono text-[12px] tracking-[.12em] text-text-dim no-underline hover:text-text transition-colors"
            >
              <span>GITHUB</span>
              <FiArrowUpRight className="text-[13px]" aria-hidden="true" />
            </a>
            <a
              href="https://linkedin.com/in/harshil-patel-5a7373333"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono text-[12px] tracking-[.12em] text-text-dim no-underline hover:text-text transition-colors"
            >
              <span>LINKEDIN</span>
              <FiArrowUpRight className="text-[13px]" aria-hidden="true" />
            </a>
            <div className="font-mono text-[12px] tracking-[.12em] text-text-faint">
              BHARUCH, GUJARAT — IN
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
