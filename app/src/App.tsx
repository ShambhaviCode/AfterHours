import { useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { SessionProvider, useSession } from './lib/store';
import { isDemo } from './lib/config';
import { BottomNav } from './components/ui';
import { Mascot } from './components/Mascot';
import { ShareMenu, SoundDock, useGlobalSounds } from './components/Extras';
import { Welcome, Meet } from './screens/onboarding/Intro';
import { AuthScreen } from './screens/onboarding/Auth';
import { FirstTalk, Celebrate, Personalize, Commit, Ready, ONBOARDING_PATHS } from './screens/onboarding/Flow';
import { Home } from './screens/Home';
import { Talk } from './screens/Talk';
import { JournalList, JournalNew, JournalEntryScreen } from './screens/Journal';
import { GrowHub, Breathe, Gratitude, Reflect, Habits, Letter } from './screens/Grow';
import { Me } from './screens/Me';
import { Reframe, Quests } from './screens/Tools';
import { SkillsList, SkillLesson } from './screens/Skills';
import { ChecksList, CheckRun } from './screens/Checks';
import { Settings, Legal } from './screens/Settings';

function Splash() {
  return (
    <main className="screen sky-dusk center" style={{ justifyContent: 'center' }} aria-busy="true">
      <Mascot state="idle" size={140} />
      <p className="display d-sm" style={{ marginTop: 16 }}>
        AfterHours
      </p>
    </main>
  );
}

/** Signed-out people see the intro; signed-in people resume onboarding or go home. */
function RootRedirect() {
  const { ready, user, profile, profileLoaded } = useSession();
  if (!ready || (user && !profileLoaded)) return <Splash />;
  if (!user) return <Navigate to="/welcome" replace />;
  if (!profile.onboardingComplete) return <Navigate to={ONBOARDING_PATHS[Math.min(profile.onboardingStep ?? 0, ONBOARDING_PATHS.length - 1)]} replace />;
  return <Navigate to="/home" replace />;
}

function RequireAuth({ children, nav = false }: { children: ReactNode; nav?: boolean }) {
  const { ready, user } = useSession();
  if (!ready) return <Splash />;
  if (!user) return <Navigate to="/welcome" replace />;
  return (
    <>
      {children}
      {nav && <BottomNav />}
    </>
  );
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { ready, user } = useSession();
  if (!ready) return <Splash />;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function AnimatedRoutes() {
  const location = useLocation();
  const { toastMsg, profile, user } = useSession();
  useGlobalSounds();
  // Keep /talk and /talk/:id as one mounted screen so a live voice session isn't interrupted.
  const key = location.pathname.startsWith('/talk') ? '/talk' : location.pathname;
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector('.app-scroll')?.scrollTo(0, 0);
  }, [key]);
  return (
    <MotionConfig reducedMotion={profile.accessibility?.reducedMotion ? 'always' : 'user'}>
      <AnimatePresence mode="wait">
        <Routes location={location} key={key}>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/welcome" element={<PublicOnly><Welcome /></PublicOnly>} />
          <Route path="/meet" element={<Meet />} />
          <Route path="/auth" element={<PublicOnly><AuthScreen /></PublicOnly>} />

          <Route path="/onboarding/talk" element={<RequireAuth><FirstTalk /></RequireAuth>} />
          <Route path="/onboarding/yay" element={<RequireAuth><Celebrate /></RequireAuth>} />
          <Route path="/onboarding/about/:step" element={<RequireAuth><Personalize /></RequireAuth>} />
          <Route path="/onboarding/commit" element={<RequireAuth><Commit /></RequireAuth>} />
          <Route path="/onboarding/ready" element={<RequireAuth><Ready /></RequireAuth>} />

          <Route path="/home" element={<RequireAuth nav><Home /></RequireAuth>} />
          <Route path="/talk/:id?" element={<RequireAuth><Talk /></RequireAuth>} />
          <Route path="/journal" element={<RequireAuth nav><JournalList /></RequireAuth>} />
          <Route path="/journal/new" element={<RequireAuth><JournalNew /></RequireAuth>} />
          <Route path="/journal/:id" element={<RequireAuth><JournalEntryScreen /></RequireAuth>} />
          <Route path="/grow" element={<RequireAuth nav><GrowHub /></RequireAuth>} />
          <Route path="/grow/breathe" element={<RequireAuth><Breathe /></RequireAuth>} />
          <Route path="/grow/gratitude" element={<RequireAuth><Gratitude /></RequireAuth>} />
          <Route path="/grow/reflect" element={<RequireAuth><Reflect /></RequireAuth>} />
          <Route path="/grow/habits" element={<RequireAuth><Habits /></RequireAuth>} />
          <Route path="/grow/letter" element={<RequireAuth><Letter /></RequireAuth>} />
          <Route path="/grow/reframe" element={<RequireAuth><Reframe /></RequireAuth>} />
          <Route path="/grow/quests" element={<RequireAuth><Quests /></RequireAuth>} />
          <Route path="/grow/skills" element={<RequireAuth><SkillsList /></RequireAuth>} />
          <Route path="/grow/skills/:id" element={<RequireAuth><SkillLesson /></RequireAuth>} />
          <Route path="/grow/checks" element={<RequireAuth><ChecksList /></RequireAuth>} />
          <Route path="/grow/checks/:id" element={<RequireAuth><CheckRun /></RequireAuth>} />
          <Route path="/me" element={<RequireAuth nav><Me /></RequireAuth>} />
          <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
          <Route path="/legal/:doc" element={<Legal />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
      {user && <SoundDock />}
      <ShareMenu />
      {toastMsg && (
        <div className="toast" role="status">
          {toastMsg}
        </div>
      )}
    </MotionConfig>
  );
}

/** Shown beside the app frame on wide screens only. */
function DesktopIntro() {
  return (
    <aside className="stage-intro" aria-label="About AfterHours">
      <div className="intro-logo">
        <img src="/favicon.svg" width={52} height={52} alt="" style={{ borderRadius: 16 }} />
        <span className="display d-md">AfterHours</span>
      </div>
      <h1 className="display" style={{ fontSize: 'clamp(2.4rem, 4vw, 3.6rem)', lineHeight: 1.02 }}>
        A little <span className="hl">time for yourself</span>.
      </h1>
      <p className="lede">Tap the mic and talk it out with Lumi. Save what matters to a private journal, and take tiny resets through the long winter evenings.</p>
      <div className="intro-feats">
        <div className="intro-feat"><span>🎙️</span>Voice-first companion</div>
        <div className="intro-feat"><span>📓</span>Private journal</div>
        <div className="intro-feat"><span>🌬️</span>Breathing & gratitude</div>
        <div className="intro-feat"><span>🔒</span>Delete everything anytime</div>
      </div>
      <div className="aws-row">
        {['Bedrock', 'Transcribe', 'Polly', 'Cognito', 'Lambda', 'API Gateway', 'DynamoDB', 'S3'].map((s) => (
          <span key={s} className="chip">{s}</span>
        ))}
      </div>
      <p className="small faint" style={{ margin: 0 }}>Best on your phone, and works on any screen.</p>
    </aside>
  );
}

export function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <div className="stage">
          <DesktopIntro />
          <div className="app-shell">
            {isDemo() && <div className="demo-banner">Demo mode · not connected to AWS · sample replies</div>}
            <div className="app-scroll">
              <AnimatedRoutes />
            </div>
          </div>
        </div>
      </BrowserRouter>
    </SessionProvider>
  );
}
