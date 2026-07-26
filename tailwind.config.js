/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/src/**/*.{html,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bgMain: '#080a0f',
        bgCard: 'rgba(17, 22, 33, 0.45)',
        bgSidebar: 'rgba(10, 14, 22, 0.8)',
        accent: {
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
        slateCustom: {
          900: '#0c111d',
          950: '#06080c',
        }
      },
      fontFamily: {
        sans: ['Outfit', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'glass': '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
        'glass-hover': '0 8px 32px 0 rgba(14, 165, 233, 0.15)',
        'glow': '0 0 15px 2px rgba(14, 165, 233, 0.3)',
      },
      backgroundImage: {
        'seanime-radial': 'radial-gradient(circle at 50% 0%, rgba(14, 165, 233, 0.08) 0%, transparent 80%)',
      }
    },
  },
  plugins: [],
}
