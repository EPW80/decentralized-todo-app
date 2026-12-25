import React from 'react';

type IconProps = React.SVGProps<SVGSVGElement> & { size?: number };

const icon = (paths: React.ReactNode) => {
  const Icon: React.FC<IconProps> = ({ size = 18, ...props }) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {paths}
    </svg>
  );
  return Icon;
};

export const CheckIcon = icon(<path d="M4.5 12.5 9.5 17.5 19.5 6.5" />);
export const CloseIcon = icon(<path d="M6 6 18 18M18 6 6 18" />);
export const EditIcon = icon(<path d="M4 20h4L19 9l-4-4L4 16v4ZM13 7l4 4" />);
export const TrashIcon = icon(<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />);
export const RestoreIcon = icon(<path d="M4 5v5h5M4.6 10a8 8 0 1 1-.4 4" />);
export const ExternalIcon = icon(<path d="M10 5H5v14h14v-5M14 4h6v6M20 4l-9 9" />);
export const CopyIcon = icon(<path d="M9 9h11v11H9zM15 9V4H4v11h5" />);
export const CalendarIcon = icon(<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" />);
export const SyncIcon = icon(<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4" />);
export const RefreshIcon = icon(<path d="M20 5v5h-5M19.4 10a8 8 0 1 0 .4 4" />);
export const SunIcon = icon(
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
  </>
);
export const MoonIcon = icon(<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" />);
export const MenuIcon = icon(<path d="M3.5 7h17M3.5 12h17M3.5 17h17" />);
export const ChevronLeftIcon = icon(<path d="M15 5 8 12l7 7" />);
export const ChevronRightIcon = icon(<path d="m9 5 7 7-7 7" />);
export const AlertIcon = icon(<path d="M12 4 2.5 20h19L12 4ZM12 10v4.5M12 17.2v.3" />);
export const LogoutIcon = icon(<path d="M10 4H4v16h6M9 12h11M16 8l4 4-4 4" />);
