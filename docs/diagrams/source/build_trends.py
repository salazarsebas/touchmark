from tm import *

DAYS = [(1, "Day 1", "First run", "values only, no trend"), (7, "Day 7", "Seven snapshots", "sparkline can start"),
        (31, "Day 31", "Thirty days back", "first 30d delta"), (91, "Day 91", "Full window", "90-day sparkline"),
        (400, "Day 400", "Retention", "oldest point dropped")]


def x_of(day):
    # Evenly spaced milestones; the axis is not to scale (marked with a break before day 400).
    return 140 + [d for d, *_ in DAYS].index(day) * 170


def body(skin):
    c = SK[skin]
    p = [zone(c, 24, 40, 912, 312, "HISTORY ON THE TOUCHMARK BRANCH")]
    y = 196
    p.append(f'<line x1="{x_of(1)}" y1="{y}" x2="{x_of(400)}" y2="{y}" stroke="{c["muted"]}" stroke-width="1.2"/>')
    bx = (x_of(91) + x_of(400)) / 2
    p.append(f'<rect x="{bx - 8}" y="{y - 8}" width="16" height="16" fill="{c["paper"]}"/>')
    p.append(f'<line x1="{bx - 7}" y1="{y + 6}" x2="{bx - 1}" y2="{y - 6}" stroke="{c["muted"]}" stroke-width="1.2"/>')
    p.append(f'<line x1="{bx + 1}" y1="{y + 6}" x2="{bx + 7}" y2="{y - 6}" stroke="{c["muted"]}" stroke-width="1.2"/>')
    for i, (day, tag, name, sub) in enumerate(DAYS):
        x = x_of(day)
        up = i % 2 == 0
        focal = day == 31
        p.append(f'<circle cx="{x}" cy="{y}" r="{6 if focal else 4.5}" fill="{c["accent"] if focal else c["paper"]}" stroke="{c["accent"] if focal else c["ink"]}" stroke-width="1.4"/>')
        ny = 64 if up else 236
        p.append(f'<line x1="{x}" y1="{y + (-8 if up else 8)}" x2="{x}" y2="{ny + (72 if up else 0)}" stroke="{c["life"]}" stroke-width="1" stroke-dasharray="3,3"/>')
        p.append(node(c, x - 92, ny, 184, 72, tag, name, sub, "focal" if focal else "default"))
    p.append(note(c, 24, 392, "One snapshot per UTC day. A delta needs seven snapshots and a point at least 30 days old, otherwise the card shows plain values."))
    p.append(legend(c, 452, [("focal", "First honest delta"), ("default", "Milestone")], 960))
    return "\n".join(p)


for s in ("light", "dark"):
    page("trends", s, "How trends appear over time",
         "Touchmark stores one snapshot per UTC day on the touchmark branch and keeps 400 days. On the first run cards show plain values. From seven snapshots a sparkline can start. The first 30-day delta appears once a snapshot at least 30 days old exists. After 90 days the sparkline covers its full window, and after 400 days the oldest point is dropped.",
         960, 476, body(s))
