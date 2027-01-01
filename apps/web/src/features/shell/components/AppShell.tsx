import Link from "next/link";
import type { ReactNode } from "react";
import type { ShellController } from "../hooks/useShellController";
import { initials } from "../model/nav";
import "./shell.css";

type Props = ShellController & { children: ReactNode };

const MOON = "M13 9.5A5.5 5.5 0 0 1 6.5 3a5.5 5.5 0 1 0 6.5 6.5Z";
const SUN =
  "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M12.6 3.4l-1 1M4.4 11.6l-1 1";

function Icon({ path }: { path: string }) {
  return (
    <svg className="shell-ic" viewBox="0 0 16 16" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function NewProject({ form }: { form: ShellController["newProject"] }) {
  if (!form.open)
    return (
      <button type="button" className="shell-item" onClick={form.toggle}>
        <Icon path="M8 3v10M3 8h10" />
        New project
      </button>
    );
  return (
    <form
      className="shell-form"
      onSubmit={(e) => {
        e.preventDefault();
        form.submit();
      }}
    >
      <label htmlFor="shell-project-name">Project name</label>
      <input
        id="shell-project-name"
        autoFocus
        maxLength={120}
        value={form.name}
        onChange={(e) => {
          form.setName(e.target.value);
        }}
        {...(form.error ? { "aria-invalid": true, "aria-describedby": "shell-project-error" } : {})}
      />
      {form.error && (
        <p id="shell-project-error" role="alert" className="shell-note">
          {form.error}
        </p>
      )}
      <div className="shell-form-actions">
        <button type="submit" className="shell-retry" disabled={form.isSubmitting}>
          {form.isSubmitting ? "Creating…" : "Create"}
        </button>
        <button type="button" className="shell-retry" onClick={form.toggle}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** One list per sidebar heading, keeping the items' order. */
function NavList({ nav }: { nav: ShellController["nav"] }) {
  const groups = [...new Set(nav.map((item) => item.group))];
  return groups.map((group) => (
    <div key={group ?? ""}>
      {group && <h2 className="shell-head">{group}</h2>}
      <ul className="shell-list">
        {nav
          .filter((item) => item.group === group)
          .map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`shell-item${item.active ? " on" : ""}`}
                {...(item.active ? { "aria-current": "page" as const } : {})}
              >
                <Icon path={item.icon} />
                {item.label}
              </Link>
            </li>
          ))}
      </ul>
    </div>
  ));
}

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

export function AppShell({
  title,
  nav,
  userName,
  projects,
  newProject,
  theme,
  toggleTheme,
  signOut,
  children,
}: Props) {
  return (
    <div className="shell">
      <a href="#main" className="shell-skip">
        Skip to content
      </a>
      <aside className="shell-side">
        <p className="shell-brand">
          <span className="shell-mark">
            <Icon path="M3 12.5v-9l10 9v-9" />
          </span>
          Nexus
        </p>
        <nav aria-label="Main">
          <NavList nav={nav} />
        </nav>
        <section aria-labelledby="shell-projects">
          <h2 id="shell-projects" className="shell-head">
            Projects
          </h2>
          <ProjectsSection projects={projects} />
          <NewProject form={newProject} />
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
          <div className="shell-tools">
            <button
              type="button"
              className="nx-btn nx-btn-quiet shell-icon-btn"
              aria-label="Dark mode"
              aria-pressed={theme === "dark"}
              onClick={toggleTheme}
            >
              <Icon path={theme === "dark" ? SUN : MOON} />
            </button>
            {userName !== null && (
              <span className="shell-avatar" role="img" aria-label={`Signed in as ${userName}`}>
                {initials(userName)}
              </span>
            )}
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
