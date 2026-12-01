export const STATUS_LABEL = { REQUESTED: 'Awaiting approval', APPROVED: 'Approved — ready to replace', REJECTED: 'Rejected', EXECUTED: 'Completed' };
export const statusLabel = (s) => STATUS_LABEL[s] || s || 'Unknown';
export const STATUS_FILTER = [
  { value: 'OPEN', label: 'Open requests' }, { value: 'REQUESTED', label: 'Awaiting approval' }, { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' }, { value: 'EXECUTED', label: 'Completed' },
];
export const PAGE_SIZE = 50;
export const isActive = (x) => x === true || x === 'true' || x === 1;
