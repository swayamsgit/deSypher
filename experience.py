"""deSypher cinematic entry, brand assets and recreational Earth exploration."""
import base64
import html
from pathlib import Path
from urllib.parse import quote, urlencode
import streamlit as st
import streamlit.components.v1 as components

ASSETS=Path(__file__).parent/'assets'

def asset_uri(name,mime):
    p=ASSETS/name
    return f'data:{mime};base64,'+base64.b64encode(p.read_bytes()).decode() if p.exists() else ''

def logo_html(width=190):
    return f'<img class="desypher-logo" src="{asset_uri("desypher-logo.svg","image/svg+xml")}" alt="deSypher" width="{width}">'

def enter(page='Mission control'):
    st.session_state.update(entered=True,arrival=True,home_page=page)

def leave():
    st.session_state.update(entered=False)
    st.session_state.pop('run',None)
    st.query_params.clear()

def cinematic_landing():
    image=asset_uri('expedition-hero.jpg','image/jpeg')
    st.markdown('''<style>
[data-testid="stSidebar"],header[data-testid="stHeader"]{display:none!important}.block-container{max-width:none!important;padding:0!important}.stApp{background:#080a0e!important}.stMainBlockContainer{padding-top:0!important}[data-testid="stVerticalBlock"]{gap:0}
.cinema{position:relative;isolation:isolate;min-height:100svh;overflow:hidden;color:#fff;background:#352b28}.cinema:before{content:'';position:absolute;inset:0;z-index:-2;background:linear-gradient(180deg,#080b1220 15%,#12100e11 45%,#080a0f 100%),url("'''+image+'''") center 50%/cover;animation:approach 18s ease-out both}.cinema:after{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#100e1122,transparent 80%)}
.cinema-nav{position:absolute;top:24px;left:3vw;right:3vw;display:flex;justify-content:space-between;align-items:center}.cinema-nav img{width:210px;height:auto;filter:drop-shadow(0 2px 12px #0005)}.cinema-nav span{font:11px monospace;letter-spacing:3px;color:#fff9}.cinema-line{position:absolute;right:20%;top:0;height:100%;width:1px;background:#ffffff22}.cinema-cross{position:absolute;right:calc(20% - 7px);bottom:23%;font-size:25px}.cinema-copy{position:absolute;left:5vw;bottom:25%;max-width:850px;width:73%}.cinema-copy .eyebrow{color:#fce6d7;font-size:11px}.cinema-copy h1{font:400 clamp(42px,5vw,78px)/1.04 'Arial Narrow',Arial,sans-serif;letter-spacing:-3px;color:white;margin:24px 0 18px;max-width:850px}.cinema-copy p{max-width:480px;color:#eee6df;font-size:15px;line-height:1.6}.cinema-footer{position:absolute;left:5vw;right:5vw;bottom:7%;border-top:1px solid #ffffff33;padding-top:20px;display:flex;justify-content:space-between;gap:24px}.cinema-footer span{font:11px monospace;letter-spacing:1.5px;color:#d5c3b7}.cinema-footer p{width:250px;font-size:13px;color:#ded2c8;line-height:1.6;margin:0}.st-key-enter_observatory{position:absolute!important;left:5vw;bottom:17svh;width:240px!important;z-index:5}.st-key-enter_observatory button{background:#e8eee8!important;color:#18211d!important;border:0!important;border-radius:0!important;min-height:48px;font-weight:600!important}.st-key-enter_earth{position:absolute!important;right:3vw;top:51px;width:185px!important;z-index:5}.st-key-enter_earth button{border:0!important;border-bottom:1px solid #fff7!important;border-radius:0!important;background:transparent!important;color:white!important}.cinema-scroll{position:absolute;right:26%;bottom:9%;font:10px monospace;letter-spacing:3px;color:#eeded0}@keyframes approach{from{transform:scale(1.08)}to{transform:scale(1)}}
@media(max-width:700px){.cinema-nav img{width:160px}.cinema-nav span{display:none}.cinema-copy{width:90%;bottom:29%;}.cinema-copy h1{font-size:46px;letter-spacing:-2px}.cinema-footer p{width:160px;font-size:11px}.cinema-footer span{font-size:9px;max-width:120px}.cinema-line{right:8%}.cinema-cross{right:calc(8% - 7px)}.cinema-scroll{display:none}.st-key-enter_earth{top:39px;width:155px!important}.st-key-enter_observatory{bottom:20svh}}@media(prefers-reduced-motion:reduce){.cinema:before{animation:none}}
</style>''',unsafe_allow_html=True)
    st.markdown('<section class="cinema"><div class="cinema-nav">'+logo_html(210)+'<span>AN EARTH SYSTEM OBSERVATORY</span><div style="width:185px"></div></div><div class="cinema-line"></div><span class="cinema-cross">✦</span><div class="cinema-copy"><span class="eyebrow">CURIOSITY IS OUR COORDINATE.</span><h1>Beyond the ordinary.<br>Closer to discovery.</h1><p>A new perspective on the planet we call home.<br>Follow the data. Find the pattern. deSypher Earth.</p></div><div class="cinema-footer"><span>01 / THE NEXT CHAPTER<br><br>EXPLORE · QUESTION · DISCOVER</span><p>Decades of NASA data.<br>One place to uncover what is changing, and why it matters.</p></div><div class="cinema-scroll">YOUR MISSION AWAITS ↗</div></section>',unsafe_allow_html=True)
    st.button('Enter the observatory ↗',key='enter_observatory',on_click=enter,width='stretch')
    st.button('Explore Earth ↗',key='enter_earth',on_click=enter,args=('Earth lounge',),width='stretch')
    st.stop()

def arrival_animation():
    if st.session_state.pop('arrival',False):
        st.markdown('''<div class="arrival" aria-hidden="true"><div class="jump-stars"></div><div class="arrival-core"><div class="orbit-loader"><i></i><b></b><span></span></div>'''+logo_html(230)+'''<p>ENTERING THE OBSERVATORY</p><div class="arrival-track"><i></i></div><small>A new perspective is coming into view.</small></div></div>''',unsafe_allow_html=True)

def loading_html(label='Establishing a NASA uplink',detail='Requesting monthly Earth records. This can take a moment.'):
    return '<div class="mission-loading"><div class="orbit-loader"><i></i><b></b><span></span></div><div><span class="eyebrow">deSypher / MISSION SEQUENCE</span><h3>'+html.escape(label)+'</h3><p>'+html.escape(detail)+'</p><div class="signal-track"><i></i></div></div></div>'

PLACES={
    'Bhubaneswar, Odisha':(20.2961,85.8245,11),
    'Chilika Lake, Odisha':(19.72,85.32,10),
    'Mount Everest':(27.9881,86.925,12),
    'Grand Canyon':(36.1069,-112.1129,11),
    'Amazon rainforest':(-3.4653,-62.2159,7),
    'Sahara desert':(23.4162,25.6628,6),
    'Great Barrier Reef':(-18.2871,147.6992,8),
    'Svalbard, Arctic':(78.2232,15.6469,9),
}

def earth_lounge(open_custom):
    st.markdown('<div class="earth-intro"><span class="eyebrow">THE EARTH LOUNGE / NO HYPOTHESIS REQUIRED</span><h1>Get a little lost.<br><em>On a remarkable planet.</em></h1><p>A detour for the curious. Wander through satellite views, jump into Google Earth, or turn a place into your next investigation.</p></div>',unsafe_allow_html=True)
    st.info('Google Earth and satellite maps are not live video. Imagery is collected at different times and may be months or years old.')
    l,r=st.columns([2,1])
    pick=l.selectbox('Choose your next destination',list(PLACES)+['Custom coordinates'],key='earth_destination')
    if pick=='Custom coordinates':
        a,b=st.columns(2)
        lat=a.number_input('Earth latitude',-90.,90.,20.2961,key='earth_lat')
        lon=b.number_input('Earth longitude',-180.,180.,85.8245,key='earth_lon')
        zoom=10
    else: lat,lon,zoom=PLACES[pick]
    zoom=r.slider('Satellite zoom',2,18,zoom,key='earth_zoom')
    query=f'{lat},{lon}'
    earth_url='https://earth.google.com/web/search/'+quote(query,safe='')
    a,b,c=st.columns(3)
    a.link_button('Open in Google Earth ↗',earth_url,type='primary',width='stretch')
    b.link_button('Open satellite map ↗','https://www.google.com/maps?'+urlencode({'q':query,'t':'k','z':zoom}),width='stretch')
    c.button('Investigate this place ↗',on_click=open_custom,args=(lat,lon,'T2M'),key='earth_investigate',width='stretch')
    src='https://maps.google.com/maps?'+urlencode({'q':query,'ll':query,'t':'k','z':zoom,'output':'embed'})
    components.iframe(src,height=570,scrolling=False)
    st.caption('Embedded view: Google Maps satellite imagery. Use “Open in Google Earth” for Google’s full 3D globe in a new tab. If the embedded map is unavailable, use either external link above.')
    st.markdown('<div class="earth-foot"><span>✦ &nbsp; TAKE THE SCENIC ROUTE.</span><span>EXPLORATION MODE · '+f'{lat:.4f}°, {lon:.4f}°'+'</span></div>',unsafe_allow_html=True)
    with st.expander('About the imagery'):
        st.markdown('Imagery dates and attribution belong to the map provider. These views are for exploration; they are separate from the NASA POWER data used in scientific investigations. [How Google collects imagery](https://support.google.com/earth/answer/6327779?hl=en).')
