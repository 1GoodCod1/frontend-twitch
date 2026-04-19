/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        twitch: {
          purple: '#9146FF',
          dark: '#18181B',
          'dark-hover': '#1F1F23',
        },
        panel: {
          DEFAULT: '#0F0F12',
          elevated: '#16161A',
          border: '#27272A',
          muted: '#3F3F46',
        },
        accent: {
          DEFAULT: '#8B5CF6',
          hover: '#7C3AED',
          muted: 'rgba(139, 92, 246, 0.15)',
        },
      },
      fontFamily: {
        sans: ['Nunito', 'Poppins', 'Montserrat', 'Comic Relief', 'system-ui', 'sans-serif'],
        mono: ['Roboto Mono', 'Iosevka Charon Mono', 'ui-monospace', 'monospace'],
        comic: ['Comic Relief', 'cursive'],
      },
    },
  },
  plugins: [],
}
