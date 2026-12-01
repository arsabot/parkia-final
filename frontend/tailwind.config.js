/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  // Modo oscuro manual: se activa agregando la clase "dark" al <html>
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Paleta oficial (Drive: "Parkia - Diseño (colores y pantallas)")
        parkia: {
          navy: '#0F172A',        // Azul marino
          blue: '#1E5AA8',        // Azul
          lime: '#A3E635',        // Verde lima
          black: '#0B0B0B',       // Negro
          page: '#F4F7FC',        // Fondo (modo claro)
          line: '#D1D5DB',        // Bordes (modo claro)
          muted: '#F1F5F9',       // Chips / ocupado (modo claro)
          // Superficies oscuras = las de la landing (styles/pk-theme.css)
          'page-dark': '#05080F', // Fondo (modo oscuro)
          'card-dark': '#0F1626', // Tarjetas (modo oscuro)
          'line-dark': '#1F2A40', // Bordes (modo oscuro)
          'muted-dark': '#16203A',// Chips / ocupado (modo oscuro)
        },
        // Colores del selector de plazas: salen de src/styles/parkia-colores.css
        // (cambian solos entre modo claro y oscuro)
        plaza: {
          fondo: 'rgb(var(--parkia-fondo) / <alpha-value>)',
          DEFAULT: 'rgb(var(--parkia-plaza) / <alpha-value>)',
          borde: 'rgb(var(--parkia-borde) / <alpha-value>)',
          'libre-borde': 'rgb(var(--parkia-libre-borde) / <alpha-value>)',
          'libre-texto': 'rgb(var(--parkia-libre-texto) / <alpha-value>)',
          texto: 'rgb(var(--parkia-texto) / <alpha-value>)',
          ocupada: 'rgb(var(--parkia-ocupada) / <alpha-value>)',
          'ocupada-texto': 'rgb(var(--parkia-ocupada-texto) / <alpha-value>)',
          elegida: 'rgb(var(--parkia-elegida) / <alpha-value>)',
          'elegida-texto': 'rgb(var(--parkia-elegida-texto) / <alpha-value>)',
          franja: 'rgb(var(--parkia-franja) / <alpha-value>)',
          accesible: 'rgb(var(--parkia-accesible) / <alpha-value>)',
          'accesible-borde': 'rgb(var(--parkia-accesible-borde) / <alpha-value>)',
          'accesible-texto': 'rgb(var(--parkia-accesible-texto) / <alpha-value>)',
          'accesible-elegida': 'rgb(var(--parkia-accesible-elegida) / <alpha-value>)',
          'accesible-elegida-texto': 'rgb(var(--parkia-accesible-elegida-texto) / <alpha-value>)',
          simbolo: 'rgb(var(--parkia-simbolo) / <alpha-value>)',
          'simbolo-figura': 'rgb(var(--parkia-simbolo-figura) / <alpha-value>)',
          leyenda: 'rgb(var(--parkia-leyenda) / <alpha-value>)',
        },
        // Acento de la landing: azul en modo claro y lima en modo oscuro (variables en styles/pk-theme.css).
        brand: {
          50: 'rgb(var(--pk-brand-50) / <alpha-value>)',
          100: 'rgb(var(--pk-brand-100) / <alpha-value>)',
          200: 'rgb(var(--pk-brand-200) / <alpha-value>)',
          300: 'rgb(var(--pk-brand-300) / <alpha-value>)',
          400: 'rgb(var(--pk-brand-400) / <alpha-value>)',
          500: 'rgb(var(--pk-brand-500) / <alpha-value>)',
          600: 'rgb(var(--pk-brand-600) / <alpha-value>)',
          700: 'rgb(var(--pk-brand-700) / <alpha-value>)',
          800: 'rgb(var(--pk-brand-800) / <alpha-value>)',
          900: 'rgb(var(--pk-brand-900) / <alpha-value>)',
          950: 'rgb(var(--pk-brand-950) / <alpha-value>)',
        },
        navy: {
          50: '#F4F7FC',
          100: '#E3EAF5',
          200: '#C9D4E6',
          300: '#9AA6BA',
          400: '#7E8AA0',
          500: '#4B5A75',
          600: '#334155',
          700: '#1F2A40',
          800: '#111A2C',
          900: '#0B1220', // Texto principal de la landing
          950: '#05080F',
        },
        emerald: {
          50: '#eefcf5',
          100: '#d7f7e7',
          200: '#b2edd2',
          300: '#7ddfb6',
          400: '#43ca93',
          500: '#28C175', // Color Verde Esmeralda del logo
          600: '#1ca05e',
          700: '#177e4c',
          800: '#17643e',
          900: '#155235',
          950: '#062d1c',
        },
        teal: {
          50: '#f0f9fa',
          100: '#d9f0f3',
          200: '#b6e2e9',
          300: '#84ccd8',
          400: '#4dafc1',
          500: '#2D7A9E', // Azul Cerceta del logo
          600: '#246382',
          700: '#20516b',
          800: '#1e4459',
          900: '#1d3a4c',
          950: '#0f2532',
        },
        // Grises azulados de la landing (antes eran grises verdosos).
        slate: {
          50: '#F4F7FC',
          100: '#EDF2F9',
          200: '#E2E8F0',
          300: '#CBD5E1',
          400: '#9AA6BA',
          500: '#7E8AA0',
          600: '#475569',
          700: '#334155',
          800: '#1A2438',
          900: '#0F1626',
          950: '#05080F',
        },
        offwhite: '#F4F7FC',
      },
      fontFamily: {
        sans: ['Albert Sans', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'glass': '0 8px 32px 0 rgba(31, 38, 135, 0.07)',
        'elevated': '0 20px 25px -5px rgba(0, 0, 0, 0.08), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.3s ease-out forwards',
        'scale-in': 'scaleIn 0.25s ease-out forwards',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        }
      }
    },
  },
  plugins: [],
}
