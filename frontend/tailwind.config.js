/** @type {import('tailwindcss').Config} */
export default {
  content: ['./*.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
        },
        success: { DEFAULT: '#10b981', dark: '#059669' },
        warning: { DEFAULT: '#f59e0b', dark: '#d97706' },
        danger: { DEFAULT: '#ef4444', dark: '#dc2626' },
      },
      spacing: {
        '18': '4.5rem',
      },
      boxShadow: {
        card: '0 1px 3px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.06)',
        'card-hover': '0 10px 20px rgba(0,0,0,0.1), 0 4px 8px rgba(0,0,0,0.06)',
      },
    },
  },
  plugins: [],
};