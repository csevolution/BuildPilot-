
"use client";

import { useEffect, useState } from "react";

export default function MobileNavigation() {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const sidebar = document.querySelector(".v4-side");
    if (!sidebar) return;

    sidebar.classList.toggle("bp-mobile-open", expanded);

    return () => {
      sidebar.classList.remove("bp-mobile-open");
    };
  }, [expanded]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest(".v4-side button")
      ) {
        setExpanded(false);
        window.scrollTo(0, 0);
      }
    };

    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  function navigate(label: string) {
    const buttons = Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        ".v4-side button"
      )
    );

    const button = buttons.find(
      (b) => b.textContent?.trim().endsWith(label)
    );

    if (button) {
      button.click();
      setExpanded(false);
      window.scrollTo(0, 0);
    }
  }

  return (
    <>
      <style>{`
        .bp-mobile-header,
        .bp-mobile-bottom,
        .bp-mobile-overlay {
          display: none;
        }

        @media (max-width: 700px) {
          .v4 {
            display: block !important;
            min-height: 100dvh;
          }

          .bp-mobile-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            position: sticky;
            top: 0;
            z-index: 100;
            padding: 14px 18px;
            background: #f8faff;
            border-bottom: 1px solid #dce5f1;
          }

          .bp-mobile-brand {
            font-size: 26px;
            font-weight: 850;
            letter-spacing: -1.2px;
            color: #142744;
          }

          .bp-mobile-brand b {
            color: #0866ef;
          }

          .bp-mobile-menu {
            background: #e8effa !important;
            color: #142744 !important;
            border: 0 !important;
            border-radius: 12px !important;
            padding: 10px 14px !important;
            font-size: 20px !important;
          }

          .v4 .v4-side {
            display: none !important;
          }

          .v4 .v4-side.bp-mobile-open {
            display: block !important;
            position: fixed;
            top: 0;
            bottom: 0;
            left: 0;
            width: min(320px, 85vw);
            overflow-y: auto;
            overscroll-behavior: contain;
            z-index: 301;
            padding: 24px 16px;
            box-shadow: 10px 0 40px #10244930;
          }

          .v4-side.bp-mobile-open .v4-nav {
            display: grid !important;
            gap: 6px;
          }

          .v4-side.bp-mobile-open .v4-nav button,
          .v4-side.bp-mobile-open .v4-nav > div {
            width: 100% !important;
          }

          .v4-side.bp-mobile-open .v4-nav button {
            min-height: 44px;
          }

          .v4-side.bp-mobile-open .v4-logo {
            margin-bottom: 25px;
          }

          .bp-mobile-overlay {
            display: block;
            position: fixed;
            inset: 0;
            z-index: 300;
            background: #10244966;
            border: 0;
            border-radius: 0;
            width: 100%;
            height: 100%;
          }

          .v4 .v4-main {
            padding: 16px 14px
              calc(100px + env(safe-area-inset-bottom)) !important;
          }

          .v4 .v4-top {
            display: flex;
            flex-wrap: nowrap;
            gap: 8px;
            margin-bottom: 18px;
          }

          .v4-top .v4-search {
            min-width: 0;
            flex: 1;
            font-size: 16px !important;
          }

          .v4-top > button {
            white-space: nowrap;
            font-size: 12px !important;
          }

          .v4 .v4-hero {
            min-height: 300px;
          }

          .v4 .v4-cardphoto {
            height: 145px;
          }

          .v4 .v4-greeting h1 {
            font-size: 28px;
            letter-spacing: -1px;
          }

          .bp-mobile-bottom {
            display: grid;
            grid-template-columns: repeat(5, minmax(0, 1fr));
            position: fixed;
            left: 0;
            right: 0;
            bottom: 0;
            z-index: 200;
            padding: 8px 4px
              calc(8px + env(safe-area-inset-bottom));
            background: rgba(248, 250, 255, .97);
            backdrop-filter: blur(20px);
            -webkit-backdrop-filter: blur(20px);
            border-top: 1px solid #dce5f1;
            box-shadow: 0 -4px 20px #10244908;
          }

          .bp-mobile-bottom button {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 5px;
            background: transparent !important;
            color: #31547e !important;
            border: 0 !important;
            padding: 7px 2px !important;
            font-size: 10px !important;
            font-weight: 650 !important;
            min-height: 48px;
          }

          .bp-mobile-bottom svg {
            width: 23px;
            height: 23px;
            stroke: currentColor;
            stroke-width: 1.8;
            fill: none;
            stroke-linecap: round;
            stroke-linejoin: round;
          }

          .bp-mobile-bottom button:active {
            color: #0866ef !important;
            background: #e0edff !important;
            border-radius: 12px;
          }
        }
      `}</style>

      <header className="bp-mobile-header">
        <div className="bp-mobile-brand">
          ▥ Build<b>Pilot</b>
        </div>

        <button
          className="bp-mobile-menu"
          aria-label="Open navigation"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          ☰
        </button>
      </header>

      {expanded && (
        <button
          className="bp-mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setExpanded(false)}
        />
      )}

      <nav
        className="bp-mobile-bottom"
        aria-label="Mobile navigation"
      >
        <button onClick={() => navigate("Dashboard")}>
          <svg viewBox="0 0 24 24">
            <rect x="3" y="3" width="7" height="7" rx="1.5"/>
            <rect x="14" y="3" width="7" height="7" rx="1.5"/>
            <rect x="3" y="14" width="7" height="7" rx="1.5"/>
            <rect x="14" y="14" width="7" height="7" rx="1.5"/>
          </svg>
          Home
        </button>

        <button onClick={() => setExpanded(true)}>
          <svg viewBox="0 0 24 24">
            <rect x="4" y="3" width="16" height="18" rx="2"/>
            <path d="M8 7h2m4 0h2M8 11h2m4 0h2M8 15h2m4 0h2M10 21v-3h4v3"/>
          </svg>
          Projects
        </button>

        <button onClick={() => navigate("Calendar")}>
          <svg viewBox="0 0 24 24">
            <rect x="3" y="5" width="18" height="16" rx="2"/>
            <path d="M7 3v4m10-4v4M3 10h18"/>
          </svg>
          Calendar
        </button>

        <button onClick={() => navigate("All Tasks")}>
          <svg viewBox="0 0 24 24">
            <rect x="4" y="3" width="16" height="18" rx="2"/>
            <path d="m8 12 3 3 5-6"/>
          </svg>
          Tasks
        </button>

        <button onClick={() => setExpanded(true)}>
          <svg viewBox="0 0 24 24">
            <circle cx="5" cy="12" r="1"/>
            <circle cx="12" cy="12" r="1"/>
            <circle cx="19" cy="12" r="1"/>
          </svg>
          More
        </button>
      </nav>
    </>
  );
}
