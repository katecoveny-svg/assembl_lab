"""Build the browser data and the monthly tide tables from the original LINZ Auckland CSVs.

    python3 waitemata-tides-tools/build.py

Reads waitemata-tides/data/auckland-YYYY.csv (LINZ tide predictions, Auckland standard port, station 070, CC BY 4.0).
Writes waitemata-tides/data/events.json (format unchanged: {date: [[clock, height, epoch, zone, kind], ...]}) and
waitemata-tides/tables/ (index.html and one page per month). Published times and heights are copied as published.
"""
import calendar
import csv
import datetime as dt
import html
import json
from pathlib import Path
from zoneinfo import ZoneInfo

SITE = Path(__file__).resolve().parents[1] / "waitemata-tides"
ZONE = ZoneInfo("Pacific/Auckland")
# April PDF footers identify bold times as daylight time. The 2025 time is bold,
# the 2029 time is regular. Fail on a new ambiguous time until its PDF is read.
FOLDS = {"2025-04-06T02:33": 0, "2029-04-01T02:27": 1}
LINZ = "https://www.linz.govt.nz/products-services/tides-and-tidal-streams/tide-predictions"
LICENCE = "https://creativecommons.org/licenses/by/4.0/"

events = []
for path in sorted((SITE / "data").glob("auckland-*.csv")):
    with path.open(encoding="utf-8-sig") as file:
        rows = csv.reader(file)
        assert next(rows)[:2] == ["070", "Auckland"]
        next(rows)
        assert "Daylight" in next(rows)[0]
        for day, _, month, year, *fields in rows:
            date = dt.date(int(year), int(month), int(day)).isoformat()
            for clock, height in zip(fields[::2], fields[1::2]):
                if not clock:
                    assert not height
                    continue
                wall = f"{date}T{clock}"
                local = dt.datetime.fromisoformat(wall).replace(tzinfo=ZONE)
                if local.utcoffset() != local.replace(fold=1).utcoffset():
                    local = local.replace(fold=FOLDS[wall])
                assert dt.datetime.fromtimestamp(local.timestamp(), ZONE) == local
                events.append([date, clock, height, int(local.timestamp()), local.tzname()])
days = {}
for i, (date, clock, height, epoch, zone) in enumerate(events):
    neighbors = [float(events[j][2]) for j in (i-1, i+1) if 0 <= j < len(events)]
    if float(height) > max(neighbors):
        kind = "High"
    else:
        assert float(height) < min(neighbors)
        kind = "Low"
    if i:
        assert epoch > events[i-1][3]
    days.setdefault(date, []).append([clock, height, epoch, zone, kind])
assert len(events) == 7057 and len(days) == 1826
(SITE / "data" / "events.json").write_text(json.dumps(days, separators=(",", ":")))

YEARS = range(2025, 2030)
HEAD = """<!doctype html>
<html lang="en-NZ">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title} | assembl lab</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#240B21">
<link rel="canonical" href="https://lab.assembl.co.nz/waitemata-tides/tables/{canon}">
<link rel="icon" href="/site-v2/mark-a-32.png" sizes="32x32" type="image/png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400..700&amp;family=IBM+Plex+Mono:wght@400;500&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="/lab/ui/assembl-lab.css">
<link rel="stylesheet" href="../style.css">
</head>
<body class="tables">
<a class="skip" href="#main">Skip to the tables</a>
<header class="bar"><a class="pill" href="/" aria-label="assembl lab home">assembl <span>lab</span></a><nav class="pill" aria-label="Tides"><a href="../">Tides now</a><a href="./">All months</a></nav></header>
<main id="main">
"""
FOOT = f"""<p class="src">Predictions for Auckland (LINZ station 070), the standard port for the Waitematā. Heights are metres above Auckland chart datum. Times are New Zealand time as LINZ publishes them. Wind and air pressure can change the actual water level. Not for navigation. Contains Crown copyright data from Toitū Te Whenua Land Information New Zealand (LINZ), licensed for reuse under <a href="{LICENCE}">CC BY 4.0</a>. <a href="{LINZ}">LINZ tide predictions</a>.</p>
</main>
<script>
// mark today (in Auckland) and this month, if they are on this page
(function () {{
  var p = {{}}; new Intl.DateTimeFormat('en-NZ', {{ timeZone: 'Pacific/Auckland', year: 'numeric', month: '2-digit', day: '2-digit' }}).formatToParts(new Date()).forEach(function (x) {{ p[x.type] = x.value; }});
  var ym = p.year + '-' + p.month, row = document.getElementById('d' + ym + '-' + p.day), link = document.querySelector('a[data-ym="' + ym + '"]');
  if (row) {{ row.classList.add('today'); row.querySelector('th').insertAdjacentHTML('beforeend', ' <span class="mono today-tag">today</span>'); }}
  if (link) {{ link.classList.add('current'); link.setAttribute('aria-current', 'date'); }}
}})();
</script>
</body>
</html>
"""

def month_page(year, month):
    prefix = f"{year}-{month:02d}"
    title = f"{calendar.month_name[month]} {year}"
    mdays = [(d, days[d]) for d in sorted(days) if d.startswith(prefix)]
    zones = sorted({e[3] for _, ev in mdays for e in ev})
    mixed = len(zones) > 1
    rows = []
    for date, ev in mdays:
        d = dt.date.fromisoformat(date)
        cells = "".join(
            f'<td class="{kind.lower()}"><span class="k">{kind}</span> {clock}{(" <span class=\"z\">" + zone + "</span>") if mixed else ""} <span class="v">{height} m</span></td>'
            for clock, height, _, zone, kind in ev)
        cells += "<td></td>" * (4 - len(ev))
        we = ' class="we"' if d.weekday() >= 5 else ""
        rows.append(f'<tr id="d{date}"{we}><th scope="row"><span class="wd">{d.strftime("%a")}</span> {d.day}</th>{cells}</tr>')
    prev_m = dt.date(year, month, 1) - dt.timedelta(days=1)
    next_m = dt.date(year, month, 28) + dt.timedelta(days=5)
    nav = []
    if prev_m.year in YEARS:
        nav.append(f'<a href="{prev_m:%Y-%m}.html" rel="prev">‹ {calendar.month_name[prev_m.month]}</a>')
    if next_m.year in YEARS:
        nav.append(f'<a href="{next_m:%Y-%m}.html" rel="next">{calendar.month_name[next_m.month]} ›</a>')
    zone_text = " and ".join(zones) if mixed else zones[0]
    change = ""
    if mixed:
        change = " Daylight saving starts or ends this month, so each time shows its zone."
    desc = f"Auckland (Waitematā) high and low tides for {title}, from LINZ predictions. New Zealand time, metres above chart datum."
    body = (HEAD.format(title=f"{title} · Auckland tide tables", desc=html.escape(desc), canon=f"{prefix}.html")
            + f'<p class="chap-k mono">Auckland · LINZ station 070</p>\n<h1>{title}</h1>\n'
            + f'<p class="lede">High and low tides on the Waitematā, in New Zealand time ({zone_text}) and metres above chart datum.{change} Predictions, not for navigation.</p>\n'
            + f'<nav class="monthnav" aria-label="Other months">{"".join(nav)}<button type="button" class="print" onclick="print()">Print this month</button></nav>\n'
            + f'<table class="month"><caption>{title} · times {zone_text} · heights in metres</caption>\n'
            + '<thead><tr><th scope="col">Day</th><th scope="col" colspan="4">Tides in order (time, height)</th></tr></thead>\n<tbody>\n'
            + "\n".join(rows) + "\n</tbody></table>\n" + FOOT)
    (SITE / "tables" / f"{prefix}.html").write_text(body)

archive = SITE / "tables"
archive.mkdir(exist_ok=True)
for year in YEARS:
    for month in range(1, 13):
        month_page(year, month)

years = []
for year in YEARS:
    links = "".join(f'<li><a href="{year}-{m:02d}.html" data-ym="{year}-{m:02d}">{calendar.month_abbr[m]}</a></li>' for m in range(1, 13))
    years.append(f'<section aria-labelledby="y{year}"><h2 id="y{year}">{year}</h2><ol>{links}</ol></section>')
index = (HEAD.format(title="Auckland tide tables", desc="Monthly high and low tide tables for Auckland (Waitematā), 2025 to 2029, from LINZ predictions. New Zealand time, metres above chart datum.", canon="")
         + '<p class="chap-k mono">Auckland · LINZ station 070</p>\n<h1>Auckland tide tables</h1>\n'
         + '<p class="lede">Every published high and low for the Waitematā, a month to a page, 2025 to 2029. New Zealand time, metres above chart datum. Each month prints on one A4 page.</p>\n'
         + f'<div class="years">{"".join(years)}</div>\n' + FOOT)
(archive / "index.html").write_text(index)
print("events", len(events), "days", len(days), "pages", len(list(archive.glob("*.html"))))
