import React from 'react';

/** The dark title band that opens a reading page. */
const PageTitle: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="house">
    <div className="wrap py-14 lg:py-20">
      <h1 className="text-5xl sm:text-6xl lg:text-7xl">{title}</h1>
      <p className="mt-5 max-w-2xl text-lg text-ink-muted sm:text-xl sm:leading-relaxed">{children}</p>
    </div>
  </div>
);

export default PageTitle;
