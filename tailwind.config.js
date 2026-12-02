/** @type {import('tailwindcss').Config} */
// Design tokens, built from the Sutar Solutions logo.
//   ink    the logo's deep teal (#0B2D36) and its muted grey-teal text tones
//   mist   warm, paper-like neutrals for page backgrounds, cards and lines
//   flame  the accent: the logo's warm amber. Driven by CSS variables so the owner
//          can change it in Admin → Website → Look and search
//   spark/ember  the filament's yellow and red, for small brand touches
const accent = (shade) => `rgb(var(--accent-${shade}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          50: '#F2F6F7',
          100: '#E1EAEC',
          200: '#C3D3D7',
          300: '#9AB2B8',
          400: '#6F8C93',
          500: '#546F76',
          600: '#415960',
          700: '#33484F',
          800: '#1A3A42',
          900: '#0B2D36',
          950: '#061C22',
        },
        mist: {
          50: '#FAF8F5',
          100: '#F4F1EC',
          200: '#E9E4DC',
          300: '#D9D2C6',
          400: '#AEA699',
          500: '#827B6F',
          600: '#635D53',
          700: '#48433C',
          800: '#302C27',
          900: '#1F1C19',
        },
        flame: {
          50: accent(50),
          100: accent(100),
          200: accent(200),
          300: accent(300),
          400: accent(400),
          500: accent(500),
          600: accent(600),
          700: accent(700),
          800: accent(800),
          900: accent(900),
        },
        spark: '#FBBF24',
        ember: '#E4572E',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'system-ui', 'sans-serif'],
        display: ['"Inter Variable"', 'Inter', '-apple-system', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', '"Times New Roman"', 'serif'],
        brand: ['"Barlow Condensed"', '"Arial Narrow"', 'sans-serif'],
      },
      backgroundImage: {
        filament: 'linear-gradient(180deg, var(--grad-a) 0%, var(--grad-b) 55%, var(--grad-c) 100%)',
        'filament-x': 'linear-gradient(90deg, var(--grad-a) 0%, var(--grad-b) 55%, var(--grad-c) 100%)',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(11,45,54,0.04), 0 8px 24px -12px rgba(11,45,54,0.12)',
        lift: '0 2px 6px rgba(11,45,54,0.05), 0 24px 48px -20px rgba(11,45,54,0.28)',
        float: '0 10px 40px -12px rgba(11,45,54,0.30)',
        glow: '0 0 0 1px rgb(var(--accent-500) / 0.25), 0 12px 32px -12px rgb(var(--accent-500) / 0.55)',
        hairline: 'inset 0 0 0 1px rgba(11,45,54,0.07)',
      },
      borderRadius: {
        xl2: '1.125rem',
        '4xl': '2rem',
        '5xl': '2.5rem',
      },
      maxWidth: {
        '8xl': '88rem',
      },
      keyframes: {
        'pulse-dot': {
          '0%, 100%': { transform: 'scale(1)', opacity: '1' },
          '50%': { transform: 'scale(1.6)', opacity: '0.35' },
        },
        'float-y': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        'ken-burns': {
          '0%': { transform: 'scale(1.06)' },
          '100%': { transform: 'scale(1)' },
        },
      },
      animation: {
        'pulse-dot': 'pulse-dot 1.8s ease-in-out infinite',
        'float-y': 'float-y 7s ease-in-out infinite',
        'float-y-slow': 'float-y 9s ease-in-out infinite',
        shimmer: 'shimmer 1.4s linear infinite',
        marquee: 'marquee 45s linear infinite',
        'ken-burns': 'ken-burns 2.4s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};
