import { PAYMATRIX_PLAY_STORE_URL } from './paymatrixLinks.js';
import { projectAdditions } from './project-additions.js';

/* ─── Project items for the sphere (Interactive) ─── */
export const items = [
  ...projectAdditions.map(({ image, github, title, description }) => ({ image, link: github, title, description })),
  {
    image: '/projects/paymatrix/2026-12/home.webp',
    link: 'https://paymatrixapp.online/',
    title: 'paymatrix',
    description: 'Deterministic expense sharing & settlement engine'
  },

  {
    image: '/projects/esp32ac.svg',
    link: 'https://github.com/Marshmellow31/Smart-AC-Dashboard',
    title: 'ESP32 Smart AC',
    description: 'IR-controlled smart AC on a chip'
  },
  {
    image: '/projects/ascend.webp',
    link: 'https://ascend-iota-lac.vercel.app/',
    title: 'Ascend',
    description: 'Gamified productivity PWA'
  },
  {
    image: '/projects/playhub.webp',
    link: '#projects',
    title: 'PlayHub',
    description: 'Court & venue booking'
  },

  {
    image: '/projects/picklerage.webp',
    link: 'https://www.picklerage.in/',
    title: 'PickleRage',
    description: 'Pickleball venue & restaurant'
  },
  {
    image: '/projects/bhumi.svg',
    link: 'https://www.bhumidevelopers.co.in/',
    title: 'Bhumi Developers',
    description: 'Corporate real estate site'
  },
  {
    image: '/projects/mannbeauty.webp',
    link: '#projects',
    title: 'Mann Beauty Studio',
    description: 'Luxury salon loyalty PWA'
  },
  {
    image: '/projects/bdbuildcon.svg',
    link: 'https://www.bdbuildcon.com/',
    title: 'BD Buildcon',
    description: 'Industrial EPC contractor site'
  },
  {
    image: '/projects/attendance.webp',
    link: '#projects',
    title: 'Attendance Manager',
    description: 'Staff attendance for Mann Beauty Studio'
  },
  {
    image: '/projects/navigator.webp',
    link: '#projects',
    title: 'Navigator+',
    description: 'Native Android GPS dashboard'
  },
  {
    image: '/projects/harekrishna.webp',
    link: '#projects',
    title: 'Hare Krishna',
    description: 'Restaurant website'
  },
  {
    image: '/projects/tasteofpunjab.webp',
    link: '#projects',
    title: 'Taste of Punjab',
    description: 'Digital QR Menu'
  },
  {
    image: '/projects/counter-uas-research-white.webp',
    link: '#projects',
    title: 'Counter-UAS Research',
    description: 'Verified swarm integrity & clearance research'
  }
];

/* ─── Internship credentials ───
   One certificate and one letter, both issued by Bhumi Developers / BD Buildcon
   LLP for the same two-month internship and both covering both websites — so
   the pair hangs off each of the two internship projects. */
export const internshipCredentials = {
  issuer: 'Bhumi Developers / BD Buildcon LLP',
  period: '19 May 2026 — 25 July 2026',
  ref: 'BD/INT/2026/001',
  signatories: 'Kiran Majmudar (Chairman & Founder) · Avik Majmudar (Director)',
  documents: [
    { label: 'Internship Certificate', href: '/credentials/bd-buildcon-internship-certificate.pdf' },
    { label: 'Letter of Recommendation', href: '/credentials/bd-buildcon-letter-of-recommendation.pdf' },
  ],
};

/* ─── Selected Work — monochrome redesign, one case study per project ───
   Each entry drives both the /projects list and the /projects/:slug page. */
const selectedWorkRaw = [
  {
    slug: 'paymatrix',
    group: 'product',
    weight: 'feature',
    title: 'paymatrix',
    year: '2026',
    role: 'Web and Android · Team of four',
    type: 'Flagship Product',
    /* 1200×630 social card, cut from the same screens as the cover. */
    image: '/projects/paymatrix/2026-12/og.jpg',
    /* Captured December 2026 from the public demo, which only holds fictional
       data. The case study shows them through PayMatrixScreens. */
    images: [
      '/projects/paymatrix/2026-12/cover.webp',
      '/projects/paymatrix/2026-12/home.webp',
      '/projects/paymatrix/2026-12/group.webp',
      '/projects/paymatrix/2026-12/balances.webp',
      '/projects/paymatrix/2026-12/insights.webp',
    ],
    description: 'Flagship shared-expense app for India: a React 19 web app and a native Kotlin Android app on one Supabase Postgres ledger. Exact splits, receipt scanning, budgets, spending insights and UPI handoff.',
    problem: 'Splitting money between friends fails in three predictable ways: floating-point drift makes shares not add up to the total, two phones editing at once overwrite each other, and a payment app returning to the screen gets treated as proof that someone actually paid.',
    approach: 'paymatrix puts the guarantees in the database, not the screen. Every amount is whole paise, every write is one Postgres transaction that recomputes the shares on the server, and every retry replays a stored receipt instead of repeating the change. The clients are thin: they preview, queue offline changes, and hand payment off to the person’s own UPI app.',
    features: [
      ['Exact paise splits', 'Equal, exact, percentage, share-based and itemized splits, with multiple payers. Largest-remainder allocation makes 10,001 paise across three people 3,334 / 3,334 / 3,333, and the totals always reconcile.'],
      ['Receipt scanning', 'Up to four photos of a long bill go to Gemini once under a server-side quota. Only the structured text comes back; the photo is never stored. Tax, charges and discount follow what each person ate.'],
      ['UPI handoff, not UPI proof', 'A QR plus copy-UPI-ID hands off to the person’s own bank app. Returning from that app does not mark anything paid; a settlement is recorded only when the payer confirms.'],
      ['Offline-safe edits', 'A durable outbox queues changes offline and sends them in order with a stable operation id, so a retry can never double-post an expense.'],
      ['Web and native Android', 'One React 19 PWA and one Kotlin / Jetpack Compose app share the same database, error messages, translations (English, Hindi, Gujarati) and money test vectors.'],
      ['Spending and budgets', 'A Spending tab adds up your share across every group, by week, month or year, next to private expenses only you can see. Budgets work per group, per person, per day or per category.'],
      ['One payment for many groups', 'When you owe the same person in several groups, paymatrix offers the net amount as a single payment and settles each group from it.'],
      ['Live groups', 'Realtime broadcasts a revision number per group, so every member sees changes without polling, and edits that collide surface a version conflict for review instead of silently overwriting.'],
    ],
    build: [
      ['Money is whole paise, enforced in three languages', 'Splits use largest-remainder allocation. The same rule is written in SQL, JavaScript and Kotlin, and all three are checked against shared golden test vectors so they cannot drift apart. A commit-time trigger rejects any expense whose payers, splits and total disagree.'],
      ['The server is the source of truth', 'Clients can only call cmd.* Postgres functions. Each one runs in a single transaction: verify the caller, lock the group, validate, recompute shares in bigint, write, update balances, append an immutable audit event. Client-computed shares are previews and are never trusted.'],
      ['Retries are safe by design', 'Every command carries an operation id. The server stores a receipt, so the same id returns the stored result, and the same id with a different payload is rejected. Edits carry the version they started from, so a collision is shown instead of overwritten.'],
      ['Privacy built into the AI features', 'Bill photos are sent to Gemini once and never kept. The Ask feature sends no real names, reads data with the caller’s own token, refuses any answer that quotes an amount paymatrix did not compute, and stores neither question nor answer.'],
      ['A planned move from Firestore to Supabase', 'The app began on Firebase. It was rebuilt on Postgres through a rehearsed direct cutover: Firebase kept for sign-in and push, the old Firestore data frozen as a protected recovery copy, and the new clients opened only after balances reconciled.'],
    ],
    achievements: [
      ['Live on Google Play', 'A native Android app on Google Play, plus an installable web app at paymatrixapp.online.'],
      ['One ledger, two native clients', 'React 19 and Kotlin / Jetpack Compose over the same database, sharing error messages, translations and money rules.'],
      ['Verified by tests, not screenshots', '62 database, 49 web and 50 Android test files, and shared money test vectors that pin all three allocation implementations.'],
      ['Built to evolve', '84 database migrations and 529 commits between March and December 2026, including multi-currency support and Hindi and Gujarati interfaces.'],
      ['Built by a team of four', 'Harshil Patel on web and Android, Yash Sejani on backend and offline sync, Meet Kapadia on the admin panel, and Shubham Chhatbar on security.'],
      ['Contributor-ready', 'A contributor guide, a local CI stack that reproduces the pipeline on one machine, and avatar artwork tracked with a per-asset license record.'],
    ],
    outcome: 'Available on Google Play for Android and on the web at paymatrixapp.online. Receipt scanning, precise splits, spending insights and user-confirmed settlements in one flow, backed by a ledger designed so the numbers always add up.',
    stack: ['React 19', 'Kotlin / Jetpack Compose', 'Supabase Postgres', 'Firebase Auth', 'Gemini'],
    link: 'https://paymatrixapp.online/',
    github: 'https://github.com/Marshmellow31/paymatrix-showcase',
    playStore: PAYMATRIX_PLAY_STORE_URL,
    instagram: 'https://www.instagram.com/paymatrixapp/',
    live: true,
  },
  {
    slug: 'lidar-recovery',
    group: 'research',
    weight: 'feature',
    title: 'GPS-Denied Drone Navigation',
    year: '2026',
    role: 'Research · Three-author study',
    type: 'LiDAR Odometry Research',
    image: '/projects/lidar-recovery/02-operating-points.webp',
    images: [
      '/projects/lidar-recovery/02-operating-points.webp',
      '/projects/lidar-recovery/01-corridor.webp',
      '/projects/lidar-recovery/03-strata.webp',
    ],
    imageNote: 'Figures from the study repository. Every result comes from simulated corridors and simulated sensing.',
    description: 'When a drone flies through a featureless corridor, LiDAR odometry can fail silently. This study asks whether one fixed geometric health rule can tell when the estimate is trustworthy again, across two different estimators.',
    problem: 'Without GPS, a drone leans on LiDAR odometry. In a smooth corridor there is nothing to measure progress against, so the estimate drifts while still looking healthy. Declaring recovery too early is as risky as missing it.',
    approach: 'Matched pairs of simulated corridors, identical except for a few small features, were run through FAST-LIO and Point-LIO. Two frozen health rules then had to call recovery without being retuned for either estimator, and each call was scored against known ground truth.',
    features: [
      ['192 completed estimator runs', '48 matched geometry pairs, each run with and without features in both FAST-LIO and Point-LIO.'],
      ['Frozen before scoring', 'Thresholds and the protocol were locked before the final cohort, so the result is a real transfer test rather than a fit.'],
      ['An honest trade-off', 'The directional rule declared more recoveries in FAST-LIO, but with more false-healthy calls and a longer delay. It did not carry over cleanly to Point-LIO.'],
      ['Reproducible package', 'Recorded streams, hashes and offline dependencies let anyone rebuild the reports, the figures and all 192 policy-event rows.'],
    ],
    outcome: 'FAST-LIO truly recovered in 46 of 48 corridor runs and Point-LIO in 32 of 48, and no single fixed rule read both reliably. The manuscript is an unpublished draft, simulation only, with no physical flight validation. Authors: Harshil Patel, Daksha Lingampeta and Nisarg Vyas.',
    stack: ['Python', 'FAST-LIO', 'Point-LIO', 'ROS', 'LaTeX'],
    link: null,
    github: 'https://github.com/Marshmellow31/gps-denied-drone-navigation',
    live: false,
    statusLabel: 'RESEARCH DRAFT',
  },
  {
    slug: 'smart-rag',
    group: 'research',
    weight: 'feature',
    title: 'SMART Multi-Agent RAG',
    year: '2026',
    role: 'Research implementation · Python',
    type: 'Course Research',
    image: '/projects/smart-rag/01.webp',
    images: ['/projects/smart-rag/01.webp', '/projects/smart-rag/02.webp', '/projects/smart-rag/03.webp'],
    imageNote: 'Screens from the public project site. The step-through questions are illustrative runs.',
    description: 'A runnable version of the SMART four-agent retrieval paper (Yue et al., AAAI 2025), extended with checks for guesses hidden in search queries and for documents that impersonate an agent.',
    problem: 'SMART checks that evidence is copied faithfully and that citations are real. It does not check what the model puts into its own search queries, or whether a retrieved page contains text that looks like another agent speaking.',
    approach: 'Rebuilt the pipeline with a prompted hosted model in place of the fine-tuned one, over a scaled-down Wikipedia corpus. Then added a feedback loop from the Fact Locator to the Intent Reconstructor, plus guards on the queries and on the shared text channel.',
    features: [
      ['Four roles, one trajectory', 'Reconstructor, retriever, locator and generator write to a single shared text, following the paper.'],
      ['Verified evidence spans', 'Each quoted fact is checked against the source document, and each citation against the facts marked relevant.'],
      ['Intent provenance guard', 'Flags names, numbers and options in a query that came from neither the question nor verified evidence.'],
      ['Feedback loop', 'Low retrieval confidence or an unanswered intent sends the pipeline back to search again, within a fixed round budget.'],
    ],
    outcome: 'A working implementation with an interactive explainer anyone can step through. The original model training is not reproduced and the corpus is smaller, so its scores are not comparable with the paper.',
    stack: ['Python', 'FAISS', 'Sentence embeddings', 'Groq API'],
    link: 'https://ai-research-project-delta.vercel.app/',
    github: null,
    live: true,
  },
  {
    slug: 'gps-spoofing-research',
    group: 'research',
    weight: 'feature',
    title: 'Counter-UAS Research',
    year: '2026',
    role: 'Research · UAV Security',
    type: 'Research Project',
    image: '/projects/counter-uas-research-white.webp',
    images: ['/projects/counter-uas-research-white.webp'],
    description: 'RAC-SRPL detects formation-preserving GNSS spoofing through randomized authenticated anchor audits; VERGE-CUAS studies uncertainty-aware, collision-conscious clearance of partially responsive drone swarms. Seeded position-domain simulations provide reproducible evidence; hardware validation remains future work.',
    problem: 'A coordinated GNSS spoofing attack can move an entire drone swarm while preserving pairwise distances, so relative range checks still look normal. Even a fixed audited leader can become a blind spot: rotate the formation around that sentinel and the leader remains unchanged while the rest of the swarm drifts toward sensitive airspace.',
    approach: 'The research now has two reproducible tracks in one package. RAC-SRPL detects and bounds absolute swarm displacement with sparse randomized authenticated ground-anchor challenges, then only permits recovery when the Swarm Rigid-Transform Protection Level is finite. VERGE-CUAS models the defensive side: bounded control nudges responsive intruders toward verified exits, identifies resistant members, and issues clearance only when the full protected zone is certified under uncertainty and packet loss.',
    features: [
      ['Formation-preserving threat model', 'Shows why pairwise inter-UAV ranging cannot observe a common rigid translation or rotation of the swarm.'],
      ['Fixed-sentinel blind spot', 'Constructs the case where a permanently audited leader stays unchanged while the rest of the formation rotates around it.'],
      ['Randomized anchor challenges', 'Selects both the audited swarm member and anchor subset unpredictably, then compares GNSS against surveyed-anchor position estimates.'],
      ['SRPL-gated recovery', 'Computes an absolute Swarm Rigid-Transform Protection Level and treats it as infinite until the audit history makes the transform observable.'],
      ['Reproducible RAC-SRPL evidence', 'Position-domain Monte Carlo results report random-member auditing detecting rigid attacks that relative-only and fixed-sentinel checks miss.'],
      ['VERGE-CUAS clearance simulator', 'Models risk-aware eviction of responsive drones from a protected zone while preserving separation and flagging resistant members.'],
      ['7,100 seeded VERGE-CUAS trials', 'Includes main comparisons, ablations, and sensitivity sweeps; the strongest result is the verification layer, while static route-risk assignment is reported as mixed.'],
      ['Safety-first validation boundary', 'The package stays in simulation, recorded data, cabled RF, or shielded-test territory and does not provide RF spoofing or jamming instructions.'],
    ],
    outcome: 'The latest repository packages two IEEE-style research manuscripts and reproducibility materials. RAC-SRPL contributes a randomized anchor-audit detector and absolute swarm protection bound for formation-preserving GNSS spoofing. VERGE-CUAS contributes a verifiable clearance simulator whose completed computational study covers 7,100 deterministic seeded trials. The repo is explicit that these are position-domain simulations, with hardware-in-the-loop testing, calibrated tracking errors, institutional approval, and independent review still required before publication or deployment claims.',
    stack: ['Python', 'NumPy', 'pandas', 'Matplotlib', 'LaTeX', 'Monte Carlo simulation'],
    link: null,
    github: null,
    paper: '/verge-cuas-ieee-paper.pdf',
    live: false,
    statusLabel: 'RESEARCH',
  },
  ...projectAdditions,
  {
    slug: 'esp32-smart-ac',
    group: 'product',
    weight: 'feature',
    title: 'ESP32 Smart AC',
    year: '2026',
    role: 'Hardware · Firmware · Full-Stack',
    type: 'Personal Product',
    image: '/projects/esp32ac.svg',
    images: [
      '/projects/esp32/esp32-dashboard-01.webp',
      '/projects/esp32/esp32-dashboard-02.webp',
      '/projects/esp32/esp32-dashboard-03.webp',
    ],
    description: 'A ~₹600 build that turns a basic Samsung split AC into a flagship-grade smart AC — Wi-Fi control, scheduling, sleep curves, energy tracking, and Alexa/Google voice, all served from a single ESP32.',
    problem: 'Smart ACs cost a fortune, and a perfectly good "dumb" AC isn\'t worth replacing just to control it from a phone. The intelligence lives in a plastic remote that gets lost behind the couch — there\'s no way to start cooling before you get home, schedule it, or see what it costs to run.',
    approach: 'The AC already has a wireless interface: its IR remote. I used an ESP32 with a single IR LED to impersonate the Samsung remote over 38 kHz IR, then built a dependency-free web app that runs on the device itself and serves flagship-level automation over local Wi-Fi — no hub, no cloud, no subscription. The firmware is a clean single-owner architecture where one module is the sole source of truth and the only thing that touches the IR pin.',
    features: [
      ['On-device web app', 'A vanilla-JS PWA served gzipped from the ESP32\'s own flash — installable, offline-capable, reachable at http://ac-controller/ on the LAN.'],
      ['Full climate control', 'Power, temperature, mode, and fan, plus one-tap presets — everything the physical remote does, from any phone.'],
      ['Schedules & sleep curves', 'Countdown timers, weekly schedules, and multi-step programs like "60 min @24° → 25° → 26° → off" that resume after a reboot.'],
      ['Energy & cost model', 'Tracks commanded on-time to project a live 24-hour cost timeline and 30-day kWh/₹ stats — honest about IR being write-only.'],
      ['"Manual wins" precedence', 'Manual and voice commands pause schedules for a hold window, while timers and safety auto-off deliberately bypass it — product logic, not just code.'],
      ['Voice control', 'Optional Alexa and Google Home integration via Sinric Pro, bridged bidirectionally so the app and cloud stay in sync.'],
    ],
    outcome: 'A basic Samsung AC now schedules itself, tracks its own running cost, and answers to my phone and voice — built for the price of two pizzas, and fully open-source so anyone can clone it.',
    stack: ['ESP32', 'C++ / Arduino', 'PlatformIO', 'Vanilla JS PWA'],
    link: null,
    github: 'https://github.com/Marshmellow31/Smart-AC-Dashboard',
    live: false,
    statusLabel: 'IN DAILY USE',
  },
  {
    slug: 'picklerage',
    group: 'client',
    weight: 'feature',
    title: 'PickleRage',
    year: '2026',
    role: 'Freelance — Design & Build',
    type: 'Client Work',
    image: '/projects/picklerage.webp',
    images: [
      '/projects/picklerage/01.webp',
      '/projects/picklerage/02.webp',
      '/projects/picklerage/03.webp',
      '/projects/picklerage/04.webp',
    ],
    description: 'Marketing website for a pickleball venue & restaurant with premium animation and SEO.',
    problem: 'A new pickleball venue and restaurant needed to stand out in a fast-growing sports-cafe market where every competitor\'s website looks like the same template — and it needed to rank locally from day one.',
    approach: 'Designed and built a motion-first marketing site: scroll-driven reveals, kinetic type, and court photography treated like editorial spreads. Under the hood it\'s a fast React 19 SPA with route-level code splitting and SEO meta done properly per page.',
    features: [
      ['Premium motion design', 'Framer Motion choreography on every section — reveals, parallax, and hover states that feel engineered, not decorated.'],
      ['Local SEO foundation', 'Structured data, per-route meta, and performance tuned for Core Web Vitals so the venue ranks for local searches.'],
      ['Content-flexible sections', 'Pricing, events, and coaching blocks the owners can extend without redesign.'],
    ],
    outcome: 'Delivered as the venue\'s primary web presence and booking funnel entry point.',
    stack: ['React 19', 'React Router v7', 'Framer Motion'],
    link: 'https://www.picklerage.in/',
    github: null,
    live: true,
  },
  {
    slug: 'bhumi-developers',
    credentials: internshipCredentials,
    group: 'internship',
    weight: 'feature',
    title: 'Bhumi Developers',
    year: '2026',
    role: 'Web Development Intern',
    type: 'Internship',
    image: '/projects/bhumi.svg',
    images: [
      '/projects/bhumi-gallery/01.webp',
      '/projects/bhumi-gallery/02.webp',
      '/projects/bhumi-gallery/03.webp',
    ],
    description: 'Corporate site and project portfolio for a real-estate firm — Lenis smooth scroll, 3D elements, PDF brochures.',
    problem: 'A real-estate firm with serious projects had no web presence to match — buyers judged them against national developers whose sites feel premium.',
    approach: 'Built a corporate site that borrows the language of high-end property marketing: Lenis smooth scrolling, subtle 3D elements, and a project portfolio where each development gets its own gallery and downloadable PDF brochure.',
    features: [
      ['Project portfolio system', 'Each development has its own page with galleries, specs, and location context.'],
      ['PDF brochure pipeline', 'Print-quality brochures served per project for the sales team to share.'],
      ['Premium scroll feel', 'Lenis smooth scrolling and scroll-linked reveals across the whole site.'],
    ],
    outcome: 'Shipped as the firm\'s official corporate site during my internship.',
    stack: ['Next.js', 'React 19', 'Framer Motion'],
    link: 'https://www.bhumidevelopers.co.in/',
    github: null,
    live: true,
  },
  {
    slug: 'bd-buildcon',
    credentials: internshipCredentials,
    group: 'internship',
    weight: 'feature',
    title: 'BD Buildcon',
    year: '2026',
    role: 'Web Development Intern',
    type: 'Internship',
    image: '/projects/bd-buildcon/og.jpg',
    images: [
      '/projects/bd-buildcon/01-home.webp',
      '/projects/bd-buildcon/02-build-sequence.webp',
      '/projects/bd-buildcon/03-projects.webp',
      '/projects/bd-buildcon/04-structure-phase.webp',
      '/projects/bd-buildcon/05-services.webp',
    ],
    description: 'Corporate site for a turnkey industrial EPC contractor. A 3D building goes up as you scroll, next to a gallery of completed plants and a direct enquiry flow.',
    problem: 'An industrial EPC contractor needed to present decades of turnkey projects to procurement teams — an audience that wants proof and specifics, not marketing fluff.',
    approach: 'Built a TypeScript Next.js site around the work itself. Each project card shows sector, client, scope and year, so a procurement engineer can spot a comparable plant quickly. The construction process is a WebGL scene tied to scroll: foundation, structure, envelope, services, handover.',
    features: [
      ['Scroll-built 3D tower', 'A crane raises the building phase by phase as the visitor scrolls, with a live progress readout beside it.'],
      ['Project gallery with detail pages', 'Completed plants listed with sector, client, scope, location and year.'],
      ['Protected enquiry form', 'Validated on the server, with spam checks, before the message is emailed to the sales team.'],
      ['Employee area', 'One page that sends staff to the company ERP and email.'],
      ['Custom motion components', 'A small reusable animation kit keeps the industrial content feeling alive without a framework of one-offs.'],
    ],
    outcome: 'Live at bdbuildcon.com, delivered as part of my internship.',
    stack: ['Next.js', 'TypeScript', 'React Three Fiber', 'GSAP', 'Lenis'],
    link: 'https://www.bdbuildcon.com/',
    github: null,
    live: true,
  },
  {
    slug: 'playhub',
    group: 'client',
    weight: 'feature',
    title: 'PlayHub',
    year: '2026',
    role: 'Freelance — Full-Stack',
    type: 'Client Work',
    image: '/projects/playhub.webp',
    images: [
      '/projects/playhub/01.webp',
      '/projects/playhub/02.webp',
      '/projects/playhub/03.webp',
      '/projects/playhub/04.webp',
      '/projects/playhub/05.webp',
      '/projects/playhub/06.webp',
      '/projects/playhub/07.webp',
      '/projects/playhub/08.webp',
      '/projects/playhub/09.webp',
      '/projects/playhub/10.webp',
    ],
    description: 'Court booking app with Razorpay payments, Google Wallet passes, Leaflet maps, and a role-based admin dashboard.',
    problem: 'Court bookings at the venue ran on phone calls and a paper register — double bookings, no prepayment, and no view of utilization.',
    approach: 'A full booking platform: players pick a court and slot on a live availability grid, pay through Razorpay, and get a Google Wallet pass as their ticket. Staff manage everything from a role-based admin dashboard; Leaflet maps handle venue discovery.',
    features: [
      ['Live slot booking', 'Real-time availability grid backed by Firestore, so a taken slot disappears for everyone else.'],
      ['Razorpay payments', 'Prepaid bookings with server-verified payment capture.'],
      ['Google Wallet passes', 'Each booking issues a wallet pass with QR check-in.'],
      ['Role-based admin', 'Owners, managers, and staff each see exactly the controls they need.'],
      ['Capacitor build', 'Same codebase ships as an installable Android app.'],
    ],
    outcome: 'Full-stack booking system built end-to-end as a solo freelance engagement.',
    stack: ['React 19', 'TypeScript', 'Firebase', 'Capacitor'],
    link: null,
    github: null,
    live: false,
    statusLabel: 'CLIENT BUILD',
  },
  {
    slug: 'mann-beauty',
    group: 'client',
    weight: 'feature',
    title: 'Mann Beauty Studio',
    year: '2026',
    role: 'Freelance — Full-Stack',
    type: 'Client Work',
    image: '/projects/mannbeauty-gallery/01.webp',
    images: [
      '/projects/mannbeauty-gallery/01.webp',
      '/projects/mannbeauty-gallery/02.webp',
    ],
    description: 'Loyalty PWA replacing paper cards for a salon — phone auth, visual loyalty tracking, admin CRM.',
    problem: 'The salon ran loyalty on paper punch cards — customers lost them, staff couldn\'t verify them, and the owner had zero visibility into repeat business.',
    approach: 'Replaced the cards with a PWA customers add to their home screen: phone-number auth (no passwords for a non-technical audience), a visual loyalty tracker, and an admin CRM where staff log visits and the owner can see repeat visits.',
    features: [
      ['Phone-first auth', 'OTP login — the only identity a walk-in customer reliably has is their number.'],
      ['Visual loyalty tracking', 'Progress toward rewards shown as a filling card — instantly legible at the counter.'],
      ['Admin CRM', 'Visit logging, customer lookup, and retention stats for the owner.'],
      ['Installable PWA', 'Home-screen app with no app-store friction.'],
    ],
    outcome: 'A complete loyalty flow for customers and staff, built as a freelance engagement alongside the salon\'s attendance tool.',
    stack: ['React 19', 'Tailwind v4', 'Firebase v12'],
    link: null,
    github: null,
    live: false,
  },
  {
    slug: 'attendance-manager',
    group: 'client',
    weight: 'compact',
    title: 'Attendance Manager',
    year: '2026',
    role: 'Freelance — Full-Stack',
    type: 'Client Work',
    image: '/projects/attendance-gallery/01.webp',
    images: [
      '/projects/attendance-gallery/01.webp',
      '/projects/attendance-gallery/02.webp',
      '/projects/attendance-gallery/03.webp',
    ],
    description: 'Secret-key protected attendance dashboard with real-time sync and CSV exports for payroll — built for the same salon as Mann Beauty Studio.',
    problem: 'A small business tracked worker attendance in a notebook, then spent hours each month turning it into payroll numbers.',
    approach: 'A deliberately simple dashboard: a secret key instead of accounts (one shared device at the site), an interactive month grid for marking attendance, real-time sync so the owner sees updates from anywhere, and one-click CSV export shaped for payroll.',
    features: [
      ['Secret-key access', 'No account system to manage — a single rotating key gates the dashboard.'],
      ['Interactive month grid', 'Mark present/absent/half-day with one tap per worker per day.'],
      ['Payroll CSV export', 'Month-end export lands in exactly the shape payroll needs.'],
      ['Real-time sync', 'Zustand + Firestore keep every open device consistent.'],
    ],
    outcome: 'Turns a month of attendance marks into one payroll-shaped export.',
    stack: ['React 19', 'Zustand', 'Firebase'],
    link: null,
    github: null,
    live: false,
  },
  {
    slug: 'ascend',
    group: 'product',
    weight: 'feature',
    title: 'Ascend',
    year: '2025',
    role: 'Design · Frontend',
    type: 'Personal Product',
    image: '/projects/ascend.webp',
    images: [
      '/projects/ascend/01.webp',
      '/projects/ascend/02.webp',
      '/projects/ascend/03.webp',
      '/projects/ascend/04.webp',
      '/projects/ascend/05.webp',
      '/projects/ascend/06.webp',
    ],
    description: 'Gamified productivity PWA — XP and levels, Pomodoro, 24-week heatmaps, command palette.',
    problem: 'Todo apps track tasks but don\'t make you want to do them. The habit-forming mechanics that keep people in games are absent from the tools meant to run their lives.',
    approach: 'Ascend treats productivity like a game you\'re leveling in: tasks award XP, streaks compound, and a 24-week heatmap makes consistency visible the way GitHub\'s graph does for commits. Built in Svelte 5 as a frosted-glass PWA with a command palette for keyboard-first use.',
    features: [
      ['XP & levels', 'Completing tasks earns XP scaled by difficulty — progress you can feel.'],
      ['Pomodoro engine', 'Built-in focus timer that feeds session data back into your stats.'],
      ['24-week heatmaps', 'Long-horizon consistency view, GitHub-graph style.'],
      ['Command palette', 'Everything — add, complete, navigate — reachable without the mouse.'],
    ],
    outcome: 'My daily driver for task management, and my deepest dive into Svelte 5 runes.',
    stack: ['Svelte 5', 'Vite', 'Firebase', 'PWA'],
    link: 'https://ascend-iota-lac.vercel.app/',
    github: 'https://github.com/Marshmellow31/Ascend',
    live: true,
  },
  {
    slug: 'navigator-plus',
    group: 'product',
    weight: 'feature',
    title: 'Navigator+',
    year: '2025',
    role: 'Android Developer',
    type: 'Personal Product',
    image: '/projects/navigator-gallery/01.webp',
    images: [
      '/projects/navigator-gallery/01.webp',
      '/projects/navigator-gallery/02.webp',
    ],
    description: 'Native Android ride-tracking dashboard — stable live GPS speed and distance under background restrictions.',
    problem: 'Android kills background GPS aggressively — most ride trackers freeze, drift, or die mid-ride the moment the screen locks.',
    approach: 'Built a native Kotlin dashboard around a foreground service architected to survive Doze and OEM battery managers. Speed and distance come from a filtered fused-location stream, so the numbers stay stable at speed instead of jittering.',
    features: [
      ['Survives background restrictions', 'Foreground service + wake strategy keeps tracking alive through Doze and screen-off.'],
      ['Stable live telemetry', 'Filtered GPS gives smooth live speed, average speed, and distance.'],
      ['Compose dashboard', 'Glanceable ride UI built entirely in Jetpack Compose.'],
    ],
    outcome: 'A working personal ride tracker, and my deepest look at Android\'s background limits.',
    stack: ['Kotlin', 'Jetpack Compose'],
    link: null,
    github: null,
    live: false,
  },
  {
    slug: 'blockchain-audit-system',
    group: 'academic',
    weight: 'compact',
    title: 'Blockchain Audit System',
    year: '2026',
    role: 'Full-Stack Developer · Database Design',
    type: 'Academic · DBMS',
    image: '/projects/academic/blockchain-audit.png',
    images: ['/projects/academic/blockchain-home-2026.webp', '/projects/academic/blockchain-fraud.webp'],
    description: 'Blockchain-inspired DBMS audit dashboard with controlled transactions, hash-linked blocks, and integrity verification.',
    problem: 'A normal transaction table records the latest database state but does not make silent historical changes obvious. The academic brief called for a database-centered audit trail where tampering could be detected instead of merely logged.',
    approach: 'Built a React dashboard and Node.js backend around PostgreSQL/Supabase functions. Transactions are written through controlled operations, converted into hash-linked audit blocks, and checked by a verification function that detects a broken chain. This is a blockchain-inspired database design, not a decentralized blockchain network.',
    features: [
      ['Hash-linked audit blocks', 'Each audit block stores its own hash and the previous block hash, making historical changes detectable.'],
      ['Controlled fund transfers', 'Wallet and transfer operations validate balances before writing the transaction and its audit record.'],
      ['Database integrity checks', 'PostgreSQL functions create blocks and verify the full chain instead of leaving core rules in the interface.'],
      ['Operational dashboard', 'Wallets, transactions, blocks, fraud signals, and quick transfers are presented in one inspectable interface.'],
    ],
    outcome: 'Delivered a working academic DBMS system with a public dashboard and source repository, while keeping the blockchain claim scoped to tamper-evident database auditing.',
    stack: ['React 19', 'Node.js', 'Supabase', 'PostgreSQL'],
    link: 'https://dbms-project-2.vercel.app/dashboard',
    github: 'https://github.com/Marshmellow31/Blockchain_Audit_System',
    live: true,
  },
  {
    slug: 'airline-boarding-simulator',
    group: 'academic',
    weight: 'compact',
    title: 'Airline Boarding Simulator',
    year: '2025',
    role: 'Simulation Developer',
    type: 'Academic · OOP',
    image: '/projects/academic/airline-boarding.png',
    images: ['/projects/academic/airline-home-2026.webp', '/projects/academic/airline-status.webp'],
    description: 'Interactive airline operations simulator for flight selection, passenger check-in, boarding, and status tracking.',
    problem: 'A console-only airline system can demonstrate object-oriented structure, but it is difficult to see how passengers, flights, check-in states, and boarding events interact as one workflow.',
    approach: 'Presented the original C++ project concepts through a TypeScript web simulation with structured flight and passenger data, interactive controls, and a visible event log. The browser interface simulates the workflow; it does not execute the original C++ program.',
    features: [
      ['Flight operations', 'Select a flight, inspect its manifest, and move it through the boarding workflow.'],
      ['Passenger check-in', 'Manage passenger records and expose current check-in and boarding states.'],
      ['Boarding simulation', 'Run the selected flight through an interactive boarding sequence with visible state changes.'],
      ['Status and event logs', 'Track passenger state summaries and operational events as the simulation progresses.'],
    ],
    outcome: 'Turned an academic OOP exercise into a public, interactive demonstration while documenting the boundary between the C++ model and the web simulation.',
    stack: ['C++', 'TypeScript', 'React', 'Vite'],
    link: 'https://apk-6rso.vercel.app/',
    github: 'https://github.com/Marshmellow31/Airline-Boarding-System',
    live: true,
  },
  {
    slug: 'drone-no-fly-zone-simulator',
    group: 'academic',
    weight: 'compact',
    title: 'Drone No-Fly Zone Simulator',
    year: '2025',
    role: 'Simulation Developer · UAV Security',
    type: 'Academic · Simulation',
    image: '/projects/academic/drone-no-fly-zone.png',
    images: ['/projects/academic/drone-breach.webp', '/projects/academic/drone-no-fly-zone.png'],
    description: 'Educational simulator for drone geofencing, restricted-airspace breaches, telemetry, and spoofing-awareness scenarios.',
    problem: 'Drone restrictions and GPS-spoofing risks are hard to understand from static diagrams alone, especially when learners cannot see telemetry and protected-zone events evolve over time.',
    approach: 'Built a browser-based, simulation-only environment with protected zones, moving drone tracks, scenario controls, telemetry, and an event log. It demonstrates geofencing and threat concepts without interacting with real drones, radio systems, or GPS signals.',
    features: [
      ['Restricted-zone visualization', 'Shows drone tracks and protected regions in one operational map.'],
      ['Scenario controls', 'Switch between normal, breach, and spoofing-awareness scenarios and adjust simulation speed.'],
      ['Live telemetry', 'Displays simulated position, altitude, speed, heading, signal strength, and battery state.'],
      ['Safety-first boundary', 'Prominently states that every action is local simulation and has no real drone or RF capability.'],
    ],
    outcome: 'Presented as an IIIT Vadodara academic project and released as a public educational demo, separate from the later Counter-UAS research work.',
    stack: ['TypeScript', 'React', 'Vite'],
    link: 'https://drone-no-fly-zone-simulator.vercel.app/',
    github: 'https://github.com/Marshmellow31/Drone-No-Fly-Zone-Simulator',
    live: true,
  },
  {
    slug: 'hare-krishna',
    group: 'client',
    weight: 'compact',
    title: 'Hare Krishna',
    year: '2026',
    role: 'Freelance — Design & Build',
    type: 'Client Work',
    image: '/projects/hare-krishna/01-home.webp',
    images: ['/projects/hare-krishna/01-home.webp', '/projects/hare-krishna/02-thalis.webp'],
    description: 'Modern, performant restaurant website with animated sections and multi-page layout.',
    problem: 'The restaurant needed a digital presence to showcase their diverse menu and premium dining experience to customers.',
    approach: 'Built a responsive multi-page website focusing on high-quality visuals, smooth scroll animations, and clear calls-to-action for the menu and contact information.',
    features: [
      ['Animated UI', 'Scroll-driven reveals and modern hover states enhance the premium feel.'],
      ['Multi-page Structure', 'Dedicated sections for Home, Menu, About, and Contact for easy navigation.'],
      ['Responsive Design', 'Optimized for mobile devices to allow customers to easily view the menu on the go.']
    ],
    outcome: 'Delivered a complete digital storefront for the restaurant.',
    stack: ['HTML5', 'CSS3', 'JavaScript'],
    link: 'https://hare-krishna-nu.vercel.app/',
    github: null,
    live: true,
  },
  {
    slug: 'taste-of-punjab',
    group: 'client',
    weight: 'compact',
    title: 'Taste of Punjab',
    year: '2026',
    role: 'Freelance — Design & Build',
    type: 'Client Work',
    image: '/projects/taste-of-punjab/01.webp',
    images: ['/projects/taste-of-punjab/01.webp', '/projects/taste-of-punjab/02.webp'],
    description: 'Interactive Digital QR Menu with category tabs and fast vanilla JS rendering.',
    problem: 'The restaurant required a fast, easy-to-use digital menu accessible via QR code without requiring app downloads.',
    approach: 'Developed a lightweight single-page application using vanilla JavaScript for instant load times. Features a dual-tab navigation system for easy browsing of a large menu.',
    features: [
      ['Zero-dependency SPA', 'Built entirely with vanilla HTML/CSS/JS for maximum performance and minimal load time.'],
      ['Dual-tab Navigation', 'Super tabs (Starters, Mains, etc.) and sub-category pills make browsing extensive menus effortless.'],
      ['Dynamic Rendering', 'Menu data is loaded dynamically, making it easy to update prices and items without touching HTML.']
    ],
    outcome: 'Provided a seamless digital menu experience for dine-in customers.',
    stack: ['HTML5', 'CSS3', 'JavaScript'],
    link: 'https://taste-of-punjab-silk.vercel.app/',
    github: null,
    live: true,
  },
];

export const selectedWork = selectedWorkRaw.map((p, i) => ({
  ...p,
  num: String(i + 1).padStart(2, '0'),
  stackLine: p.stack.join(' · '),
  /* Tiles want a real screenshot, not a logo. `image` is still the logo mark
     for the sphere and og:image; `cover` is the first gallery shot when there
     is one, and falls back to the mark only for projects with no captures. */
  cover: p.images?.[0] || p.image,
  hasShot: Boolean(p.images?.length),
}));

export const getProjectBySlug = (slug) => selectedWork.find((p) => p.slug === slug);

/* ─── Sections for the /projects page ───
   Order here is the order on the page. Every project carries a `group` that
   points at one of these ids and a `weight` ('feature' | 'compact') that picks
   its card, so adding a project never means touching the page component. */
export const projectGroups = [
  {
    id: 'product',
    label: 'Products',
    title: 'Products I Built',
    blurb: 'Products I build because I want them to exist — from everyday tools to platforms still being refined.',
  },
  {
    id: 'hobby',
    label: 'Hobby & Experiments',
    title: 'Hobby & Experiments',
    blurb: 'Native tools, protocol research and unfinished ideas I explore out of curiosity. Each project states what works and what still needs verification.',
  },
  {
    id: 'internship',
    label: 'Internship',
    title: 'Internship',
    blurb: 'Corporate sites shipped during my web development internship in Bharuch, Gujarat.',
  },
  {
    id: 'research',
    label: 'Research',
    title: 'Research',
    blurb: 'Simulation and evaluation work on drone navigation and retrieval agents. Manuscripts are drafts, and each page states its limits.',
  },
  {
    id: 'client',
    label: 'Client Work',
    title: 'Client & Freelance',
    blurb: 'Paid builds for real businesses: booking platforms, loyalty CRMs, marketing sites, and internal tools.',
  },
  {
    id: 'academic',
    label: 'Academic',
    title: 'Academic Projects',
    blurb: 'Coursework turned into inspectable systems across databases, object-oriented design, and simulation.',
  },
].map((g) => {
  /* `weight` no longer picks a card — every rail card is the same size — but it
     still sorts the quicker builds to the end of their section. */
  const inGroup = selectedWork
    .filter((p) => p.group === g.id)
    .sort((a, b) => (a.weight === 'compact' ? 1 : 0) - (b.weight === 'compact' ? 1 : 0));
  return {
    ...g,
    projects: inGroup,
    features: inGroup.filter((p) => p.weight !== 'compact'),
    compacts: inGroup.filter((p) => p.weight === 'compact'),
    count: inGroup.length,
  };
}).filter((g) => g.count > 0);

/* ─── Capabilities grid (grouped stack, comma lists) ─── */
export const skillGroups = [
  { name: 'Languages', list: 'TypeScript, JavaScript, Python, C++, Java, Dart, Kotlin, SQL' },
  { name: 'Frontend', list: 'React 19, Next.js, Svelte 5, Tailwind CSS, Framer Motion, Three.js' },
  { name: 'Backend', list: 'Node.js, Express, Supabase, PostgreSQL, Firebase, MySQL' },
  { name: 'Mobile', list: 'Android (Kotlin), Flutter, PWA, Capacitor' },
  { name: 'AI / ML', list: 'Ollama, Claude API, Gemini Vision, Whisper STT, Embeddings' },
  { name: 'Tools', list: 'Git, GitHub Actions, Vercel, Docker, Vitest, ESLint' },
];

/* ─── Work History ─── */
export const workHistory = [
  {
    company: 'BHUMI DEVELOPERS',
    period: 'May – Jul 2026',
    role: 'WEB DEVELOPMENT INTERN',
    location: 'Bharuch, Gujarat',
    projects: [
      {
        name: 'CORPORATE WEBSITE',
        description: 'Corporate site and project portfolio for a real-estate firm. Lenis smooth scrolling, 3D elements, premium animations, PDF brochures.',
        stack: ['Next.js', 'React 19', 'Tailwind CSS', 'Framer Motion'],
        slug: 'bhumi-developers',
      }
    ]
  },
  {
    company: 'BD BUILDCON',
    period: 'May – Jul 2026',
    role: 'WEB DEVELOPMENT INTERN',
    location: 'Bharuch, Gujarat',
    projects: [
      {
        name: 'EPC CONTRACTOR WEBSITE',
        description: 'Corporate site for a turnkey industrial EPC contractor, with a 3D building that rises on scroll, a project gallery and a server-validated enquiry form.',
        stack: ['Next.js', 'TypeScript', 'Tailwind CSS', 'Lenis'],
        slug: 'bd-buildcon',
      }
    ]
  },
  {
    company: 'PICKLERAGE',
    period: 'May – Jun 2026',
    role: 'FREELANCE / CONTRACT DEVELOPER',
    location: 'Remote',
    projects: [
      {
        name: 'COURT BOOKING APP',
        description: 'Full-stack court booking application featuring payment gateway integration, digital wallet passes, interactive maps, and a comprehensive admin dashboard with role-based access.',
        stack: ['React 19', 'TypeScript', 'Firebase', 'Razorpay', 'Capacitor'],
        slug: 'playhub',
      },
      {
        name: 'MARKETING WEBSITE',
        description: 'High-performance marketing website with premium animations, SEO optimization, and dynamic routing for a pickleball venue.',
        stack: ['React 19', 'React Router v7', 'Tailwind CSS', 'Framer Motion'],
        slug: 'picklerage',
      }
    ]
  },
  {
    company: 'MANN BEAUTY STUDIO',
    period: 'May – Jun 2026',
    role: 'FULL-STACK DEVELOPER',
    location: 'Freelance',
    projects: [
      {
        name: 'SALON PWA & CRM',
        description: 'PWA designed to replace paper loyalty cards. Features phone auth, visual loyalty tracking, and a comprehensive admin CRM dashboard.',
        stack: ['React 19', 'Tailwind v4', 'Framer Motion', 'Firebase v12'],
        slug: 'mann-beauty',
      },
      {
        name: 'ATTENDANCE MANAGER',
        description: 'Secret-key protected attendance dashboard with real-time sync and CSV exports for salon staff payroll.',
        stack: ['React 19', 'Zustand', 'Firebase'],
        slug: 'attendance-manager',
      }
    ]
  },
  {
    company: 'HARE KRISHNA RESTAURANT',
    role: 'FREELANCE / CONTRACT DEVELOPER',
    location: 'Remote',
    projects: [
      {
        name: 'RESTAURANT WEBSITE',
        description: 'Designed and built a modern, responsive website with scroll-driven animations and a digital menu showcase.',
        stack: ['HTML5', 'CSS3', 'JavaScript'],
        slug: 'hare-krishna',
      }
    ]
  },
  {
    company: 'TASTE OF PUNJAB',
    role: 'FREELANCE / CONTRACT DEVELOPER',
    location: 'Remote',
    projects: [
      {
        name: 'DIGITAL QR MENU',
        description: 'Developed a high-performance, zero-dependency digital menu application with interactive categorization and fast rendering.',
        stack: ['HTML5', 'CSS3', 'JavaScript'],
        slug: 'taste-of-punjab',
      }
    ]
  }
];

/* ─── Skill categories ─── */
export const skills = {
  'Languages': ['TypeScript', 'JavaScript', 'Python', 'C++', 'Java', 'Dart', 'Kotlin', 'SQL'],
  'Frontend': ['React 19', 'Next.js', 'Svelte 5', 'Tailwind CSS', 'Framer Motion', 'Three.js'],
  'Backend': ['Node.js', 'Express', 'Supabase', 'PostgreSQL', 'Firebase', 'MySQL'],
  'Mobile': ['Android (Kotlin)', 'Flutter', 'PWA', 'Capacitor'],
  'AI / ML': ['Ollama', 'Claude API', 'Gemini Vision', 'Whisper STT', 'Embeddings'],
  'Tools': ['Git', 'GitHub Actions', 'Vercel', 'Docker', 'Vitest', 'ESLint'],
};

/* ─── Featured projects (legacy card data — kept for components that still use it) ─── */
export const projects = selectedWork.map((p) => ({
  title: p.title,
  description: p.description,
  stack: p.stack,
  link: p.link,
  github: p.github,
  image: p.image,
}));
