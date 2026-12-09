/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        condensed: ['"Archivo"', 'sans-serif'],
        bebas: ['"Archivo"', 'sans-serif'],
        sans: ['"Archivo"', 'sans-serif'],
        mono: ['"Space Mono"', 'monospace']
      },
      colors: {
        sunrise: {
          bg: '#faf5ee',
          ink: '#16151a',
          orange: '#ff5a1f',
          orangeDark: '#c73f0e',
          teal: '#0e9f8f',
          tealDark: '#0a7a6d',
          yellow: '#ffd23f',
          muted: '#8a8578',
          card: '#ffffff',
          line: '#efe8dc',
          chip: '#e8e0d2'
        },
        gym: {
          bg: '#faf5ee',
          card: '#ffffff',
          cardHover: '#faf5ee',
          border: '#efe8dc',
          purple: '#ff5a1f',
          purpleLight: '#ffd23f',
          purpleDark: '#c73f0e',
          cyan: '#0e9f8f',
          emerald: '#0e9f8f',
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
