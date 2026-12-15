"""Build five companion port tables from the annual LINZ CSVs.

Usage: python3 waitemata-tides-tools/ports.py /path/to/raw-downloads
Download each CSV as GAUGE-YYYY.csv using the URLs below. The existing
Auckland events and the printed monthly tables are owned by build.py.
"""
from datetime import datetime, date
from pathlib import Path
from zoneinfo import ZoneInfo
from urllib.parse import quote
from hashlib import sha256
import csv, json, sys

site = Path(__file__).resolve().parents[1] / 'waitemata-tides' / 'data'
src = Path(sys.argv[1])
zone = ZoneInfo('Pacific/Auckland')
years = range(2025, 2030)
ports = dict(AUCT=('070','Auckland'), TAUT=('073','Tauranga'), GIST=('078','Gisborne'),
             NAPT=('097','Napier'), WLGT=('071','Wellington'), OTAT=('030','Port Chalmers'))
# April PDF tables distinguish the repeated hour by type weight. Bold
# means NZDT, regular means NZST. Never infer a shift from the trend.
# Source location: replace csv/ and .csv with pdf/ and .pdf below.
fold = {
    'AUCT': {'2025-04-06T02:33':0, '2029-04-01T02:27':1},
    'GIST': {'2026-04-05T02:05':1, '2029-04-01T02:05':0},
    'NAPT': {'2026-04-05T02:47':0},
    'OTAT': {'2027-04-04T02:28':0, '2028-04-02T02:34':1},
    'TAUT': {'2025-04-06T02:25':0, '2029-04-01T02:18':1},
    'WLGT': {'2026-04-05T02:20':0, '2027-04-04T02:21':1},
}

def build(code, port, name):
    rows, seen, files = [], set(), []
    for year in years:
        path = src / f'{code}-{year}.csv'
        url = 'https://static.charts.linz.govt.nz/tide-tables/maj-ports/csv/' + quote(f'{name} {year}.csv')
        files.append(dict(url=url, sha256=sha256(path.read_bytes()).hexdigest()))
        if code=='AUCT':
            assert path.read_bytes()==(site/f'auckland-{year}.csv').read_bytes()
        with path.open(encoding='utf-8-sig',newline='') as f:
            reader=csv.reader(f)
            assert next(reader)[:2]==[port,name]
            next(reader)
            assert 'Daylight' in next(reader)[0]
            for day,_,month,yyyy,*records in reader:
                assert int(yyyy)==year
                label = date(year,int(month),int(day)).isoformat()
                assert label not in seen
                seen.add(label)
                for clock,value in zip(records[::2],records[1::2],strict=True):
                    if not clock:
                        assert not value
                        continue
                    wall=label+'T'+clock
                    t=datetime.fromisoformat(wall).replace(tzinfo=zone)
                    if t.utcoffset()!=t.replace(fold=1).utcoffset():
                        t=t.replace(fold=fold[code][wall])
                    assert datetime.fromtimestamp(t.timestamp(),zone).isoformat()==t.isoformat()
                    h=round(float(value)*10)
                    assert f'{h/10:.1f}'==value
                    rows.append((int(t.timestamp())//60,h))
    assert len(seen)==1826 and 7000<len(rows)<7200
    delta=[]
    previous=0
    for i,(minute,height) in enumerate(rows):
        if i:
            assert 220<minute-previous<550,(code,minute-previous)
        if 0<i<len(rows)-1:
            assert (height-rows[i-1][1])*(height-rows[i+1][1])>0
        delta.extend([minute-previous,height])
        previous=minute
    result=dict(name=name,port=port,source=files,minutesAndDecimetres=delta)
    if code=='AUCT':
        events=json.loads((site/'events.json').read_bytes())
        assert rows==[(t//60,round(float(h)*10)) for day in events.values() for _,h,t,_,_ in day]
    else:
        (site/f'{code}.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
    print(code,port,name,len(rows),len(seen),'days',len(fold[code]),'folds')
for key, (port, name) in ports.items():
    build(key,port,name)
