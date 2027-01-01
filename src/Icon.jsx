// The line icons for the sidebar, the bottom tabs and a few buttons
const PATHS = {
  home: (
    <>
      <path d="M4 10.5 12 4l8 6.5" />
      <path d="M6 9v11h12V9" />
      <path d="M10 20v-5h4v5" />
    </>
  ),
  diary: (
    <>
      <rect x="5" y="3.5" width="14" height="17" rx="2" />
      <path d="M9 3.5v17M12.5 8h3M12.5 11.5h3" />
    </>
  ),
  library: (
    <>
      <rect x="4" y="4" width="4" height="16" rx="1" />
      <rect x="9.5" y="4" width="4" height="16" rx="1" />
      <path d="m15.3 5.2 3.8-1 3 15.4-3.8 1z" />
    </>
  ),
  rewatch: (
    <>
      <path d="M4 11V9a3 3 0 0 1 3-3h12" />
      <path d="m16 3 3 3-3 3" />
      <path d="M20 13v2a3 3 0 0 1-3 3H5" />
      <path d="m8 21-3-3 3-3" />
    </>
  ),
  stats: (
    <>
      <path d="M4 20h16" />
      <rect x="5.5" y="11" width="3.5" height="9" rx="0.5" />
      <rect x="10.25" y="5" width="3.5" height="15" rx="0.5" />
      <rect x="15" y="14" width="3.5" height="6" rx="0.5" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m20 20-4-4" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" />,
  grid: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />,
  sort: <path d="M7 4v16M3.5 7.5 7 4l3.5 3.5M17 20V4M13.5 16.5 17 20l3.5-3.5" />,
  filter: (
    <>
      <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="10" cy="17" r="2" />
    </>
  ),
  chevronLeft: <path d="m15 5-7 7 7 7" />,
  chevronRight: <path d="m9 5 7 7-7 7" />,
  // a strip of film: the movies goal
  film: <path d="M5 4h14v16H5zM8.5 4v16M15.5 4v16M5 9h3.5M5 15h3.5M15.5 9H19M15.5 15H19M8.5 12h7" />,
  // a television: the seasons goal
  tv: <path d="M4 8h16v12H4zM8 3.5 12 8l4-4.5" />,
  pencil: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  chevronUp: <path d="m6 15 6-6 6 6" />,
  // six dots to drag a row by
  grip: (
    <>
      <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" strokeWidth="3" />
    </>
  ),
  chevronDown: <path d="m6 9 6 6 6-6" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  // a heart: Favorites. Filled in by CSS when the title is a favorite.
  heart: <path d="M12 20s-7.5-4.6-7.5-10.2A4.1 4.1 0 0 1 12 7.4a4.1 4.1 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z" />,
  // an arrow out of a tray, as on the Rankings share button
  share: <path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7" />,
  // lines of a list with a plus, for adding a title to a list
  listAdd: <path d="M4 7h11M4 12h11M4 17h6M18 14v6M15 17h6" />,
  // two arrows forward: update progress
  forward: <path d="m5 5 7 7-7 7M13 5l7 7-7 7" />,
  // two bars: put on hold
  pause: <path d="M9 6v12M15 6v12" />,
  // a triangle: resume
  play: <path d="M8 5.5 18.5 12 8 18.5z" />,
  // a circle with a line through it: drop
  ban: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="m6.3 6.3 11.4 11.4" />
    </>
  ),
  // a bin: remove
  trash: <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />,
  // an arrow going round: rewatch
  eye: <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" />,
  eyeOff: <path d="M4 4l16 16M9.5 6a10 10 0 0 1 2.5-.5c6.500 0 10 6.5 10 6.5a17 17 0 0 1-3 3.7M6.5 7.5C3.5 9.400 2 12 2 12s3.500 6.500 10 6.500c1.500 0 2.800-.3 4-.9" />,
  redo: <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />,
}

export default function Icon({ name, size = 20 }) {
  return (
    <svg
      aria-hidden="true"
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  )
}