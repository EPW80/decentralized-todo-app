import React from 'react';
import { Link } from 'react-router-dom';

const REPOSITORY = 'https://github.com/EPW80/decentralized-todo-app';

const Footer: React.FC = () => (
  <footer className="house relative border-t border-rule-strong" style={{ background: 'var(--house-bar)' }}>
    <div className="wrap flex flex-col gap-8 py-12 md:flex-row md:items-end md:justify-between">
      <p className="max-w-md text-ink-muted">
        <span className="mb-2 block font-display text-2xl text-ink">A to-do list on a public ledger.</span>
        Every task is a transaction you sign yourself. Anyone can read the chain, so keep secrets off the list.
      </p>
      <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-2">
        <Link to="/" className="link">Task ledger</Link>
        <Link to="/analytics" className="link">Chain analytics</Link>
        <Link to="/about" className="link">How it works</Link>
        <a href={REPOSITORY} target="_blank" rel="noopener noreferrer" className="link">
          Source code
        </a>
      </nav>
    </div>
  </footer>
);

export default Footer;
