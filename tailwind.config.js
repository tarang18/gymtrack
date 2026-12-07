/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        condensed: ['"Barlow Condensed"', 'sans-serif'],
        bebas: ['"Bebas Neue"', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace']
      },
      colors: {
        gym: {
          bg: '#0a0c14',
          card: '#121624',
          cardHover: '#181e30',
          border: '#1f263d',
          purple: '#8b5cf6',
          purpleLight: '#a855f7',
          purpleDark: '#6d28d9',
          cyan: '#38bdf8',
          emerald: '#10b981',
          danger: '#ef4444'
        }
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'bounce-short': 'bounce 0.6s ease infinite'
      }
    },
  },
  plugins: [],
}
