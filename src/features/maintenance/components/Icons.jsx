import React from 'react';

const base = { width: 16, height: 16, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };

export const RefreshIcon = ({ spinning }) => (
  <svg {...base} className={spinning ? 'mx-spin' : undefined}><path d="M16.5 10a6.5 6.5 0 1 1-2-4.7" /><path d="M16.5 3.5v3.3h-3.3" /></svg>
);
export const PlusIcon = () => <svg {...base}><path d="M10 4v12M4 10h12" /></svg>;
export const ChevronIcon = ({ dir = 'right' }) => (
  <svg {...base}><path d={dir === 'left' ? 'M12 5l-5 5 5 5' : 'M8 5l5 5-5 5'} /></svg>
);
export const CheckIcon = () => <svg {...base}><path d="M4.5 10.5l3.5 3.5 7.5-8" /></svg>;
export const EditIcon = () => <svg {...base}><path d="M12.5 4.5l3 3L7 16H4v-3z" /></svg>;
export const EyeIcon = () => <svg {...base}><path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z" /><circle cx="10" cy="10" r="2.3" /></svg>;
export const PowerIcon = () => <svg {...base}><path d="M10 3v6.5" /><path d="M5.7 6.2a6 6 0 1 0 8.6 0" /></svg>;
export const HistoryIcon = () => <svg {...base}><path d="M3.5 10a6.5 6.5 0 1 0 2-4.7" /><path d="M3.5 3.5v3.3h3.3M10 6.5V10l2.5 1.5" /></svg>;
export const DownloadIcon = () => <svg {...base}><path d="M10 3.5v9M6.3 9.3L10 13l3.7-3.7M4 16h12" /></svg>;
export const AlertIcon = () => <svg {...base}><path d="M10 3.5l7 12.5H3z" /><path d="M10 8.5v3.2M10 13.8v.1" /></svg>;
