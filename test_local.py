#!/usr/bin/env python3
"""
Lance ce script sur ton PC Windows pour tester l'accès à l'API.
python test_local.py
"""
import urllib.request, json, sys

TESTS = [
    # Test 1 : API records avec filtre cp
    ("https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets"
     "/prix-des-carburants-en-france-flux-instantane-v2/records"
     "?where=cp%20IN%20(%2276800%22%2C%2276120%22)&limit=3", "records API"),
    # Test 2 : Export CSV
    ("https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets"
     "/prix-des-carburants-en-france-flux-instantane-v2/exports/csv"
     "?where=cp%20IN%20(%2276800%22%2C%2276120%22)&limit=3&delimiter=%3B", "export CSV"),
    # Test 3 : Sans filtre (juste les 2 premiers)
    ("https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets"
     "/prix-des-carburants-en-france-flux-instantane-v2/records?limit=2", "sans filtre"),
]

headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0",
    "Accept": "application/json",
    "Referer": "https://data.economie.gouv.fr/",
}

for url, nom in TESTS:
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            body = r.read().decode("utf-8")
            print(f"\n✓ {nom}: HTTP {r.status}")
            print(body[:400])
    except urllib.error.HTTPError as e:
        print(f"\n✗ {nom}: HTTP {e.code} - {e.reason}")
    except Exception as e:
        print(f"\n✗ {nom}: {e}")
