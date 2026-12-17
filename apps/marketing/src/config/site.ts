// Central place for navigation targets and CTA destinations.
//
// The spec (§9.1) leaves the demo destination undecided, so CTAs point at in-page anchors
// for now. Swap REQUEST_DEMO_HREF for the approved form/scheduler URL when it exists.
export const REQUEST_DEMO_HREF = '#request-demo';
export const EXPLORE_PLATFORM_HREF = '#platform';

export const NAV_LINKS = [
  { href: '#platform', label: 'Platform' },
  { href: '#solutions', label: 'Solutions' },
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#about', label: 'About' },
] as const;
