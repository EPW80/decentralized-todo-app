import React from 'react';

/**
 * SkipToContent component for accessibility
 * Provides a keyboard-accessible link to skip navigation and jump directly to main content
 * WCAG 2.4.1 (Level A) - Bypass Blocks
 */
const SkipToContent: React.FC = () => (
  <a href="#main-content" className="btn btn-foil sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[9999] focus:px-6 focus:py-3">
    Skip to main content
  </a>
);

export default SkipToContent;
