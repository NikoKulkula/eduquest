/** @type {import('tailwindcss').Config} */

// Brand: a blue-violet "quest" colour. The components use `indigo-*` classes,
// so the brand palette is mapped onto that name and `brand-*` is an alias.
const brand = {
  50: '#f4f2ff',
  100: '#ebe7ff',
  200: '#d9d1ff',
  300: '#bcaeff',
  400: '#9a83ff',
  500: '#7c5cfa',
  600: '#6941ef',
  700: '#5a32d4',
  800: '#4a2aab',
  900: '#3d2688',
  950: '#241552',
};

// Neutrals with a slight cool ink tint instead of Tailwind's flat greys.
const ink = {
  50: '#f7f7fb',
  100: '#eff0f5',
  200: '#e2e4ec',
  300: '#cbcfdb',
  400: '#9aa0b4',
  500: '#6c7288',
  600: '#50566b',
  700: '#3b4052',
  800: '#242838',
  900: '#161926',
  950: '#0d0f19',
};

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        indigo: brand,
        brand,
        gray: ink,
        primary: brand,
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque Variable"', '"Inter Variable"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'inner-lg': 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)',
        soft: '0 1px 2px rgba(22, 25, 38, 0.04), 0 4px 16px -4px rgba(22, 25, 38, 0.08)',
        lift: '0 2px 4px rgba(22, 25, 38, 0.04), 0 12px 32px -8px rgba(22, 25, 38, 0.16)',
        glow: '0 8px 24px -6px rgba(105, 65, 239, 0.45)',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.4s ease-out both',
      },
    },
  },
  plugins: [],
};
