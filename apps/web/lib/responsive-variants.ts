import plugin from 'tailwindcss/plugin';
import {
  desktopMinWidth,
  mobileMaxWidth,
  mobileQuery,
} from '../src/lib/responsive';

// Native screen variants retain Tailwind's ordering and exact range semantics:
// max-mobile is <760px, desktop is >=761px. Raw layout media queries use the
// inclusive mobile-layout variant, just like the JavaScript layout switch.
export default plugin(
  (api) => {
    api.addVariant('mobile-layout', `@media ${mobileQuery}`);
  },
  {
    theme: {
      extend: {
        screens: {
          mobile: `${mobileMaxWidth}px`,
          desktop: `${desktopMinWidth}px`,
        },
      },
    },
  },
);
