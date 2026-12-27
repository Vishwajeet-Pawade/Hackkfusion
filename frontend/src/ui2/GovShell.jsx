import React, { useState, useRef, useEffect } from 'react';
import { useUi } from '../context/UiContext';
import Footer from '../components/Footer';

export default function GovShell({
  currentUser,
  navItems = [],
  activeNav,
  onSelectNav,
  onLogout,
  onOpenProfile,
  children,
}) {
  const { lang, setLang, fontScale, setFontScale, highContrast, toggleHighContrast } = useUi();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const navRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenDropdown(null);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpenDropdown(null);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7F7] text-[#1A1A1A] font-sans">
      {/* Utility bar (Georgia.gov deep slate-teal, NO dark mode toggle) */}
      <div className="bg-[#05333A] text-white text-xs no-print">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
          <a href="#main-content" className="sr-only focus:not-sr-only underline font-semibold text-white">
            Skip to main content
          </a>
          <span className="truncate opacity-95 font-medium">
            Nanded District Grievance Portal
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex border border-white/25 rounded-sm overflow-hidden" role="group" aria-label="Language">
              {[['mr', 'MR'], ['hi', 'HI'], ['en', 'EN']].map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={lang === code}
                  onClick={() => setLang(code)}
                  className={`min-h-[30px] px-2.5 text-xs font-bold cursor-pointer border-r border-white/20 last:border-r-0 ${
                    lang === code ? 'bg-white text-[#05333A]' : 'text-white hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="inline-flex border border-white/25 rounded-sm overflow-hidden" role="group" aria-label="Text size">
              {[['sm', 'A-'], ['md', 'A'], ['lg', 'A+']].map(([scale, label]) => (
                <button
                  key={scale}
                  type="button"
                  aria-pressed={fontScale === scale}
                  onClick={() => setFontScale(scale)}
                  className={`min-h-[30px] px-2.5 text-xs font-bold cursor-pointer border-r border-white/20 last:border-r-0 ${
                    fontScale === scale ? 'bg-white text-[#05333A]' : 'text-white hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-pressed={highContrast}
              onClick={toggleHighContrast}
              className={`min-h-[30px] px-2.5 rounded-sm border text-xs font-bold cursor-pointer ${
                highContrast
                  ? 'bg-white text-[#05333A] border-white'
                  : 'border-white/25 text-white hover:bg-white/10'
              }`}
            >
              Contrast
            </button>
          </div>
        </div>
      </div>

      {/* Institutional header */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <span
                className="text-2xl font-bold text-[#05333A] tracking-[0.08em] uppercase"
                style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
              >
                SamadhanAI
              </span>
              <span className="text-sm sm:text-base font-medium text-slate-700">
                Public Grievance Portal — Nanded District
              </span>
            </div>
          </div>

          {currentUser && (
            <div className="flex flex-wrap items-center gap-3 text-sm no-print">
              <div className="text-right">
                <div className="font-semibold text-[#1A1A1A]">{currentUser.name}</div>
                <div className="text-xs uppercase tracking-wider text-slate-500">{currentUser.role}</div>
              </div>
              {onOpenProfile && (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-sm border border-slate-300 text-[#05333A] hover:bg-[#F4F7F7] text-sm font-semibold cursor-pointer"
                >
                  My Profile
                </button>
              )}
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[40px] px-4 py-1.5 rounded-sm border border-[#05333A] text-[#05333A] hover:bg-[#05333A] hover:text-white text-sm font-semibold cursor-pointer transition-colors duration-150"
                >
                  Sign out
                </button>
              )}
            </div>
          )}
        </div>

        {/* Plain deep slate-teal navigation bar with keyboard-accessible dropdowns */}
        {navItems.length > 0 && (
          <nav ref={navRef} aria-label="Main navigation" className="bg-[#0A3A40] text-white no-print">
            <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
              {/* Mobile Menu toggle */}
              <div className="flex md:hidden py-2">
                <button
                  type="button"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((v) => !v)}
                  className="min-h-[44px] px-4 py-2 border border-white/40 rounded-sm text-sm font-semibold text-white cursor-pointer"
                >
                  {menuOpen ? 'Close Menu' : 'Menu'}
                </button>
              </div>

              {/* Desktop horizontal bar */}
              <ul className="hidden md:flex items-center gap-1 flex-wrap">
                {navItems.map((item) => {
                  const hasChildren = Array.isArray(item.children) && item.children.length > 0;
                  const childActive = hasChildren && item.children.some((c) => c.id === activeNav);
                  const active = activeNav === item.id || childActive;

                  if (hasChildren) {
                    const isOpen = openDropdown === item.id;
                    return (
                      <li key={item.id} className="relative">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-haspopup="menu"
                          onClick={() => setOpenDropdown(isOpen ? null : item.id)}
                          className={`min-h-[48px] px-4 py-2 text-sm font-semibold cursor-pointer transition-colors duration-150 border-b-[3px] ${
                            active
                              ? 'border-white text-white bg-white/15'
                              : 'border-transparent text-white/90 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          {item.label} ▾
                        </button>
                        {isOpen && (
                          <ul
                            role="menu"
                            className="absolute left-0 top-full z-40 min-w-[230px] bg-white text-[#1A1A1A] border border-slate-200 rounded-b-sm shadow-md py-1"
                          >
                            {item.children.map((child) => (
                              <li key={child.id} role="none">
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    onSelectNav(child.id);
                                    setOpenDropdown(null);
                                  }}
                                  className={`w-full text-left min-h-[44px] px-4 py-2 text-sm cursor-pointer hover:bg-[#F4F7F7] ${
                                    activeNav === child.id ? 'font-bold text-[#05333A] bg-[#F4F7F7]' : 'text-[#1A1A1A]'
                                  }`}
                                >
                                  {child.label}
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  }

                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        aria-current={active ? 'page' : undefined}
                        onClick={() => {
                          setOpenDropdown(null);
                          onSelectNav(item.id);
                        }}
                        className={`min-h-[48px] px-4 py-2 text-sm font-semibold cursor-pointer transition-colors duration-150 border-b-[3px] ${
                          active
                            ? 'border-[var(--ux4g-color-primary-600)] text-white bg-[var(--ux4g-color-primary-600)]/40'
                            : 'border-transparent text-white/90 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        {item.label}
                      </button>
                    </li>
                  );
                })}
              </ul>

              {/* Mobile expanded list */}
              {menuOpen && (
                <ul className="md:hidden pb-3 space-y-1 border-t border-white/20 pt-2">
                  {navItems.map((item) => {
                    if (Array.isArray(item.children) && item.children.length > 0) {
                      return (
                        <li key={item.id} className="space-y-1 pt-1">
                          <div className="px-3 py-1 text-xs font-bold uppercase text-white/75">{item.label}</div>
                          {item.children.map((child) => (
                            <button
                              key={child.id}
                              type="button"
                              onClick={() => {
                                onSelectNav(child.id);
                                setMenuOpen(false);
                              }}
                              className={`w-full text-left min-h-[44px] pl-6 pr-3 py-2 text-sm font-semibold cursor-pointer border-l-[3px] ${
                                activeNav === child.id
                                  ? 'border-[var(--ux4g-color-primary-600)] bg-white/10 text-white'
                                  : 'border-transparent text-white/90 hover:bg-white/10'
                              }`}
                            >
                              {child.label}
                            </button>
                          ))}
                        </li>
                      );
                    }
                    const active = activeNav === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-current={active ? 'page' : undefined}
                          onClick={() => {
                            onSelectNav(item.id);
                            setMenuOpen(false);
                          }}
                          className={`w-full text-left min-h-[44px] px-3 py-2 text-sm font-semibold cursor-pointer border-l-[3px] ${
                            active
                              ? 'border-[var(--ux4g-color-primary-600)] bg-white/10 text-white'
                              : 'border-transparent text-white/90 hover:bg-white/10'
                          }`}
                        >
                          {item.label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" className="flex-1 w-full">
        {children}
      </main>

      <Footer />
    </div>
  );
}
