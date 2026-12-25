import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import WalletConnect from './WalletConnect';
import ThemeToggle from './ThemeToggle';
import Modal from './ui/Modal';
import { MenuIcon } from './ui/Icons';

const SECTIONS = [
  { to: '/', name: 'Tasks' },
  { to: '/analytics', name: 'Analytics' },
  { to: '/about', name: 'About' },
];

const Header: React.FC = () => {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  // Close mobile menu on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const links = (onNavigate?: () => void) =>
    SECTIONS.map(({ to, name }) => (
      <Link
        key={to}
        to={to}
        onClick={onNavigate}
        aria-current={pathname === to ? 'page' : undefined}
        className="tab label"
      >
        {name}
      </Link>
    ));

  return (
    <>
      <header
        className="house sticky top-0 z-40 border-b border-rule lg:static"
        style={{ background: 'var(--house-bar)' }}
      >
        <div className="wrap flex items-center justify-between gap-4 py-3 lg:gap-8 lg:py-7">
          <Link to="/" className="group min-w-0">
            <span className="block truncate font-display text-[clamp(1.2rem,6.4vw,1.5rem)] sm:text-3xl lg:text-[2.75rem] leading-tight tracking-tight">
              Decentralized Todo
              <span className="foil-text" aria-hidden="true">
                .
              </span>
            </span>
            <span className="hidden font-display text-lg italic leading-tight text-copper lg:block">
              Powered by Blockchain
            </span>
          </Link>

          <div className="flex flex-none items-center gap-1 lg:gap-3">
            <div className="hidden lg:block">
              <WalletConnect />
            </div>
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="icon-btn lg:hidden"
              aria-label="Open menu"
              aria-haspopup="dialog"
            >
              <MenuIcon size={22} />
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Main"
        className="house sticky top-0 z-40 hidden border-b border-rule lg:block"
        style={{ background: 'var(--house-bar)' }}
      >
        <div className="wrap flex gap-9">{links()}</div>
      </nav>

      {menuOpen && (
        <Modal title="Menu" onClose={() => setMenuOpen(false)} width="max-w-sm">
          <nav aria-label="Main" className="flex flex-col items-start gap-2">
            {links(() => setMenuOpen(false))}
          </nav>
          <div className="mt-6 border-t border-rule pt-6">
            <WalletConnect showErrors={false} />
          </div>
        </Modal>
      )}
    </>
  );
};

export default Header;
