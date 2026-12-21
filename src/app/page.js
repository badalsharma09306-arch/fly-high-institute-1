import Link from 'next/link';
import { User, UserPlus, ChevronRight } from 'lucide-react';

function FlyHighLogo() {
  return (
    <svg
      viewBox="0 0 200 150"
      className="w-40 h-32 sm:w-48 sm:h-36 mx-auto drop-shadow-sm"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Fly High Institute Logo"
    >
      {/* Golden Star */}
      <path
        d="M144 12L147.8 20.5L157 21.5L150 27.8L151.9 37L144 32.3L136.1 37L138 27.8L131 21.5L140.2 20.5L144 12Z"
        fill="#F5A623"
      />
      {/* Graduation Cap */}
      <path d="M52 34L92 16L132 34L92 52L52 34Z" fill="#0A2F73" />
      <path
        d="M70 43V56C70 61 80 65 92 65C104 65 114 61 114 56V43L92 53L70 43Z"
        fill="#0A2F73"
      />
      {/* Cap Tassel */}
      <path
        d="M57 36V64"
        stroke="#F5A623"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="57" cy="67" r="4" fill="#F5A623" />

      {/* Student Reaching Up */}
      <circle cx="101" cy="68" r="8" fill="#0A2F73" />
      <path
        d="M74 73C86 73 96 80 101 92C109 76 125 54 141 37C134 59 121 84 106 105C99 101 90 94 86 86C82 79 78 75 74 73Z"
        fill="#0A2F73"
      />

      {/* Dynamic Gold & Navy Wing Swooshes */}
      <path
        d="M106 113C118 98 130 78 135 61C124 79 113 96 98 110L106 113Z"
        fill="#F5A623"
      />

      {/* Open Book Base */}
      <path
        d="M36 125C58 110 80 112 99 126C82 119 59 119 36 125Z"
        fill="#0A2F73"
      />
      <path
        d="M44 114C65 103 84 107 99 122C82 112 63 111 44 114Z"
        fill="#F5A623"
      />
      <path
        d="M164 125C142 110 120 112 101 126C118 119 141 119 164 125Z"
        fill="#0A2F73"
      />
      <path
        d="M156 114C135 103 116 107 101 122C118 112 137 111 156 114Z"
        fill="#0F4299"
      />
    </svg>
  );
}

export default function HomePage() {
  return (
    <div className="relative min-h-[100dvh] flex flex-col justify-between overflow-hidden bg-gradient-to-b from-sky-400 via-sky-100 to-white">
      {/* Soft Sky Cloud Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-white/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-12 -right-20 h-72 w-72 rounded-full bg-white/45 blur-3xl"
      />

      {/* Main Centered Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 pt-10 pb-6 text-center">
        <div className="w-full max-w-sm mx-auto flex flex-col items-center">
          {/* Logo */}
          <FlyHighLogo />

          {/* Title */}
          <h1 className="mt-1 text-4xl sm:text-5xl font-black tracking-tight text-[#0A2458] leading-none">
            FLY HIGH
          </h1>

          {/* Subtitle with Lines */}
          <div className="mt-2 flex items-center justify-center gap-3 w-full max-w-[260px]">
            <span className="h-[2px] flex-1 bg-[#0A2458]/80 rounded-full" />
            <span className="text-base sm:text-lg font-extrabold tracking-[0.22em] text-[#0A2458]">
              INSTITUTE
            </span>
            <span className="h-[2px] flex-1 bg-[#0A2458]/80 rounded-full" />
          </div>

          {/* Tagline */}
          <p className="mt-3 font-serif italic text-lg sm:text-xl font-semibold text-[#0A2458]">
            Dream • Learn • Grow • Fly High
          </p>
          <div className="mt-1 h-1 w-48 rounded-full bg-gradient-to-r from-amber-300 via-amber-500 to-amber-300" />

          {/* Run By Badge */}
          <div className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#0A2458] px-5 py-2 text-sm font-semibold shadow-md shadow-sky-900/15">
            <span className="text-white">Run by :</span>
            <span className="text-amber-400 font-bold">Sujeet Rajput</span>
          </div>

          {/* Action Buttons */}
          <div className="mt-9 w-full space-y-3.5">
            <Link
              href="/login"
              className="w-full flex items-center justify-between rounded-full bg-[#0A2F73] hover:bg-[#082459] text-white px-6 py-3.5 shadow-lg shadow-[#0A2F73]/25 transition-all active:scale-[0.99]"
            >
              <span className="w-5" />
              <span className="inline-flex items-center gap-2.5 text-base font-bold">
                <User className="h-5 w-5" />
                Login
              </span>
              <ChevronRight className="h-5 w-5 text-white/80" />
            </Link>

            <Link
              href="/register"
              className="w-full flex items-center justify-between rounded-full bg-white hover:bg-slate-50 text-[#0A2458] border-2 border-[#0A2F73] px-6 py-3.5 shadow-sm transition-all active:scale-[0.99]"
            >
              <span className="w-5" />
              <span className="inline-flex items-center gap-2.5 text-base font-bold">
                <UserPlus className="h-5 w-5" />
                Create Account
              </span>
              <ChevronRight className="h-5 w-5 text-[#0A2F73]/80" />
            </Link>
          </div>
        </div>
      </main>

      {/* Bottom Wave */}
      <footer className="relative z-10 h-12 sm:h-14">
        {/* Bottom Gold & Navy Wave */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 left-0 w-full h-10 sm:h-12"
        >
          <path
            d="M0,30 C360,95 1080,95 1440,25 L1440,120 L0,120 Z"
            fill="#F5A623"
          />
          <path
            d="M0,55 C420,110 1020,110 1440,45 L1440,120 L0,120 Z"
            fill="#0A2458"
          />
        </svg>
      </footer>
    </div>
  );
}
