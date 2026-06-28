/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        arena: {
          bg: '#080810',
          panel: '#0d0d1a',
          border: '#2a2a4a',
          accent: '#ff2244',
          blue: '#2244ff',
          green: '#22ff88',
          purple: '#aa22ff',
        },
      },
    },
  },
  plugins: [],
}
