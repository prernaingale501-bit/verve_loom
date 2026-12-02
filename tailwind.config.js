/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#123C3A',
        'primary-dark': '#0D2C2A',
        secondary: '#D5A56D',
        'secondary-light': '#E6C69E',
        background: '#F7F4ED',
        'surface-alt': '#E9E3D8',
        'text-main': '#202B2A',
        'text-muted': '#758B83',
        sale: '#B95D50',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
