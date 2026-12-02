from tm import *


def body(skin):
    c = SK[skin]
    p = [zone(c, 24, 40, 912, 120, "YOUR PROFILE REPOSITORY"),
         zone(c, 24, 216, 296, 392, "PUBLIC SOURCES"),
         zone(c, 344, 216, 272, 392, "TOUCHMARK ACTION", off=16),
         zone(c, 640, 216, 296, 392, "OUTPUT")]
    # inputs
    p += [arrow(c, "M176,136 V188 H500 V238"),
          arrow(c, "M564,136 V238")]
    # sources into collect
    p += [arrow(c, "M292,276 H358"),
          arrow(c, "M292,404 H318 V292 H358"),
          arrow(c, "M292,532 H330 V302 H358", dash=True)]
    # pipeline
    p += [arrow(c, "M480,312 V366"),
          arrow(c, "M480,440 V494", "accent")]
    # history read back from the branch
    p += [arrow(c, "M666,300 H630 V404 H602", dash=True)]
    # render to outputs
    p += [arrow(c, "M600,520 H648 V262 H666", "accent"),
          arrow(c, "M600,544 H656 V404 H666", "accent"),
          arrow(c, "M788,440 V494"),
          arrow(c, "M908,276 H922 V532 H910")]
    p += [label(c, 196, 172, 84, "RUNS DAILY"),
          label(c, 572, 172, 52, "CONFIG"),
          label(c, 488, 330, 68, "SNAPSHOT"),
          label(c, 488, 458, 84, "VIEW MODELS"),
          label(c, 796, 458, 60, "SHOWN ON"),
          ]
    p += [node(c, 56, 64, 240, 72, "WORKFLOW", "Scheduled run", "cron + workflow_dispatch", "user"),
          node(c, 360, 64, 240, 72, "CONFIG", "touchmark.yml", "profile, projects, evidence"),
          node(c, 52, 240, 240, 72, "API", "GitHub", "GraphQL + REST"),
          node(c, 52, 368, 240, 72, "REGISTRY", "crates.io, npm", "package downloads"),
          node(c, 52, 496, 240, 72, "LINKS", "Evidence pages", "checked on every run", "external"),
          node(c, 360, 240, 240, 72, "STAGE", "Collect", "snapshot + fallbacks"),
          node(c, 360, 368, 240, 72, "STAGE", "Model", "history, deltas, alt text"),
          node(c, 360, 496, 240, 72, "STAGE", "Render", "themed SVG, subset fonts", "focal"),
          node(c, 668, 240, 240, 72, "BRANCH", "touchmark", "SVGs, history.json"),
          node(c, 668, 368, 240, 72, "COMMIT", "README.md", "blocks between markers"),
          node(c, 668, 496, 240, 72, "PAGE", "Your profile", "light and dark cards", "user")]
    p.append(f'<text x="664" y="96" fill="{c["muted"]}" font-size="13" font-family="{SANS}">Runs in your repository with</text>')
    p.append(f'<text x="664" y="116" fill="{c["muted"]}" font-size="13" font-family="{SANS}">your own token. No hosted service,</text>')
    p.append(f'<text x="664" y="136" fill="{c["muted"]}" font-size="13" font-family="{SANS}">no shared rate limit.</text>')
    p.append(note(c, 24, 640, "History is read back from the touchmark branch, so trends survive between runs."))
    p.append(legend(c, 700, [("focal", "Renderer"), ("default", "Touchmark stage or file"), ("external", "Third-party page"), ("user", "Yours")], 960))
    return "\n".join(p)


for s in ("light", "dark"):
    page("system-architecture", s, "System architecture",
         "A scheduled workflow in your profile repository runs Touchmark with touchmark.yml. Touchmark collects public data from the GitHub API, crates.io and npm, checks evidence links, builds view models with history from the touchmark branch, renders themed SVG cards, commits them to the touchmark branch and rewrites the README blocks that show them on your profile.",
         960, 724, body(s))
