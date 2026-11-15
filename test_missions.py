"""Additional failure paths: missing records, failed grids, discovery, search."""
import numpy as np
import pandas as pd
import nasa_data
from test_stats import synth
from streamlit.testing.v1 import AppTest

def fake(lat,lon,params,start,end):
    dates=pd.date_range(f'{start}-01-01',f'{end}-12-01',freq='MS')
    values=synth(.3,years=end-start+1).set_axis(dates)
    # Only 9 usable years despite a 12-year request.
    values.loc[values.index.year<end-8]=np.nan
    return pd.DataFrame({p:values for p in params}),{p:'u' for p in params}
nasa_data.fetch_point=fake
nasa_data.fetch_grid=lambda *args,**kwargs: ({},9)
at=AppTest.from_file('app.py',default_timeout=180).run()
at.button(key='enter_observatory').click().run()
at.text_input(key='case_search').set_value('Odisha').run()
assert len([b for b in at.button if b.key and b.key.startswith('case_')])==1
at.text_input(key='case_search').set_value('no such mission 123').run()
assert any('No missions match' in e.value for e in at.info)
at.slider(key='years').set_value((2014,2025)).run()
at.button(key='go').click().run()
assert not at.exception,[e.value for e in at.exception]
assert any('at least 12 annual values' in e.value for e in at.info)
at.radio(key='mode').set_value('Region (map of trends)').run()
at.button(key='go').click().run()
assert not at.exception
assert any('No regional grid cells' in e.value for e in at.error)
print('Case search, incomplete years and failed regional data: PASS')
