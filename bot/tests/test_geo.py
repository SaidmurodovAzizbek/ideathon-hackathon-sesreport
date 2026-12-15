from app.geo import find_store, fmt_km, grade, haversine_km, load_stores, nearest


def test_haversine_known_distance():
    # Toshkent (Amir Temur xiyoboni) → Samarqand (Registon) ≈ 266 km
    km = haversine_km(41.3111, 69.2797, 39.6547, 66.9758)
    assert 260 < km < 272


def test_nearest_sorted_and_limited():
    pairs = nearest(39.7661, 64.4302, limit=3)  # Buxoro, Oila Savdo yonida
    assert len(pairs) == 3
    assert pairs[0][0]["id"] == "s2"
    assert [p[1] for p in pairs] == sorted(p[1] for p in pairs)


def test_nearest_falls_back_when_far_away():
    pairs = nearest(41.31, 69.28, limit=2, max_km=1)  # Toshkent — yaqinda demo do'kon yo'q
    assert len(pairs) == 2


def test_demo_stores_are_in_bukhara():
    for s in load_stores():
        assert haversine_km(39.7676, 64.4231, s["lat"], s["lng"]) < 5, s["name"]


def test_custom_stores_are_found():
    extra = [{"id": "u1", "name": "Yangi", "lat": 39.77, "lng": 64.42, "trust": 80}]
    assert find_store("u1", extra)["name"] == "Yangi"
    assert nearest(39.77, 64.42, stores=[*load_stores(), *extra])[0][0]["id"] == "u1"


def test_stores_loaded_and_find():
    assert len(load_stores()) >= 10
    assert find_store("s1")["name"]
    assert find_store("nope") is None


def test_formatting_and_grades():
    assert fmt_km(0.23) == "230 m"
    assert fmt_km(3.456) == "3.5 km"
    assert [grade(x) for x in (95, 85, 70, 50, 49)] == ["A", "A", "B", "C", "D"]
