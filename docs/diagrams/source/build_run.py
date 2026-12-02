from tm import *

WF, TM, BR, GH, RG, RD = 84, 244, 404, 564, 724, 884


def body(skin):
    c = SK[skin]
    actors = [(WF, "Workflow", "", "user"), (TM, "Touchmark", "", "focal"), (BR, "Output branch", "", "default"),
              (GH, "GitHub API", "", "default"), (RG, "Registries", "", "external"), (RD, "README.md", "", "default")]
    msgs = [
        (136, WF, TM, "RUN", "call"),
        (186, TM, BR, "READ HISTORY", "call"),
        (226, BR, TM, "HISTORY.JSON", "return"),
        (276, TM, GH, "PROFILE, REPOS", "call"),
        (316, GH, TM, "COUNTS, CALENDAR", "return"),
        (366, TM, RG, "DOWNLOADS, LINKS", "call"),
        (406, RG, TM, "STATUS", "return"),
        (446, TM, TM, "APPEND SNAPSHOT", "self"),
        (496, TM, TM, "RENDER CARDS", "selfaccent"),
        (566, TM, BR, "PUSH SVGS", "accent"),
        (646, BR, TM, "REJECTED", "return"),
        (690, TM, BR, "REBUILD, RETRY", "accent"),
        (746, TM, RD, "REPLACE BLOCKS", "call"),
        (786, RD, TM, "COMMITTED IF CHANGED", "return"),
    ]
    p = [seq(c, actors, msgs, top=40, bottom=820, act_bars=[(TM, 136, 790)],
             frames=[(196, 590, 288, 120, "ALT", "someone pushed first")], aw=140)]
    p.append(note(c, 24, 860, "Nothing is force-pushed. A failed source falls back to the last snapshot instead of failing the run."))
    p.append(legend(c, 920, [("line", "Call"), ("dashed", "Response"), ("accentline", "Writes the cards")], 960))
    return "\n".join(p)


for s in ("light", "dark"):
    page("run-sequence", s, "One Touchmark run",
         "The workflow starts Touchmark, which reads history from the touchmark branch, fetches profile and repository counts and the contribution calendar from the GitHub API, downloads and evidence status from registries and evidence pages, appends a snapshot, renders the cards and pushes them to the touchmark branch, rebuilding and retrying if someone pushed first, then replaces the README blocks and commits only if they changed.",
         960, 944, body(s))
