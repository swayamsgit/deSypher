"""Run the whole Streamlit UI headlessly with the NASA call replaced by a mock (CI only; the real app never does this)."""
import pandas as pd
import nasa_data
from test_stats import synth

def fake_point(lat, lon, params, start, end):
    idx = pd.date_range(f"{start}-01-01", f"{end}-12-01", freq="MS")
    cols = {p: synth(0.3 if i % 2 else -0.2, years=end - start + 1).set_axis(idx) for i, p in enumerate(params)}
    return pd.DataFrame(cols), {p: "u" for p in params}

nasa_data.fetch_point = fake_point
from streamlit.testing.v1 import AppTest
from cases import CASES, INTERESTS, LANDSCAPES

def ok(at, label):
    assert not at.exception, [e.value for e in at.exception]
    print(label, "OK")

at = AppTest.from_file("app.py", default_timeout=180).run(); ok(at, "landing")
at.button(key='enter_observatory').click().run()
cases = [b for b in at.button if b.key and b.key.startswith("case_")]
assert len(cases) == len(CASES) == 20, len(cases)
html = " ".join(m.value for m in at.markdown)
assert 'A changing planet' in html
print('landing and 20 missions OK')
at.radio(key='home_page').set_value('Demo theater').run(); ok(at,'demo theater')
at.radio(key='tour_choice').set_value('Rainforest rainfall').run(); ok(at,'second tour')
at.radio(key='home_page').set_value('Guided investigation').run()

# guided finder
at.session_state["q_interest"] = "Rain and drought"; at.session_state["q_land"] = "Rainforest"; at.run(); ok(at, "guided finder")
assert at.button(key="finder_go")
at.button(key="finder_go").click().run(); ok(at, "finder -> investigate")

# back, then case file one click
at.button(key="back").click().run(); ok(at, "back")
at.radio(key="home_page").set_value("Mission control").run()
at.button(key="case_1").click().run(); ok(at, "case file (one click)")
html = " ".join(m.value for m in at.markdown)
assert "stripes" in html and html.count("<i style=") >= 40
print("   tabs:", [t.label for t in at.tabs])
assert len(at.tabs) == 9
assert any("windows of 12 or more years" in m.value for m in at.markdown), "window takeaway missing"
assert any("abrupt shift" in m.value.lower() or "Pettitt" in m.value for m in at.markdown)
print("   query params after run:", dict(at.query_params))
assert at.query_params["var"] == ["T2M"] or at.query_params["var"] == "T2M"

# compare
at.selectbox(key="cmp_pick").set_value("Central Europe").run()
at.button(key="cmp_go").click().run(); ok(at, "compare two places")
assert any("gap between the two places" in m.value or "No significant difference" in m.value for m in at.markdown)

# notebook
at.text_area(key='mission_note').set_value('Check another period').run()
at.button(key='save_note').click().run(); ok(at,'save finding')
assert len(at.session_state['mission_notes']) == 1
assert at.session_state['mission_notes'][0]['note'] == 'Check another period'

# manual + region
at.sidebar.radio(key="mode").set_value("Region (map of trends)").run()
at.button(key="go").click().run(); ok(at, "region mode")

# share link
at2 = AppTest.from_file("app.py", default_timeout=180)
at2.query_params["lat"] = "13.5"; at2.query_params["lon"] = "2.0"; at2.query_params["var"] = "PRECTOTCORR"
at2.query_params["from"] = "1990"; at2.query_params["to"] = "2020"
at2.run(); ok(at2, "shared link opens investigation")
assert any("headline" in m.value for m in at2.markdown)
assert at2.session_state["years"] == (1990, 2020)
print("   shared link restored years:", at2.session_state["years"])

# Short period must fail gracefully, without a result.
at2.slider(key='years').set_value((2019,2025)).run()
at2.button(key='go').click().run(); ok(at2,'short period validation')
assert any('at least 12 years' in e.value for e in at2.error)
from mission_control import recommend
assert recommend('Rain and drought','Rainforest')[0]['code']=='PRECTOTCORR'
assert not {'GWETROOT','EVLAND'} & {r['code'] for r in recommend('Rain and drought','Open ocean')}
print('discovery relevance and ocean exclusions OK')
