"""Live API checks for the new web app. Needs internet (NASA POWER). Run: python test_api.py"""
from fastapi.testclient import TestClient
import server

c = TestClient(server.app)

def test_catalog():
    r = c.get("/api/catalog"); assert r.status_code == 200
    j = r.json(); assert len(j["cases"]) == 20

def test_short_range_rejected():
    r = c.get("/api/investigate", params={"lat": 20.3, "lon": 85.8, "code": "T2M", "y0": 2020, "y1": 2025})
    assert r.status_code == 400

def test_investigate_point():
    r = c.get("/api/investigate", params={"lat": 20.3, "lon": 85.8, "code": "T2M"})
    assert r.status_code == 200, r.text
    j = r.json(); assert "res" in j and "health" in j and "windows" in j

def test_bad_inputs():
    g = lambda **k: c.get("/api/investigate", params=k).status_code
    assert g(lat=95, lon=0, code="T2M") == 400
    assert g(lat=0, lon=190, code="T2M") == 400
    assert g(lat=20, lon=85, code="NOPE") == 400
    assert g(lat=20, lon=85, code="T2M", y0=1970, y1=2000) == 400
    assert g(lat=20, lon=85, code="T2M", y0=2000, y1=2030) == 400
    assert g(lat=20, lon=85, code="T2M", scope="region", half=5, step=0.5) == 400  # too many grid points
    assert c.get("/api/recommend", params={"interest": "x", "landscape": "y"}).status_code == 400

def test_units_and_variables():
    cat = c.get("/api/catalog").json()
    assert len(cat["variables"]) == 13 and len(cat["cases"]) == 20
    j = c.get("/api/investigate", params={"lat": 78.25, "lon": 15.5, "code": "T2M"}).json()
    r = j["res"]
    assert j["units"] in ("C", "\u00b0C") and 40 <= r["n_years"] <= 45
    assert -30 < r["mean"] < 5            # Svalbard annual mean air temperature, degrees C
    assert 0.3 < r["per_decade"] < 1.5    # strong Arctic warming, published rates are of this order
    assert r["confidence"] == "Strong" and r["n_significant"] == 3
    assert len(j["screening"]) == 13 and j["health"]["missing"] == 0
    assert all(0 <= row["p"] <= 1 for row in j["screening"])
    assert j["windows"]["rows"] and j["then_now"]["rows"]

def test_compare_and_csv():
    r = c.get("/api/compare", params={"lat": 28.5, "lon": 77, "lat2": 78.25, "lon2": 15.5, "code": "T2M", "y0": 1981, "y1": 2025})
    assert r.status_code == 200 and r.json()["b"]["per_decade"] > r.json()["a"]["per_decade"]
    r = c.get("/api/series.csv", params={"lat": 28.5, "lon": 77})
    assert r.status_code == 200 and "T2M" in r.text.splitlines()[0]

if __name__ == "__main__":
    for f in (test_catalog, test_short_range_rejected, test_investigate_point, test_bad_inputs, test_units_and_variables, test_compare_and_csv):
        f(); print("ok", f.__name__)
