export interface ActivityItem {
  id: string;
  type: ActivityType;
  createdAt: string;
  durationSec?: number;
  detail?: string;
}
export interface JournalLite {
  id: string;
  createdAt: string;
  mood?: string;
}
export type ActivityType = 'breathing' | 'gratitude' | 'reflection' | 'habit' | 'conversation' | 'checkin';

export interface Milestone {
  id: string;
  title: string;
  description: string;
  achieved: boolean;
  achievedAt?: string;
}

const day = (iso: string) => iso.slice(0, 10);

/** Encouraging progress, deliberately without streaks, rankings or "you broke it" mechanics. */
export function computeProgress(activities: ActivityItem[], journal: JournalLite[], today: string) {
  const all = [...activities.map((a) => ({ kind: a.type as string, at: a.createdAt })), ...journal.map((j) => ({ kind: 'journal', at: j.createdAt }))];
  const totals: Record<string, number> = { breathing: 0, gratitude: 0, reflection: 0, habit: 0, conversation: 0, journal: journal.length };
  for (const a of activities) if (a.type !== 'checkin') totals[a.type] = (totals[a.type] ?? 0) + 1;

  const todayKinds = new Set(all.filter((x) => day(x.at) === today).map((x) => x.kind));
  const todayTasks = {
    checkin: true, // opening the app is the check-in
    reflection: todayKinds.has('journal'),
    breathing: todayKinds.has('breathing'),
    talk: todayKinds.has('conversation'),
  };

  const month = today.slice(0, 7);
  const activeDays = new Set(all.filter((x) => x.at.startsWith(month)).map((x) => day(x.at)));
  const breathingMinutes = Math.round(activities.filter((a) => a.type === 'breathing').reduce((s, a) => s + (a.durationSec ?? 0), 0) / 60);

  const firstOf = (kind: string) => all.filter((x) => x.kind === kind).map((x) => x.at).sort()[0];
  const nthOf = (kind: string, n: number) => all.filter((x) => x.kind === kind).map((x) => x.at).sort()[n - 1];
  const totalCount = all.filter((x) => x.kind !== 'checkin').length;
  const sortedAll = all.filter((x) => x.kind !== 'checkin').map((x) => x.at).sort();

  const m = (id: string, title: string, description: string, at?: string): Milestone => ({ id, title, description, achieved: !!at, achievedAt: at });
  const milestones = [
    m('first-talk', 'First hello', 'Had your first conversation with Lumi', firstOf('conversation')),
    m('first-reflection', 'First page', 'Saved your first reflection', firstOf('journal')),
    m('first-breath', 'Deep breath', 'Finished a breathing exercise', firstOf('breathing')),
    m('gratitude-3', 'Thankful heart', 'Noted three things you are grateful for', nthOf('gratitude', 3)),
    m('reflections-5', 'Story keeper', 'Saved five reflections', nthOf('journal', 5)),
    m('moments-10', 'Ten little moments', 'Made time for yourself ten times', sortedAll[9]),
  ];

  const moodCounts: Record<string, number> = {};
  for (const j of journal) if (j.mood) moodCounts[j.mood] = (moodCounts[j.mood] ?? 0) + 1;

  return {
    totals,
    totalMoments: totalCount,
    todayTasks,
    daysActiveThisMonth: activeDays.size,
    breathingMinutes,
    milestones,
    moodCounts,
  };
}
