"""Reconcile the preserved R6 proposal with the local route inventory. No network or DB writes."""
import csv
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HERE = ROOT / "qualification"
source = HERE / "R6_PROPOSED_IA_NODES.csv"
assessment = HERE / "R6_1_IA_NODE_EVIDENCE_ASSESSMENT.csv"
with source.open(encoding="utf-8-sig", newline="") as f:
    nodes = list(csv.DictReader(f))
with assessment.open(encoding="utf-8-sig", newline="") as f:
    evidence = {r["node_id"]: r for r in csv.DictReader(f)}
routes = {r["routePath"] for r in json.loads((ROOT / "src/legacy/slot-manifest.json").read_text(encoding="utf-8"))["routes"]}

# Decisions apply to structural proposals, not to the underlying competitor observations.
structural = {
    "home": ("public_page", "/", "Existing home"),
    "care-hub": ("category", "/services/", "Existing services index"),
    "learning-hub": ("category", "/learn/", "Existing learning index"),
    "about-hub": ("category", "/about/", "Existing about index"),
    "services": ("duplicate", "/services/", "Same scope as care-hub"),
    "education": ("duplicate", "/learn/", "Broad learning scope overlaps learning-hub"),
    "science": ("content_collection", "/learn/science/", "Existing scientific article index"),
    "public-education": ("topic_hub", "/learn/public-education/", "Existing public education index"),
    "videos": ("content_collection", "/learn/videos/", "Existing video index"),
    "visual-education": ("content_collection", "/learn/visual-education/", "Existing visual education index"),
    "news-drugs": ("content_collection", "/learn/news-drugs/", "Existing combined index; separate news indexes also exist"),
    "events": ("content_collection", "/learn/events/", "Existing events index"),
    "faqs": ("topic_hub", "/learn/faqs/", "Existing FAQ index"),
    "tools": ("topic_hub", "/learn/tools/", "Existing tools index"),
    "experts": ("content_collection", "/about/experts/", "Existing experts index; credentials require verification"),
    "expat": ("pending_business_verification", "/services/expat/", "Existing route; scope and availability require owner verification"),
    "contact": ("public_page", "/about/contact/", "Existing contact route"),
    "newsletter": ("administrative_entity", "/learn/newsletter/", "Existing route; consent and delivery configuration require verification"),
    "service-categories": ("submenu", "/services/", "Navigation grouping within existing service index"),
    "service-pages": ("internal_relationship", "/services/", "Collection of service pages; no separate public route needed"),
    "service-area": ("pending_business_verification", "", "Coverage areas are unverified"),
    "observed-patterns": ("internal_relationship", "", "Research evidence index only"),
}
aliases = {
    "Home": "/", "خانه": "/", "صفحه اصلی": "/",
    "Contact Us": "/about/contact/", "Contact": "/about/contact/", "تماس با ما": "/about/contact/", "تماس": "/about/contact/",
    "About Us": "/about/", "About us": "/about/", "About": "/about/", "درباره ما": "/about/",
    "FAQs": "/learn/faqs/", "سوالات متداول": "/learn/faqs/",
    "Events": "/learn/events/", "Newsletters": "/learn/newsletter/",
    "Research": "/learn/science/", "مقالات": "/learn/science/",
    "News": "/learn/medical-news/", "خدمات": "/services/", "خدمات ما": "/services/",
    "ویزیت پزشک در منزل": "/services/doctor/", "فیزیوتراپی در منزل": "/services/physiotherapy/",
    "پرستار سالمند": "/services/elderly/", "تزریقات در منزل": "/services/injections/",
}
administrative = {"Accessibility", "Privacy Policy", "Privacy Notice", "Terms of Use", "Cookies", "Careers", "Jobs", "Instagram", "اینستاگرام", "Facebook", "YouTube", "تلگرام", "English", "Español", "Deutsch", "Français", "Polski", "Русский", "繁體中文", "فارسی", "Viewers & Players"}
deferred = {"2", "3", "Mental Health", "Hospice Care", "Respite Care", "Genetics", "Personal Care", "Get involved", "Podcasts"}
assert len(nodes) == 82 and len({n["node_id"] for n in nodes}) == 82
assert set(evidence) == {n["node_id"] for n in nodes}
rows = []
for n in nodes:
    key, label = n["node_id"], n["label_fa"]
    if key in structural:
        disposition, target, reason = structural[key]
    elif n["page_type"] == "observed_menu_concept":
        target = aliases.get(label, "")
        if target:
            disposition, reason = "duplicate", "Observed competitor label mapped to existing scope; evidence only"
        elif label in administrative:
            disposition, reason = "administrative_entity", "Observed utility, legal, language or social navigation; no automatic public page"
        elif label in deferred:
            disposition, reason = "deferred_phase_2", "Observed concept outside verified current scope"
        else:
            disposition, reason = "internal_relationship", "Competitor observation only; no verified independent Behsan page"
    else:
        raise ValueError(f"Unclassified structural node: {key}")
    if target and target not in routes:
        raise ValueError(f"Missing local route {target}")
    rows.append({
        "node_id": key, "parent_id": n["parent_id"], "label_fa": label,
        "source_page_type": n["page_type"], "disposition": disposition, "local_route": target,
        "reason": reason, "source_status": n["status"], "owner_requirement": n["owner_requirement"],
        "source_domain_count": n["source_domain_count"], "source_observation_count": n["source_observation_count"],
        "evidence_assessment": evidence[key]["evidence_assessment"],
    })
assert all(not n["parent_id"] or n["parent_id"] in evidence for n in nodes)
assert len(structural) == sum(n["page_type"] != "observed_menu_concept" for n in nodes)
with (HERE / "IA_RECONCILIATION.csv").open("w", encoding="utf-8-sig", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=rows[0].keys())
    writer.writeheader()
    writer.writerows(rows)
with (HERE / "LEGACY_ROUTE_IA_CROSSWALK.csv").open("w", encoding="utf-8-sig", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=["route", "mapped_node_ids", "status"])
    writer.writeheader()
    for route in sorted(routes):
        ids = [r["node_id"] for r in rows if r["local_route"] == route]
        writer.writerow({"route": route, "mapped_node_ids": ";".join(ids),
                         "status": "mapped" if ids else "legacy_route_only"})
summary = {
    "source_sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
    "assessment_sha256": hashlib.sha256(assessment.read_bytes()).hexdigest(),
    "nodes": len(rows), "local_routes": len(routes),
    "dispositions": {d: sum(r["disposition"] == d for r in rows) for d in sorted({r["disposition"] for r in rows})},
    "note": "Candidate crosswalk only. Competitor observations do not verify Behsan services or authorize publication.",
}
(HERE / "IA_RECONCILIATION_SUMMARY.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps(summary, ensure_ascii=False))
