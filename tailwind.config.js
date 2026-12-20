/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Cinzel"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        sans: ['"Barlow"', 'system-ui', 'sans-serif'],
      },
      colors: {
        scout: {
          parchment: '#E8DFCA',
          brass: '#C49A52',
          olive: '#3A4A38',
          slate: '#1A2024',
          ink: '#0F1316',
          crimson: '#A83A32',
          cyan: '#5CC8D7',
        },
      },
    },
  },
  plugins: [],
};
