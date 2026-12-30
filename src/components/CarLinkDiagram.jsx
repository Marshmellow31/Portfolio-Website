import { Fragment } from 'react';
import { FiArrowDown, FiArrowLeft, FiArrowRight } from 'react-icons/fi';
import './CarLinkDiagram.css';

/* How the Cheetah app and the car talk. Written from the app's own code and
   protocol notes (docs/architecture.md and docs/protocol-new.md there), so keep
   it in step with them. Readings run left to right in blue, commands run back
   in white; on a narrow screen the same steps read from top to bottom. */

const READINGS = [
  ['Check', 'Pieces are joined into messages. A damaged one is skipped.', 'Kotlin decoder'],
  ['Remember', 'One live model of the car, shared by every screen.', 'Coroutines · StateFlow'],
  ['Show', 'The 3D car moves, the screens update, alerts go out.', 'OpenGL ES 3 · Jetpack Compose'],
];
const COMMANDS = [
  ['Tap', 'You turn the temperature up. It stays grey until the car agrees.', 'Jetpack Compose'],
  ['Combine', 'Quick taps become one command, at most one every 0.3 seconds.', 'Kotlin · Coroutines'],
  ['Encode', 'Only known climate, media and settings commands can be sent.', 'Kotlin encoder'],
];
const TALK = [
  ['Phone', 'Hello', '1.5 seconds after connecting'],
  ['Car', 'Accepted', 'The session starts'],
  ['Car', 'Still there?', 'Asked again and again; the phone answers'],
  ['Phone', 'Climate is open', 'Names the screen you are looking at'],
  ['Car', 'Readings', 'Doors, climate, media, speed, range'],
  ['Phone', 'Goodbye', 'When you disconnect'],
];

function Step({ step: [title, text, tech] }) {
  return (
    <li className="flex-1 min-w-0">
      <div className="text-[15px] font-semibold text-text-bright">{title}</div>
      <p className="mt-1.5 mb-0 text-[13px] leading-relaxed text-text-muted">{text}</p>
      <div className="mt-2.5 font-mono text-[10.5px] leading-normal tracking-[.04em] text-text-dim">{tech}</div>
    </li>
  );
}

function Lane({ label, steps, back = false }) {
  const Side = back ? FiArrowLeft : FiArrowRight;
  const color = back ? 'text-text' : 'text-[#9CCFEE]';
  return (
    <div>
      <div className={`mb-4 text-[13px] font-medium ${color}`}>{label}</div>
      <ol className={`m-0 flex list-none flex-col gap-3 p-0 lg:gap-4 ${back ? 'lg:flex-row-reverse' : 'lg:flex-row'}`}>
        {steps.map((step, i) => (
          <Fragment key={step[0]}>
            {i > 0 && (
              <li aria-hidden="true" className={`flex-none lg:pt-1 ${color}`}>
                <FiArrowDown className="lg:hidden" />
                <Side className="hidden lg:block" />
              </li>
            )}
            <Step step={step} />
          </Fragment>
        ))}
      </ol>
    </div>
  );
}

export default function CarLinkDiagram() {
  return (
    <figure className="m-0">
      <div className="grid lg:grid-cols-[200px_190px_1fr]">
        <div className="flex flex-col justify-center rounded-2xl border border-border-strong bg-surface p-6">
          <div className="text-[20px] font-semibold text-text-bright">The car</div>
          <p className="mt-2 mb-0 text-[13px] leading-relaxed text-text-muted">The head unit in the dashboard knows the doors, climate, media, speed and range.</p>
        </div>

        <div className="car-link flex flex-row items-stretch justify-center gap-6 py-5 lg:flex-col lg:justify-between lg:gap-0 lg:px-4 lg:py-12">
          <div className="car-link-line car-link-in" aria-hidden="true"><i /></div>
          <div className="self-center text-center">
            <div className="text-[14px] font-semibold text-text-bright">Bluetooth Classic</div>
            <div className="mt-1.5 font-mono text-[10.5px] leading-relaxed tracking-[.04em] text-text-dim">RFCOMM socket<br />Serial Port Profile</div>
          </div>
          <div className="car-link-line car-link-out" aria-hidden="true"><i /></div>
        </div>

        <div className="rounded-2xl border border-border-strong bg-surface p-6 lg:p-7">
          <div className="mb-6 text-[20px] font-semibold text-text-bright">The phone</div>
          <Lane label="Readings from the car" steps={READINGS} />
          <div className="my-6 h-px bg-border" />
          <Lane label="Commands back to the car" steps={COMMANDS} back />
        </div>
      </div>

      <div className="mt-12 mb-5 text-[15px] font-semibold text-text-bright">One conversation, from start to end</div>
      <ol className="m-0 grid list-none grid-cols-1 gap-x-5 gap-y-5 p-0 sm:grid-cols-2 lg:grid-cols-6">
        {TALK.map(([who, title, text]) => (
          <li key={title} className={`border-t-2 pt-3 ${who === 'Car' ? 'border-[#9CCFEE]' : 'border-text'}`}>
            <div className={`text-[12px] ${who === 'Car' ? 'text-[#9CCFEE]' : 'text-text-muted'}`}>{who}</div>
            <div className="mt-1 text-[15px] font-semibold text-text-bright">{title}</div>
            <p className="mt-1 mb-0 text-[13px] leading-relaxed text-text-muted">{text}</p>
          </li>
        ))}
      </ol>

      <figcaption className="mt-8 max-w-[760px] text-xs leading-relaxed text-text-muted">
        If the car stays silent for 20 seconds, the app reconnects by itself. Readings and the main climate and media commands work in a real 2018 XUV500 W7; other variants are untested.
      </figcaption>
    </figure>
  );
}
