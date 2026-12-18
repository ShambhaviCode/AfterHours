import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Mascot } from '../../components/Mascot';
import { Hills, Icon, Page, Particles } from '../../components/ui';

export function Welcome() {
  const nav = useNavigate();
  return (
    <Page className="sky-dusk">
      <Particles count={26} seed={3} />
      <div className="row between above">
        <div className="row" style={{ ['--gap' as string]: '10px' }}>
          <img src="/favicon.svg" width={44} height={44} alt="" style={{ borderRadius: 14 }} />
          <span className="display d-sm" style={{ fontWeight: 700 }}>
            AfterHours
          </span>
        </div>
        <button className="link-btn" onClick={() => nav('/auth?mode=signin')}>
          Sign in
        </button>
      </div>

      <div className="above" style={{ position: 'relative', height: 300, marginTop: 10 }}>
        <svg viewBox="0 0 120 120" width="120" style={{ position: 'absolute', right: 6, top: 0 }} aria-hidden="true">
          <circle cx="60" cy="60" r="56" fill="#FFF3C4" opacity="0.7" />
          <path d="M78 24a40 40 0 1 0 18 54A34 34 0 0 1 78 24z" fill="#FFE08A" stroke="#E9B73F" strokeWidth="3" />
        </svg>
        <div style={{ position: 'absolute', left: '50%', bottom: 0, transform: 'translateX(-50%)' }}>
          <Mascot state="welcome" size={200} />
        </div>
      </div>

      <div className="stack above" style={{ ['--gap' as string]: '14px', marginTop: 18 }}>
        <span className="chip" style={{ alignSelf: 'flex-start', background: 'var(--lavender-soft)', borderColor: '#ddd0ff' }}>
          🌙 A little time for yourself
        </span>
        <h1 className="display d-xl">
          Hey, there’s <span className="hl">room for you</span> here.
        </h1>
        <p className="lede">Talk it out, write it down, take a breath. Lumi is a gentle AI companion for the moments after a long day.</p>
      </div>
      <div className="spacer" />
      <div className="stack above" style={{ marginTop: 26 }}>
        <button className="btn green block" onClick={() => nav('/meet')}>
          Get Started
        </button>
        <button className="btn ghost block" onClick={() => nav('/auth?mode=signin')}>
          I already have an account
        </button>
      </div>
    </Page>
  );
}

const PANELS = [
  {
    sky: 'sky-mint',
    hills: 'mint' as const,
    mascot: 'listening' as const,
    title: (
      <>
        Meet <span className="hl">Lumi</span>, your talk-it-out buddy
      </>
    ),
    body: 'Tap the mic and say whatever’s on your mind. Lumi listens, answers out loud, and asks gentle follow-ups. Prefer typing? That works too.',
    chips: ['🎙️ Voice first', '⌨️ Text anytime', '🌍 9 languages'],
  },
  {
    sky: 'sky-lavender',
    hills: 'lavender' as const,
    mascot: 'thinking' as const,
    title: (
      <>
        Your thoughts deserve a <span className="hl">little space</span>
      </>
    ),
    body: 'Save a reflection by voice or text. Lumi can draft a short summary, and you decide whether to keep it, edit it, or bin it.',
    chips: ['📓 Private journal', '✍️ You approve every summary'],
  },
  {
    sky: 'sky-powder',
    hills: 'powder' as const,
    mascot: 'encouraging' as const,
    title: (
      <>
        Tiny resets, <span className="hl">no pressure</span>
      </>
    ),
    body: 'Breathing breaks, gratitude moments and small habits. We celebrate showing up, never streaks or scores.',
    chips: ['🌬️ Breathing', '💛 Gratitude', '🌱 Gentle progress'],
  },
];

export function Meet() {
  const nav = useNavigate();
  const [i, setI] = useState(0);
  const p = PANELS[i];
  const next = () => (i < PANELS.length - 1 ? setI(i + 1) : nav('/auth?mode=signup'));
  return (
    <Page className={p.sky}>
      <Particles count={14} seed={i + 7} />
      <Hills tone={p.hills} height={300} />
      <div className="row between above">
        <button className="icon-btn" onClick={() => (i ? setI(i - 1) : nav('/welcome'))} aria-label="Back">
          <Icon name="back" />
        </button>
        <button className="link-btn" onClick={() => nav('/auth?mode=signup')}>
          Skip
        </button>
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={i}
          className="stack above grow"
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 }}
          transition={{ duration: 0.3 }}
          style={{ ['--gap' as string]: '16px' }}
        >
          <div className="row" style={{ justifyContent: 'center', minHeight: 250, marginTop: 8 }}>
            <Mascot state={p.mascot} size={190} />
          </div>
          <div className="segbar" style={{ width: 90 }} aria-label={`Step ${i + 1} of ${PANELS.length}`}>
            {PANELS.map((_, k) => (
              <span key={k} style={{ flex: k === i ? 2.4 : 1, background: k === i ? 'var(--ink)' : 'rgba(58,34,64,.15)', transition: 'flex .3s' }} />
            ))}
          </div>
          <h1 className="display d-lg">{p.title}</h1>
          <p className="lede">{p.body}</p>
          <div className="row" style={{ flexWrap: 'wrap', ['--gap' as string]: '8px' }}>
            {p.chips.map((c) => (
              <span className="chip" key={c}>
                {c}
              </span>
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
      <button className="btn green block above" style={{ marginTop: 24 }} onClick={next}>
        {i < PANELS.length - 1 ? 'Continue' : 'Create my space'}
      </button>
    </Page>
  );
}
