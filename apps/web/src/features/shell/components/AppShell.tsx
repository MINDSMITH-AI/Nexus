import Link from "next/link";
import type { ReactNode } from "react";
import type { ShellController } from "../hooks/useShellController";
import "./shell.css";

type Props = ShellController & { children: ReactNode };

function ProjectsSection({ projects }: { projects: ShellController["projects"] }) {
  if (projects.isLoading)
    return (
      <p role="status" className="shell-note">
        Loading projects…
      </p>
    );
  if (projects.error && projects.items.length === 0)
    return (
      <div role="alert" className="shell-note">
        <p>{projects.error}</p>
        <button type="button" className="shell-retry" onClick={projects.retry}>
          Retry
        </button>
      </div>
    );
  if (projects.items.length === 0) return <p className="shell-note">No projects yet.</p>;
  return (
    <>
      {projects.isStale && (
        <p role="status" className="shell-note">
          Showing saved projects; refresh failed.
        </p>
      )}
      <ul className="shell-list">
        {projects.items.map((p) => (
          <li key={p.id}>
            <span className="shell-item">
              <i className="shell-dot" aria-hidden="true" />
              {p.name}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function AppShell({ title, nav, projects, theme, toggleTheme, signOut, children }: Props) {
  return (
    <div className="shell">
      <a href="#main" className="shell-skip">
        Skip to content
      </a>
      <aside className="shell-side">
        <p className="shell-brand">Nexus</p>
        <nav aria-label="Main">
          <ul className="shell-list">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`shell-item${item.active ? " on" : ""}`}
                  {...(item.active ? { "aria-current": "page" as const } : {})}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <section aria-labelledby="shell-projects">
          <h2 id="shell-projects" className="shell-head">
            Projects
          </h2>
          <ProjectsSection projects={projects} />
        </section>
        <div className="shell-foot">
          {signOut.error && (
            <p role="alert" className="shell-note">
              {signOut.error}
            </p>
          )}
          <button type="button" className="shell-item" disabled={signOut.isPending} onClick={signOut.run}>
            {signOut.isPending ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </aside>
      <div className="shell-main">
        <header className="shell-top">
          <p className="shell-title">{title}</p>
          <button
            type="button"
            className="nx-btn nx-btn-quiet"
            aria-pressed={theme === "dark"}
            onClick={toggleTheme}
          >
            Dark mode
          </button>
        </header>
        <main id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
