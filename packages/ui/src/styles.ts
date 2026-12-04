import { scaleVar } from "@nexus/design-system";

const { fontSize: fs, radius: r, space: s } = scaleVar;

/** Component CSS; only token variables, no raw values. Inject once in the root layout next to `themeCss`. */
export const uiCss = `
.nx-btn{display:inline-flex;align-items:center;justify-content:center;gap:${s[2]};min-height:32px;padding:0 ${s[3]};border-radius:${r.md};border:1px solid var(--line2);background:var(--surface);color:var(--ink);font:inherit;font-weight:500;cursor:pointer;white-space:nowrap}
.nx-btn:hover{background:var(--sunken)}
.nx-btn:focus-visible,.nx-card:focus-visible{outline:2px solid var(--agent);outline-offset:2px}
.nx-btn:disabled{opacity:.5;cursor:not-allowed}
.nx-btn-primary{background:var(--btn);border-color:var(--btn);color:var(--btn-fg)}
.nx-btn-primary:hover{background:var(--btn);opacity:.86}
.nx-btn-quiet{border-color:transparent;background:transparent;color:var(--ink2)}
.nx-btn-danger{color:var(--bad)}
.nx-badge{display:inline-flex;align-items:center;gap:6px;height:22px;padding:0 ${s[2]};border-radius:11px;font-size:${fs.sm};font-weight:500;white-space:nowrap}
.nx-badge::before{content:'';width:6px;height:6px;border-radius:${r.full};background:currentColor;flex:none}
.nx-badge-agent{background:var(--agent-bg);color:var(--agent)}
.nx-badge-human{background:var(--human-bg);color:var(--human)}
.nx-badge-human::before{border-radius:1px;transform:rotate(45deg)}
.nx-badge-ok{background:var(--ok-bg);color:var(--ok)}
.nx-badge-bad{background:var(--bad-bg);color:var(--bad)}
.nx-badge-r3{background:var(--r3);color:var(--rfg)}
.nx-badge-r4{background:var(--r4);color:var(--rfg)}
.nx-badge-r3::before,.nx-badge-r4::before{display:none}
.nx-card{background:var(--surface);border:1px solid var(--line);border-radius:${r.lg};box-shadow:var(--shadow);min-width:0}
@media (prefers-reduced-motion:no-preference){.nx-btn{transition:background .15s,border-color .15s,opacity .15s}.nx-btn:active{transform:translateY(1px)}}
`.trim();
