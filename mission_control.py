"""Explainable discovery, exportable mission notes, and offline educational tours."""
from __future__ import annotations
import html
import json
from urllib.parse import urlencode
import pandas as pd
import streamlit as st
import streamlit.components.v1 as components
from cases import INTERESTS, LANDSCAPES
from nasa_data import VARIABLES

REGION_VARIABLES = {
    'Polar and ice': ['T2M', 'T2M_MIN', 'TS'],
    'Desert and dry land': ['T2M_MAX', 'QV2M', 'ALLSKY_SFC_SW_DWN'],
    'Rainforest': ['PRECTOTCORR', 'GWETROOT', 'EVLAND', 'QV2M'],
    'Mountains': ['T2M', 'PRECTOTCORR', 'PS'],
    'Farmland and plains': ['GWETROOT', 'PRECTOTCORR', 'T2M_MAX'],
    'City region': ['T2M_MIN', 'T2M_MAX', 'ALLSKY_SFC_SW_DWN', 'CLOUD_AMT'],
    'Open ocean': ['TS', 'WS10M', 'QV2M'],
    'Coast and delta': ['PRECTOTCORR', 'TS', 'QV2M', 'WS10M'],
    'Tidal estuary': ['PRECTOTCORR', 'WS10M', 'TS', 'QV2M'],
}
LANDSCAPES['Tidal estuary'] = dict(lat=20.0, lon=86.5, where='the Mahanadi delta, Odisha',
    note='These are regional weather proxies. POWER does not measure tides, salinity, streamflow or estuary water quality.')
GOALS = ['Find a long-term trend', 'Explore seasonal change', 'Look for an abrupt shift']

def recommend(interest, landscape):
    """Rank a closed catalog, never infer evidence or statistical significance."""
    requested = INTERESTS[interest]['vars']
    local = REGION_VARIABLES[landscape]
    candidates = set(requested + local)
    if landscape == 'Open ocean':
        candidates -= {'GWETROOT', 'EVLAND'}
    result = []
    for code in candidates:
        score = (4 if code in requested else 0) + (3 if code in local else 0)
        if code == requested[0]: score += 1
        reasons = []
        if code in requested: reasons.append('matches your investigation topic')
        if code in local: reasons.append('relevant to this landscape')
        result.append(dict(code=code, score=score, reason='; '.join(reasons)))
    return sorted(result, key=lambda r: (-r['score'], r['code']))

def render_finder(open_custom):
    st.markdown('### Not sure where to start?')
    st.caption('MISSION BUILDER · Three short questions turn your curiosity into a data search.')
    c1,c2,c3 = st.columns(3)
    qi = c1.selectbox('01 · What interests you?', list(INTERESTS), key='q_interest')
    ql = c2.selectbox('02 · What kind of place?', list(LANDSCAPES), key='q_land')
    goal = c3.selectbox('03 · What would you like to find?', GOALS, key='q_goal')
    suggestions = recommend(qi, ql)
    L = LANDSCAPES[ql]
    st.markdown(f'<div class="finder"><span class="eyebrow">MISSION BRIEF</span><br><b>{html.escape(qi)} · {html.escape(L["where"])}</b><br>{html.escape(INTERESTS[qi]["tip"])} {html.escape(L["note"])}</div>', unsafe_allow_html=True)
    st.caption('Explainable catalog matching · ranked by topic and landscape relevance, not predicted trend strength. No AI or live literature search is used.')
    cols = st.columns(min(3, len(suggestions)))
    for col, r in zip(cols, suggestions[:3]):
        v = VARIABLES[r['code']]
        col.markdown(f'<div class="suggestion"><span class="eyebrow">{html.escape(r["code"])}</span><h4>{html.escape(v["name"])}</h4><p>{html.escape(r["reason"])}</p></div>', unsafe_allow_html=True)
    pick = st.selectbox('Suggested measurement', [r['code'] for r in suggestions],
                        format_func=lambda c: VARIABLES[c]['name'], key='suggested_var')
    custom = st.checkbox('Choose my own coordinates', key='finder_custom')
    la,lo = L['lat'],L['lon']
    if custom:
        a,b=st.columns(2)
        la=a.number_input('Mission latitude',-90.,90.,float(la),key='finder_lat')
        lo=b.number_input('Mission longitude',-180.,180.,float(lo),key='finder_lon')
    target = {'Find a long-term trend':'Verdict and Evidence', 'Explore seasonal change':'Evidence → Which seasons drive the trend', 'Look for an abrupt shift':'Time windows → Did something change abruptly?'}[goal]
    st.info(f'Your reading route: {target}. All three tests run for every mission.')
    st.button('Launch guided investigation ↗', type='primary', key='finder_go', on_click=open_custom, args=(la,lo,pick))
    query = f'{L["where"]} {VARIABLES[pick]["name"]} climate trend'
    st.link_button('Explore related research in NASA NTRS ↗', 'https://ntrs.nasa.gov/search?' + urlencode({'q': query}))
    st.caption('Opens an external search for context; articles are not evidence of a trend at your selected grid cell.')

TOURS = {
    'Arctic warming': [('01 / SET A QUESTION','Is the Arctic getting warmer?','Start with Svalbard and air temperature. A case file supplies coordinates and a measurement, never a prewritten verdict.','78.25° N · 15.50° E'),
        ('02 / ACQUIRE','Follow the data to its source.','Launch a real investigation to request monthly NASA POWER values. Missing values remain missing; failed requests display an error.','NASA POWER → monthly observations / reanalysis'),
        ('03 / TEST','Separate signal from seasons.','Compare annual means, test within calendar months, and regress monthly anomalies. Inspect the rate per decade and its 95% confidence range.','Mann–Kendall · Seasonal MK · Regression'),
        ('04 / INTERPRET','A verdict needs context.','Read the actual result, inspect the seasonal chart, then vary the time window. Agreement between tests is useful, but they share the same data.','Next: run the Svalbard case below')],
    'Rainforest rainfall': [('01 / SET A QUESTION','Is the dry season changing?','Choose rain and drought, then rainforest. The finder connects rainfall with soil wetness, evaporation and humidity.','Southern Amazon · 10.50° S · 55.00° W'),
        ('02 / ACQUIRE','Ask for a long record.','Fetch monthly precipitation. The variable is mean daily precipitation in each month, not the total rainfall for that month.','PRECTOTCORR · mm/day'),
        ('03 / EXPLORE','Annual averages can hide a story.','Open Evidence to see month-by-month slopes. Then use Time windows to check whether the conclusion depends on your chosen start year.','Evidence → seasons → time windows'),
        ('04 / INTERPRET','Follow up without assuming cause.','Screen related water variables and inspect adjusted p-values. Correlations suggest follow-up questions; they do not prove deforestation caused a trend.','Next: run the Southern Amazon case below')],
}

def render_tours(open_case):
    st.markdown('### A flight simulator for your first investigation')
    st.caption('Two playable walkthroughs · no download required · instructional animations, not measured results.')
    choice=st.radio('Choose a demonstration',list(TOURS),horizontal=True,key='tour_choice')
    payload=json.dumps(TOURS[choice]).replace('</','<\\/')
    components.html('''<!doctype html><html><head><style>
*{box-sizing:border-box}body{margin:0;color:#e9efff;font:15px system-ui;background:#0c1428}article{border:1px solid #293650;border-radius:18px;padding:28px;min-height:300px;background:radial-gradient(ellipse at right top,#20336b,transparent 70%)}small{color:#7be7cf;letter-spacing:2px}h2{font-size:30px;letter-spacing:-1px;margin:20px 0 12px}p{color:#b6c5de;line-height:1.6;max-width:720px;min-height:72px}.meta{font:12px monospace;color:#a8bcff;margin:16px 0}.controls{display:flex;gap:8px;flex-wrap:wrap}button{background:#182543;border:1px solid #405071;color:#edf3ff;padding:10px 15px;border-radius:8px;cursor:pointer}button:focus-visible{outline:2px solid #7be7cf}.progress{height:3px;background:#25314c;margin-bottom:24px}.fill{height:100%;background:#7be7cf;transition:width .3s} @media(max-width:500px){h2{font-size:24px}article{padding:18px}p{min-height:120px}}</style></head><body><article>
<div class="progress"><div class="fill" id="bar"></div></div><div aria-live="polite"><small id="step"></small><h2 id="title"></h2><p id="body"></p><div class="meta" id="meta"></div></div>
<div class="controls"><button id="play">▶ Play tour</button><button id="prev">← Back</button><button id="next">Next →</button><button id="restart">↺ Restart</button></div></article><script>
const slides='''+payload+''';let i=0,timer=null;const $=id=>document.getElementById(id);function draw(){['step','title','body','meta'].forEach((id,k)=>$(id).textContent=slides[i][k]);$('bar').style.width=((i+1)/slides.length*100)+'%';$('prev').disabled=i===0;$('next').disabled=i===slides.length-1;}function stop(){clearInterval(timer);timer=null;$('play').textContent='▶ Play tour';}function play(){if(timer){stop();return;}if(i===slides.length-1)i=0;draw();$('play').textContent='Ⅱ Pause';timer=setInterval(()=>{if(i<slides.length-1){i++;draw();}else stop()},6500)}$('play').onclick=play;$('next').onclick=()=>{stop();i=Math.min(i+1,slides.length-1);draw()};$('prev').onclick=()=>{stop();i=Math.max(0,i-1);draw()};$('restart').onclick=()=>{stop();i=0;draw()};draw();</script></body></html>''',height=390,scrolling=True)
    case='Svalbard, Arctic' if choice=='Arctic warming' else 'Southern Amazon'
    st.button('Run this example with NASA data ↗',key='tour_run',on_click=open_case,args=(case,))

def render_notebook():
    records=st.session_state.setdefault('mission_notes',[])
    st.markdown('### Mission notebook')
    st.caption('Saved for this session. Export before closing the app; import your notebook to continue later.')
    if records:
        st.dataframe(pd.DataFrame(records)[['place','variable','years','trend_per_decade','units','confidence','note']],hide_index=True,width='stretch')
        st.download_button('Export notebook · JSON',json.dumps(records,indent=2), 'mission-notebook.json','application/json',key='notes_export')
    else: st.info('Run an investigation, add a note, and save it to collect your findings here.')
    uploaded=st.file_uploader('Restore a notebook',type=['json'],key='notebook_file')
    if uploaded and st.button('Import notebook',key='import_notes'):
        try:
            if uploaded.size>1_000_000: raise ValueError('Notebook must be smaller than 1 MB.')
            data=json.loads(uploaded.getvalue())
            fields={'place','variable','years','trend_per_decade','units','confidence','note'}
            if not isinstance(data,list) or len(data)>100 or any(not isinstance(r,dict) or not fields<=r.keys() for r in data):
                raise ValueError('Expected up to 100 exported mission records.')
            if any(any(not isinstance(r[k],(str,int,float)) for k in fields) for r in data): raise ValueError('Invalid record values.')
            st.session_state['mission_notes']=data
            st.rerun()
        except (ValueError,TypeError) as e: st.error(f'Could not import: {e}')
