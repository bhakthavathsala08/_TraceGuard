/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        navy: {
          50: '#F0F5FA',
          100: '#DCE6F2',
          700: '#16325B',
          800: '#0F2544',
          900: '#0B1F3A',
          950: '#071426',
        },
      },
      boxShadow: {
        card: '0 1px 3px rgba(11, 31, 58, 0.05), 0 8px 24px -6px rgba(11, 31, 58, 0.06)',
        'card-hover': '0 4px 12px rgba(11, 31, 58, 0.08), 0 16px 32px -8px rgba(13, 148, 136, 0.12)',
      },
    },
  },
  plugins: [],
};
