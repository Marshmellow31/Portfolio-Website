import { Reveal } from './Reveal/Reveal';

const DIR = '/projects/paymatrix/2026-12';

/* Captured from the public demo in December 2026. */
const screens = [
  { file: 'home', h: 1608, title: 'Home', text: 'What you owe and who owes you, across every group and currency.' },
  { file: 'group', h: 1608, title: 'Group', text: 'One trip, one screen: expenses, balances, charts and history.' },
  { file: 'expense', h: 1608, title: 'Expense', text: '₹1,864.50 across four people, exact to the paisa.' },
  { file: 'balances', h: 1608, title: 'Balances', text: 'The fewest payments that settle the whole group.' },
  { file: 'who-pays-whom', h: 1655, title: 'As a picture', text: 'The same debts drawn as arrows between friends.' },
  { file: 'settle', h: 1608, title: 'Settle up', text: 'One net payment that clears several groups at once.' },
  { file: 'spending', h: 1608, title: 'Spending', text: 'Your own share of every bill, plus private expenses.' },
  { file: 'insights', h: 1608, title: 'Insights', text: 'Week, month or year, with control over what counts.' },
];

export default function PayMatrixScreens() {
  return (
    <Reveal>
      <h2 className="m-0 mb-8 font-bold" style={{ fontSize: 'clamp(28px,3.4vw,48px)', lineHeight: 1.05 }}>
        The app today
      </h2>
      <ul
        tabIndex={0}
        aria-label="paymatrix screens"
        data-lenis-prevent-touch
        className="heatmap-scroll -mx-[clamp(20px,6vw,96px)] my-0 flex list-none snap-x snap-proximity gap-[clamp(16px,2vw,28px)] overflow-x-auto px-[clamp(20px,6vw,96px)] pb-6 [scroll-padding-inline:clamp(20px,6vw,96px)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
      >
        {screens.map((s) => (
          <li key={s.file} className="w-[min(64vw,250px)] flex-none snap-start">
            <img
              src={`${DIR}/${s.file}.webp`}
              alt={`paymatrix ${s.title} screen with fictional demo data`}
              width={780}
              height={s.h}
              loading="lazy"
              decoding="async"
              className="block aspect-[780/1608] h-auto w-full rounded-[22px] border border-[#3f3f46] object-cover object-top"
            />
            <div className="mt-4 text-[15px] font-semibold text-text-bright">{s.title}</div>
            <p className="m-0 mt-1 text-[13.5px] leading-relaxed text-text-muted">{s.text}</p>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}
