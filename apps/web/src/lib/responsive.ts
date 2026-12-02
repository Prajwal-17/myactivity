// Keep the existing inclusive layout switch and Tailwind's exclusive max
// utilities distinct. In particular, 760px is mobile layout; 761px is desktop.
export const mobileMaxWidth = 760;
export const desktopMinWidth = mobileMaxWidth + 1;
export const mobileQuery = `(max-width: ${mobileMaxWidth}px)`;
export const desktopQuery = `(min-width: ${desktopMinWidth}px)`;
