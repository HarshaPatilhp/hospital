/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      colors: {
        hospital: {
          bg: 'var(--background)',
          surface: 'var(--surface)',
          elevated: 'var(--surface-elevated)',
          primary: 'var(--primary)',
          primaryHover: 'var(--primary-hover)',
          accent: 'var(--accent)',
          success: 'var(--success)',
          warning: 'var(--warning)',
          danger: 'var(--danger)',
          text: 'var(--text-primary)',
          muted: 'var(--text-secondary)',
          border: 'var(--border)',
        },
      },
    },
  },
  plugins: [],
};
