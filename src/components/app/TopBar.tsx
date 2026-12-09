'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ClipboardList, KeyRound, LogOut, ShieldCheck, Users } from 'lucide-react';
import { useUser } from './UserContext';
import ChangePasswordDialog from './ChangePasswordDialog';
import { api, initials } from '@/lib/client/api';

export default function TopBar() {
  const user = useUser();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [changing, setChanging] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [menuOpen]);

  const signOut = async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    window.location.href = '/login';
  };

  const nav =
    user.role === 'admin'
      ? [
          { href: '/admin', label: 'Audits', icon: ClipboardList, active: pathname === '/admin' || pathname.startsWith('/admin/audits') || pathname.startsWith('/audits') },
          { href: '/admin/team', label: 'Team', icon: Users, active: pathname.startsWith('/admin/team') },
        ]
      : [{ href: '/work', label: 'My work', icon: ClipboardList, active: pathname === '/work' || pathname.startsWith('/audits') }];

  return (
    <header className="bg-white/95 border-b border-[rgba(20,20,60,0.09)] sticky top-0 z-40">
      <div className="container-hive h-16 flex items-center gap-3 sm:gap-5">
        <Link
          href={user.role === 'admin' ? '/admin' : '/work'}
          className="flex items-center gap-3 shrink-0"
          aria-label="Audit Bee home"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo.svg"
            alt="NSOffice.AI by Network Science"
            width={187}
            height={32}
            className="h-6 sm:h-8 w-auto"
          />
          <span className="chip max-sm:!hidden">Audit Bee</span>
        </Link>

        <nav className="flex items-center gap-1 min-w-0 overflow-x-auto" aria-label="Main">
          {nav.map(({ href, label, icon: Icon, active }) => (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              aria-label={label}
              className={`inline-flex items-center justify-center gap-1.5 h-9 min-w-9 px-2.5 sm:px-3.5 rounded-full text-[14px] font-semibold whitespace-nowrap transition-colors ${
                active ? 'bg-primary-50 text-primary' : 'text-muted hover:text-ink hover:bg-[rgba(20,20,60,0.05)]'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden />
              <span className={nav.length > 1 ? 'hidden sm:inline' : ''}>{label}</span>
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 shrink-0">
          <span className="hidden md:inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[12.5px] font-semibold bg-[rgba(20,20,60,0.05)] text-ink">
            {user.role === 'admin' && <ShieldCheck className="w-3.5 h-3.5 text-primary" />}
            {user.role === 'admin' ? 'Admin' : 'Team member'}
          </span>
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="avatar w-9 h-9 text-[13px] shadow-[0_0_0_3px_#fff,0_4px_12px_-4px_rgba(36,36,255,0.5)]"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Account"
            >
              {initials(user.name)}
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-[calc(100%+10px)] z-50 min-w-[240px] p-1.5 rounded-2xl bg-white shadow-menu fade-up"
              >
                <div className="px-3 pt-2.5 pb-3 mb-1 border-b border-[rgba(20,20,60,0.09)]">
                  <p className="text-[14.5px] font-semibold text-ink truncate">{user.name}</p>
                  <p className="text-[13px] text-muted truncate">{user.email}</p>
                </div>
                <button
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setChanging(true);
                  }}
                  className="w-full flex items-center gap-2.5 h-10 px-3 rounded-xl text-[14px] text-ink hover:bg-[rgba(20,20,60,0.05)]"
                >
                  <KeyRound className="w-4 h-4 text-muted" />
                  Change password
                </button>
                <button
                  role="menuitem"
                  onClick={signOut}
                  className="w-full flex items-center gap-2.5 h-10 px-3 rounded-xl text-[14px] font-semibold text-[#C4284F] hover:bg-[#FFF1F4]"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      {changing && <ChangePasswordDialog onClose={() => setChanging(false)} />}
    </header>
  );
}
