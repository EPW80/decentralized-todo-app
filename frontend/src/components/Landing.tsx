import React from 'react';
import WalletConnect from './WalletConnect';

const HALOS = [54, 92, 134, 180, 230, 284];

/** A heartbeat that settles into a check mark: the list, alive on the chain. */
const HeroArt: React.FC = () => (
  <div className="art-frame aspect-[6/5] w-full lg:aspect-auto lg:h-full lg:min-h-[32rem]" aria-hidden="true">
    <svg viewBox="0 0 600 520" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" fill="none">
      <defs>
        <radialGradient id="hero-glow">
          <stop offset="0" stopColor="var(--art-glow)" stopOpacity=".5" />
          <stop offset="1" stopColor="var(--art-glow)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hero-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--art-glow)" stopOpacity=".16" />
          <stop offset="1" stopColor="var(--art-glow)" stopOpacity=".03" />
        </linearGradient>
        <linearGradient id="hero-line" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="600" y2="0">
          <stop offset="0" stopColor="#b77a40" />
          <stop offset=".45" stopColor="#ebc994" />
          <stop offset=".62" stopColor="#c58c52" />
          <stop offset="1" stopColor="#f3dcae" />
        </linearGradient>
      </defs>
      <path d="M250 0h170L230 520H20Z" fill="url(#hero-beam)" />
      <circle cx="392" cy="252" r="190" fill="url(#hero-glow)" />
      {HALOS.map((r, i) => (
        <circle key={r} cx="392" cy="252" r={r} stroke="var(--art-glow)" strokeOpacity={0.6 - i * 0.085} />
      ))}
      <path
        className="pulse-line"
        pathLength={1}
        d="M0 262H168l14-34 20 74 26-138 24 168 18-90 12 20h48l46 62L506 150"
        stroke="url(#hero-line)"
        strokeWidth="4"
        strokeLinejoin="miter"
      />
    </svg>
    <div className="crest absolute bottom-7 right-7 z-10 w-24 sm:w-28">
      <span className="font-display text-4xl italic leading-none foil-text">DT</span>
    </div>
  </div>
);

const SignArt = (
  <>
    <path d="M40 150h220" strokeOpacity=".45" />
    <path d="M62 138c22-46 40-78 50-74s-22 74-8 76 22-50 34-50-8 44 6 46 18-34 30-34-4 30 8 30 16-18 52-22" strokeWidth="2.5" />
  </>
);

const WriteArt = (
  <>
    <path d="M100 105h20M180 105h20" strokeWidth="2.5" />
    {[40, 120, 200].map((x) => (
      <g key={x}>
        <path d={`M${x} 75h60v60h-60z`} strokeWidth="2.5" />
        <path d={`M${x + 12} 93h36M${x + 12} 105h36M${x + 12} 117h22`} strokeOpacity=".5" />
      </g>
    ))}
  </>
);

const KeepArt = (
  <>
    {[34, 52, 72].map((r) => (
      <circle key={r} cx="150" cy="105" r={r} strokeOpacity={r === 34 ? 0.9 : 0.4} />
    ))}
    <path d="m134 106 12 13 23-30" strokeWidth="3" />
  </>
);

const STEPS = [
  {
    numeral: 'I',
    title: 'Sign',
    text: 'Your wallet is the login. You approve every change yourself and pay the network fee for it.',
    art: SignArt,
  },
  {
    numeral: 'II',
    title: 'Write',
    text: 'The contract stores the task under your address, stamped with the time of its block.',
    art: WriteArt,
  },
  {
    numeral: 'III',
    title: 'Keep',
    text: 'Edit it, tick it off or delete it. Only your address can, and each change is on the record.',
    art: KeepArt,
  },
];

/** What a visitor sees before a wallet is connected. */
const Landing: React.FC = () => (
  <>
    <section className="house">
      <div className="wrap grid items-center gap-10 py-10 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:py-14">
        <div className="lg:py-12">
          <h1 className="text-[clamp(2.75rem,6.2vw,5.25rem)] leading-[1.03]">
            Write it down. <em className="foil-text">The chain remembers.</em>
          </h1>
          <p className="mt-7 max-w-[34rem] text-lg text-ink-muted sm:text-xl sm:leading-relaxed">
            A to-do list kept on a public blockchain. Connect your wallet and every task becomes an entry that
            only you can change.
          </p>
          <div className="mt-9">
            <WalletConnect showErrors={false} />
          </div>
        </div>
        <HeroArt />
      </div>
    </section>

    <section className="sheet flex-1">
      <div className="wrap py-16 lg:py-20">
        <h2 className="double-rule pt-6 text-3xl sm:text-4xl">From your hand to the chain</h2>
        <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
          {STEPS.map(({ numeral, title, text, art }) => (
            <li key={numeral}>
              <div className="house art-frame aspect-[3/2]" aria-hidden="true">
                <svg viewBox="0 0 300 200" className="h-full w-full" fill="none" stroke="var(--copper)" strokeWidth="1.25">
                  {art}
                </svg>
              </div>
              <h3 className="mt-5 flex items-baseline gap-3 text-2xl">
                <span className="italic text-copper">{numeral}.</span>
                {title}
              </h3>
              <p className="mt-2 text-ink-muted">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  </>
);

export default Landing;
