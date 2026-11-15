from streamlit.testing.v1 import AppTest
at=AppTest.from_file('app.py',default_timeout=90).run()
assert not at.exception
assert at.button(key='enter_observatory')
assert not at.sidebar.number_input
at.button(key='enter_earth').click().run()
assert not at.exception
assert at.selectbox(key='earth_destination').value=='Bhubaneswar, Odisha'
at.selectbox(key='earth_destination').set_value('Custom coordinates').run()
at.number_input(key='earth_lat').set_value(19.72).run()
assert not at.exception
at.button(key='back_landing').click().run()
assert at.button(key='enter_observatory')
at.button(key='enter_observatory').click().run()
assert at.radio(key='home_page').value=='Mission control'
assert not at.exception
print('Landing, both entry routes, Earth controls, return navigation: PASS')
