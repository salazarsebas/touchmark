from tm import *


def body(skin):
    c = SK[skin]
    p = [zone(c, 24, 40, 600, 120, "VERIFIED, FETCHED FROM APIS"),
         zone(c, 640, 40, 296, 120, "EVIDENCE, PUBLIC LINK"),
         zone(c, 24, 216, 912, 120, "ON THE CARD"),
         zone(c, 24, 392, 600, 120, "CONTEXT, YOUR WORDS"),
         zone(c, 640, 392, 296, 120, "REJECTED BY THE SCHEMA")]
    p += [arrow(c, "M176,136 V238"),
          arrow(c, "M480,136 V188 H232 V238"),
          arrow(c, "M296,276 H358", "accent"),
          arrow(c, "M784,136 V238"),
          arrow(c, "M664,276 H602", "accent"),
          arrow(c, "M176,416 V372 H440 V314", dash=True),
          arrow(c, "M480,416 V314", dash=True)]
    p += [label(c, 184, 172, 52, "VALUES"),
          label(c, 300, 172, 76, "DOWNLOADS"),
          label(c, 792, 172, 132, "CHECKED EVERY RUN"),
          label(c, 268, 356, 96, "TEXT, NO DATA")]
    p += [node(c, 56, 64, 240, 72, "API", "GitHub", "counts, calendar, history"),
          node(c, 360, 64, 240, 72, "REGISTRY", "crates.io, npm", "package downloads"),
          node(c, 664, 64, 240, 72, "LINK", "Award page", "https only", "external"),
          node(c, 56, 240, 240, 72, "LABEL", "Verified source", "metrics, deltas, trends"),
          node(c, 360, 240, 240, 72, "CARD", "Touchmark card", "sources listed below it", "focal"),
          node(c, 664, 240, 240, 72, "LABEL", "Evidence", "achievements, check mark"),
          node(c, 56, 416, 240, 72, "TEXT", "Profile", "name, role, thesis"),
          node(c, 360, 416, 240, 72, "TEXT", "Projects", "descriptions, stack labels"),
          node(c, 664, 416, 240, 72, "FIELD", "Typed numbers", "there is no field for them", "rejected")]
    p.append(note(c, 24, 544, "A dead evidence link loses its check mark and logs a warning; a bot wall (403, 405, 429) does not."))
    p.append(legend(c, 604, [("focal", "What viewers see"), ("default", "Verified or labelled"), ("external", "Third-party page"), ("rejected", "Not accepted")], 960))
    return "\n".join(p)


for s in ("light", "dark"):
    page("verification-model", s, "What a card can claim",
         "Numbers on a card come only from the GitHub API and package registries and are labelled Verified source. Achievements come from your config and must link to a public https page that Touchmark checks on every run; they are labelled Evidence. Profile and project text is context only. The config schema has no field for typed numbers, so they cannot appear on a card.",
         960, 628, body(s))
