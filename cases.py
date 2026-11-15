"""
cases.py - curated case files and the tables behind the guided finder.

Every case is a QUESTION worth asking of the data, not a conclusion. The app never claims a result in
advance: the verdict always comes from the data that was just downloaded.
Coordinates are grid-cell centres (0.5 deg); variable codes are NASA POWER parameter names.
"""
from __future__ import annotations

THEMES = ["Heat and cold", "Rain and drought", "Sunlight and air", "Oceans", "Wind"]

CASES: dict[str, dict] = {
    "Svalbard, Arctic": dict(
        theme="Heat and cold", lat=78.25, lon=15.5, var="T2M",
        ask="The Arctic is warming faster than the global average. Does the satellite-era record show it here, and in which months is it strongest?",
        learn="What a strong, clear trend looks like, and how the month-by-month chart finds the season behind it."),
    "Antarctic Peninsula": dict(
        theme="Heat and cold", lat=-65.0, lon=-64.0, var="T2M",
        ask="The Peninsula warmed rapidly in the late 20th century, and studies report a pause afterwards. Does one straight line describe what happened since 1981?",
        learn="Why a linear test can miss a rise-then-pause pattern. Check the Time windows tab."),
    "Tibetan Plateau": dict(
        theme="Heat and cold", lat=31.5, lon=90.5, var="T2M",
        ask="Mountain regions are reported to warm faster than lowlands at similar latitudes. Is the high plateau one of them?",
        learn="Altitude effects, and why one 50 km grid cell averages over very uneven terrain."),
    "North India: hot days, warm nights": dict(
        theme="Heat and cold", lat=28.5, lon=77.0, var="T2M_MIN",
        ask="Do the coolest hours of the day warm faster than the hottest? Start with the daily minimum here, then check the daily maximum in the screening tab.",
        learn="Minimum versus maximum temperature, and how to use variable screening to compare related measurements."),
    "Persian Gulf coast": dict(
        theme="Heat and cold", lat=25.5, lon=51.5, var="QV2M",
        ask="Heat is most dangerous when the air is also moist. Is the air here holding more water vapour than it used to?",
        learn="Specific humidity as a direct response to warming: warmer air can hold more moisture."),
    "Sahel, West Africa": dict(
        theme="Rain and drought", lat=13.5, lon=2.0, var="PRECTOTCORR",
        ask="Rainfall collapsed in the 1970s and 80s droughts. Is there a recovery since 1981, and is it significant?",
        learn="Recovery after a decline, and how big year-to-year swings can hide a real change."),
    "Southern Amazon": dict(
        theme="Rain and drought", lat=-10.5, lon=-55.0, var="PRECTOTCORR",
        ask="Studies link deforestation to a longer dry season in southern Amazonia. Look at the month-by-month chart for the dry-season months.",
        learn="A trend that lives in only a few months can be invisible in the annual average."),
    "Murray-Darling basin, Australia": dict(
        theme="Rain and drought", lat=-34.5, lon=146.0, var="PRECTOTCORR",
        ask="Southeastern Australia went through a long drought from the late 1990s to about 2009. Does the rainfall record show a step change?",
        learn="Abrupt shifts, and what the change-point finder says that a straight line cannot."),
    "US Southwest": dict(
        theme="Rain and drought", lat=36.0, lon=-112.0, var="GWETROOT",
        ask="Researchers have described a prolonged dry spell in the Southwest. Is the soil where plant roots live getting drier?",
        learn="Soil wetness as a drought indicator, and how it compares with rainfall in the same place."),
    "Western Mediterranean": dict(
        theme="Rain and drought", lat=38.5, lon=-4.0, var="PRECTOTCORR",
        ask="The Mediterranean is a climate-change hotspot with projected drying. Does rainfall already show a significant change?",
        learn="Why rain trends are harder to detect than temperature trends. Compare the 'normal swing' column in the screening tab."),
    "North India: sunlight": dict(
        theme="Sunlight and air", lat=28.5, lon=77.0, var="ALLSKY_SFC_SW_DWN",
        ask="Papers report reduced surface sunlight over parts of South Asia, often linked to aerosols. Do sunlight and cloud tell the same story?",
        learn="Separating haze from cloud: compare sunlight with cloud amount in the screening tab."),
    "North China Plain": dict(
        theme="Sunlight and air", lat=36.0, lon=115.5, var="ALLSKY_SFC_SW_DWN",
        ask="Sunlight at the surface fell for decades under heavy air pollution, and some studies report a recovery after emission controls. Which does 1981 to now show?",
        learn="Trend reversals: the answer depends on the years you pick. Try the window heatmap."),
    "Central Europe": dict(
        theme="Sunlight and air", lat=51.0, lon=10.0, var="ALLSKY_SFC_SW_DWN",
        ask="European skies are reported to have cleared after air-pollution cuts, a pattern called brightening. Is more sunlight reaching the ground?",
        learn="Same variable as the Indian and Chinese cases, possibly a different story. Use Compare to put them side by side."),
    "Central Pacific": dict(
        theme="Oceans", lat=0.0, lon=-150.0, var="TS",
        ask="El Niño and La Niña swing this ocean by a degree or more. Is a long-term warming trend still visible underneath?",
        learn="Natural cycles versus trends, and why autocorrelation matters for significance."),
    "Bay of Bengal": dict(
        theme="Oceans", lat=14.0, lon=88.0, var="TS",
        ask="Warm seas fuel cyclones. Has the surface of the Bay warmed, and in which season?",
        learn="A seasonal breakdown for an ocean region. Compare it with the Central Pacific."),
    "Kazakh steppe": dict(
        theme="Wind", lat=50.0, lon=65.0, var="WS10M",
        ask="Wind speeds over land were reported to fall for decades, then partly recover. What does this record say?",
        learn="Reversals, and why wind trends in model-based data deserve a cross-check against observations."),
}

# Guided finder: "what are you curious about" -> variables worth checking
INTERESTS: dict[str, dict] = {
    "Heat and cold": dict(vars=["T2M", "T2M_MAX", "T2M_MIN", "TS"], theme="Heat and cold",
                          tip="Start with average air temperature, then compare daily highs with daily lows."),
    "Rain and drought": dict(vars=["PRECTOTCORR", "GWETROOT", "RH2M", "EVLAND"], theme="Rain and drought",
                             tip="Rain is noisy. Soil wetness and humidity often show a clearer signal."),
    "Sunshine and clouds": dict(vars=["ALLSKY_SFC_SW_DWN", "CLOUD_AMT"], theme="Sunlight and air",
                                tip="If sunlight changes but cloud does not, haze or aerosols are a good suspect."),
    "Moist air": dict(vars=["QV2M", "RH2M", "T2M"], theme="Heat and cold",
                      tip="Specific humidity rises with warming; relative humidity can fall even as the air gets wetter."),
    "Wind and pressure": dict(vars=["WS10M", "PS"], theme="Wind",
                              tip="Wind trends in model data are the hardest to trust. Treat results as leads."),
}

# Guided finder: "what kind of place" -> a representative grid cell
LANDSCAPES: dict[str, dict] = {
    "Polar and ice": dict(lat=78.25, lon=15.5, where="Svalbard", note="Polar regions warm fastest, and winter months often carry the signal."),
    "Desert and dry land": dict(lat=23.0, lon=6.0, where="the central Sahara", note="With little rain, rain trends are noisy. Temperature and humidity are usually clearer."),
    "Rainforest": dict(lat=-3.0, lon=-60.0, where="central Amazonia", note="Forests recycle their own rain, so humidity and rainfall tend to move together."),
    "Mountains": dict(lat=31.5, lon=90.5, where="the Tibetan Plateau", note="One grid cell averages over peaks and valleys, so read results as regional."),
    "Farmland and plains": dict(lat=41.5, lon=-93.5, where="the US Corn Belt", note="Crops depend on summer rain, soil wetness and heat."),
    "City region": dict(lat=28.5, lon=77.0, where="the Delhi region", note="A 50 km grid cell blurs a city. Expect regional signals, not street-level ones."),
    "Open ocean": dict(lat=0.0, lon=-150.0, where="the central Pacific", note="Oceans change slowly and are dominated by cycles such as El Niño."),
    "Coast and delta": dict(lat=22.0, lon=89.0, where="the Ganges delta", note="Coasts mix land and sea signals. Surface temperature and humidity are good starting points."),
}

CASES.update({
    'Odisha coast: changing rainfall': dict(theme='Rain and drought',lat=20.3,lon=85.8,var='PRECTOTCORR',ask='How has rainfall around Bhubaneswar changed, and do monsoon months tell a different story from the annual average?',learn='Compare annual and seasonal signals near home, then inspect record coverage.'),
    'Mahanadi delta: coastal signals': dict(theme='Oceans',lat=20.0,lon=86.5,var='TS',ask='Is regional surface temperature changing near this estuary? Compare humidity and wind as follow-up measurements.',learn='Regional weather is context for an estuary, not a measurement of tides, salinity or water quality.'),
    'Sahara: desert heat': dict(theme='Heat and cold',lat=23.0,lon=6.0,var='T2M_MAX',ask='Are average daily maximum temperatures changing in the central Sahara?',learn='Compare highs and lows; a monthly average cannot count individual heatwave days.'),
    'Mumbai: warmer nights?': dict(theme='Heat and cold',lat=19.0,lon=72.8,var='T2M_MIN',ask='Do minimum temperatures show a long-term trend in this coastal city region?',learn='A coarse regional cell cannot isolate an urban heat-island effect.'),
})
