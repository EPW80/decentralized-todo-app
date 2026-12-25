import React from 'react';
import { Link, useNavigate } from 'react-router-dom';

/**
 * 404 Not Found page component
 * Displays when users navigate to non-existent routes
 */
const NotFound: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="house flex flex-1 items-center">
      <div className="wrap grid items-center gap-x-16 gap-y-8 py-20 md:grid-cols-[auto_1fr]">
        <p className="numeral foil-text text-[clamp(7rem,20vw,15rem)] italic" aria-hidden="true">
          404
        </p>
        <div>
          <h1 className="text-4xl sm:text-5xl">Page Not Found</h1>
          <p className="mt-5 max-w-md text-lg text-ink-muted">
            There is no entry at this address: the page you're looking for doesn't exist, or it has moved.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link to="/" className="btn btn-foil">
              Go to Home
            </Link>
            <button type="button" onClick={() => navigate(-1)} className="btn btn-ghost">
              Go Back
            </button>
          </div>
          <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-rule pt-5 text-ink-muted">
            <Link to="/about" className="link">
              About
            </Link>
            <Link to="/analytics" className="link">
              Analytics
            </Link>
            <span className="text-ink-subtle">Error code: 404</span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
