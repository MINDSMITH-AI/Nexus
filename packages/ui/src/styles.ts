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
.nx-risk{display:inline-grid;place-items:center;height:20px;min-width:26px;padding:0 ${s[1]};border-radius:${r.sm};border:1px solid var(--line2);font:500 ${fs.xs} var(--font-family-mono);color:var(--ink2)}
.nx-risk-r2{background:var(--sunken)}
.nx-risk-r3{background:var(--r3);border-color:var(--r3);color:var(--rfg)}
.nx-risk-r4{background:var(--r4);border-color:var(--r4);color:var(--rfg)}
.nx-badge-idle{background:var(--sunken);color:var(--ink2)}
.nx-badge-idle::before{background:transparent;box-shadow:inset 0 0 0 1.5px currentColor}
.nx-table-wrap{overflow-x:auto}
.nx-table{width:100%;border-collapse:collapse}
.nx-table th{text-align:left;font-size:${fs.sm};font-weight:500;color:var(--ink3);padding:${s[2]} ${s[4]};border-bottom:1px solid var(--line);white-space:nowrap}
.nx-table td{padding:${s[3]} ${s[4]};border-bottom:1px solid var(--line);vertical-align:middle}
.nx-table tr:last-child td{border-bottom:0}
.nx-table tbody tr:hover{background:var(--sunken)}
.nx-table .nx-r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.nx-chip{height:28px;padding:0 ${s[3]};border-radius:14px;border:1px solid var(--line);background:transparent;color:var(--ink2);font:inherit;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.nx-chip:hover{background:var(--sunken)}
.nx-chip[aria-pressed=true]{background:var(--btn);border-color:var(--btn);color:var(--btn-fg)}
.nx-chip:focus-visible,.nx-input:focus-visible,.nx-link:focus-visible{outline:2px solid var(--agent);outline-offset:2px}
.nx-field label{display:block;font-weight:500;margin-bottom:${s[2]}}
.nx-input{box-sizing:border-box;width:100%;height:34px;border:1px solid var(--line2);border-radius:${r.md};background:var(--surface);color:var(--ink);padding:0 ${s[3]};font:inherit}
.nx-input[aria-invalid=true]{border-color:var(--bad)}
.nx-error{color:var(--bad);font-size:${fs.sm};margin:${s[1]} 0 0}
.nx-link{color:var(--ink);font-weight:500;text-decoration:underline;text-decoration-color:var(--line2);text-underline-offset:3px}
.nx-link:hover{text-decoration-color:var(--ink)}
.nx-muted{color:var(--ink3)}
@media (prefers-reduced-motion:no-preference){.nx-btn{transition:background .15s,border-color .15s,opacity .15s}.nx-btn:active{transform:translateY(1px)}}
`.trim();
