/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: '#ececef',
          muted: '#a3a3ad',
          faint: '#6e6e7a',
        },
        canvas: '#101012',
        elevated: '#17171c',
        raised: '#1e1e24',
        line: {
          DEFAULT: '#2a2a32',
          soft: '#222228',
        },
        kick: {
          DEFAULT: '#2565ff',
          hover: '#1b52e0',
          soft: 'rgba(37, 101, 255, 0.14)',
          glow: 'rgba(37, 101, 255, 0.28)',
        },
        danger: {
          DEFAULT: '#ef6b6b',
          soft: 'rgba(239, 107, 107, 0.12)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
        ui: ['Inter', 'system-ui', 'sans-serif'],
        num: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
