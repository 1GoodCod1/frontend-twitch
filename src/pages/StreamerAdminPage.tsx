import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { hudSound } from '../utils/hudSound';
import { useAdminNav, type AdminSection } from '../components/admin/adminUi';
import { AdminOverview } from '../components/admin/AdminOverview';
import { AdminStreamers } from '../components/admin/AdminStreamers';
import { AdminViewers } from '../components/admin/AdminViewers';
import { AdminGiveaways } from '../components/admin/AdminGiveaways';
import { AdminInvites } from '../components/admin/AdminInvites';
import { AdminAudit } from '../components/admin/AdminAudit';

const SECTIONS: { id: AdminSection; label: string; icon: string }[] = [
  { id: 'overview', label: 'Обзор', icon: 'M4 13h6V4H4zm10 7h6v-9h-6zM4 20h6v-4H4zm10-11h6V4h-6z' },
  { id: 'streamers', label: 'Стримеры', icon: 'M15 10l4.55-2.28A1 1 0 0121 8.62v6.76a1 1 0 01-1.45.9L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z' },
  { id: 'viewers', label: 'Зрители', icon: 'M16 19v-1a4 4 0 00-4-4H6a4 4 0 00-4 4v1m7-9a3.5 3.5 0 100-7 3.5 3.5 0 000 7zm13 9v-1a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75' },
  { id: 'giveaways', label: 'Розыгрыши', icon: 'M20 12v9H4v-9M2 7h20v5H2zm10 14V7m0 0H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7zm0 0h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z' },
  { id: 'invites', label: 'Приглашения', icon: 'M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71' },
  { id: 'audit', label: 'Журнал', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
];

export default function StreamerAdminPage() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'ADMIN' && user?.accessRole !== 'ASSISTANT';
  const { section, go } = useAdminNav();

  if (!isAdmin) return <Navigate to="/streamer/dashboard" replace />;

  const current = SECTIONS.some((s) => s.id === section) ? section : 'overview';

  return (
    <div className="vl-scroll h-full overflow-y-auto px-4 py-5 sm:px-6">
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-5 lg:grid-cols-[216px_minmax(0,1fr)] lg:items-start">
        <aside className="lg:sticky lg:top-0">
          <nav className="flex gap-1 overflow-x-auto rounded-[18px] bg-[var(--hud-bg-solid)] p-1.5 lg:flex-col lg:overflow-visible">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  hudSound.click();
                  go(s.id);
                }}
                aria-current={current === s.id ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-[13px] font-semibold transition-colors ${
                  current === s.id ? 'bg-[var(--hud-bg-3)] text-mist' : 'text-haze hover:bg-white/[0.04] hover:text-mist'
                }`}
              >
                <svg
                  className={`h-4 w-4 shrink-0 ${current === s.id ? 'text-peach' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  viewBox="0 0 24 24"
                  aria-hidden
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d={s.icon} />
                </svg>
                {s.label}
              </button>
            ))}
          </nav>
        </aside>

        <main className="min-w-0">
          {current === 'overview' && <AdminOverview />}
          {current === 'streamers' && <AdminStreamers />}
          {current === 'viewers' && <AdminViewers />}
          {current === 'giveaways' && <AdminGiveaways />}
          {current === 'invites' && <AdminInvites />}
          {current === 'audit' && <AdminAudit />}
        </main>
      </div>
    </div>
  );
}
