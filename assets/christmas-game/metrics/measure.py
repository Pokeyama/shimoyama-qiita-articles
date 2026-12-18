"""Aggregate local Codex telemetry without exporting chat text, thread IDs or raw logs."""
import datetime as dt
import gzip
import json
from pathlib import Path
import sys
from collections import defaultdict

rates = {'gpt-6.3-astra':(200,10,1000),'gpt-6.2-sol':(50,2.5,250),'gpt-6.1-terra':(25,1.25,125)}
cols = ['input_tokens','cached_input_tokens','output_tokens','reasoning_output_tokens','total_tokens']
tz = dt.timezone(dt.timedelta(hours=9))
local = Path(__file__).parent
project = local.parents[2] / 'christmas-game'
cfg=json.loads(Path(sys.argv[1]).read_text())
start=dt.datetime.fromisoformat(cfg['start'])
def ts(row):
    return dt.datetime.fromisoformat(row['timestamp'].replace('Z','+00:00')).astimezone(tz)
def stamp(date):
    return date.isoformat(timespec='seconds')
agents=[]
messages=[]
total=defaultdict(int)
end=dt.datetime.now(tz)
if len(sys.argv)>2:
    end=dt.datetime.fromisoformat(sys.argv[2])
for file in (Path.home()/'.codex/sessions').glob('*/*/*/rollout-*.jsonl'):
    if file.stat().st_mtime < start.timestamp()-10:continue
    with file.open() as f:
        meta=json.loads(f.readline())
        m=meta['payload']
        parent=m['id']==cfg['parent']
        sub=m.get('source')
        spawn=sub.get('subagent',{}).get('thread_spawn',{}) if isinstance(sub,dict) else {}
        if not parent and (spawn.get('parent_thread_id')!=cfg['parent'] or not start<=ts(meta)<=end):continue
        name='director' if parent else spawn['agent_path'].split('/')[-1]
        if name not in ('director','village','soundscape','sleigh','playreview'):continue
        since=start if parent else ts(meta)
        base=cfg['baseline'] if parent else {}
        sample=None
        models=set()
        for line in f:
            try:r=json.loads(line)
            except ValueError:continue
            t=ts(r)
            if t>end:break
            pl=r['payload']
            if r['type']=='turn_context':
                model=pl['model']
            if t<since:continue
            if r['type']=='response_item' and pl.get('role')=='user' and parent and not pl.get('content',[{}])[0].get('text','').startswith('<environment_context>'):
                messages.append(stamp(t))
            if pl.get('type')=='token_count' and pl.get('info'):
                sample=pl['info']['total_token_usage']
                models.add(model)
                when=t
        assert sample and len(models)==1, (name,models)
        model=models.pop()
        used={k:sample[k]-base.get(k,0) for k in cols}
        assert used['total_tokens']==used['output_tokens']+used['input_tokens']
        a,b,c=rates[model]
        used['estimated_credits']=round(((used['input_tokens']-used['cached_input_tokens'])*a+used['cached_input_tokens']*b+used['output_tokens']*c)/1e6,6)
        for k,v in used.items():total[k]+=v
        until=end if parent else when
        agents.append(dict(task=name,model=model,start=stamp(since),end=stamp(until),seconds=round((until-since).total_seconds(),1),last_token_sample=stamp(when),**used))
agents.sort(key=lambda x:x['start'])
def summary(d):
    d['cached_percent']=round(100*d['cached_input_tokens']/d['input_tokens'],2)
    d['estimated_credits']=round(d['estimated_credits'],5)
models={}
for row in agents:
    m=models.setdefault(row['model'],defaultdict(int))
    for k in cols+['estimated_credits']:m[k]+=row[k]
    summary(row)
for d in [total,*models.values()]:summary(d)
paths=[project/'index.html',*sorted((project/'src').glob('*.*'))]
lines={str(p.relative_to(project)):len(p.read_text().splitlines()) for p in paths}
dist=[p.read_bytes() for p in (project/'dist').rglob('*') if p.is_file()]
report=dict(start=stamp(start),end=stamp(end),elapsed_seconds=round((end-start).total_seconds(),1),parent_previous_token_sample=cfg['sample'],messages=messages,agents=agents,models=models,total=total,lines=lines,source_lines=sum(lines.values()),dist_bytes=sum(map(len,dist)),gzip_bytes=sum(len(gzip.compress(p)) for p in dist),credits_per_million=rates)
(local/'report.json').write_text(json.dumps(report,indent=2)+'\n')
chart=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 388">','<rect width="1080" height="388" rx="18" fill="#101e40"/>','<g fill="#f9e7b8" font-family="sans-serif" font-size="17">']
duration=(end-start).total_seconds()
for sec in range(0,round(duration),120):
    x=246+730*sec/duration
    chart.append(f'<path d="M{x:.1f} 60v294" stroke="#3a4869"/><text x="{x:.1f}" y="42" text-anchor="middle">{sec//60}m</text>')
for i,a in enumerate(agents):
    elapsed=(dt.datetime.fromisoformat(a['start'])-start).total_seconds()
    x=246+730*max(0,elapsed)/duration
    width=730*a['seconds']/duration
    color=['#ffca70','#92dcf3','#92dcf3','#92dcf3','#fd8593'][i]
    y=80+i*57
    sec=round(a['seconds'])
    chart.append(f'<text x="26" y="{y+12}">{a["task"]} / {a["model"][4:]}</text><rect x="{x:.2f}" y="{y-7}" width="{width:.2f}" height="28" rx="5" fill="{color}"/><text x="{x+width+10:.2f}" y="{y+12}">{sec//60}:{sec%60:02d}</text>')
chart.append('</g></svg>')
(local/'timeline.svg').write_text('\n'.join(chart))
print([(x['task'],x['model'],x['seconds'],x['total_tokens']) for x in agents],total,report['messages'])
