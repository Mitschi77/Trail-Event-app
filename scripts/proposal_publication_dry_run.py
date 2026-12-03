#!/usr/bin/env python3
"""Read-only dry-run classifier for approved event proposals.

Input: a JSON array of {id, proposal_type, payload} rows exported from
public.event_change_proposals. This tool never connects to or writes to Supabase.
"""
import argparse
import json
import re
from collections import Counter
from datetime import date
from pathlib import Path


def load_catalog(path):
    source = path.read_text(encoding="utf-8")
    match = re.search(r"const EVENTS=", source)
    if not match:
        raise ValueError("const EVENTS= not found in index.html")
    events, _ = json.JSONDecoder().raw_decode(source[match.end():])
    event_by_id = {}
    route_to_event = {}
    for event in events:
        event_id = event.get("id")
        if not event_id or event_id in event_by_id:
            raise ValueError(f"Missing or duplicate catalog event ID: {event_id!r}")
        event_by_id[event_id] = event
        for route in event.get("routes") or []:
            route_id = route.get("id")
            if not route_id or route_id in route_to_event:
                raise ValueError(f"Missing or duplicate catalog route ID: {route_id!r}")
            route_to_event[route_id] = event_id
    return event_by_id, route_to_event


def body_for(proposal_type, payload):
    if proposal_type == "new_event":
        for key in ("event", "proposedValue"):
            if isinstance(payload.get(key), dict):
                return payload[key]
    if proposal_type == "new_route":
        for key in ("proposedValue", "route"):
            if isinstance(payload.get(key), dict):
                return payload[key]
    if proposal_type in ("event_change", "route_change", "data_correction"):
        if isinstance(payload.get("proposedValue"), dict):
            return payload["proposedValue"]
    return None


def valid_date(value):
    if not isinstance(value, str):
        return False
    try:
        return date.fromisoformat(value).isoformat() == value
    except ValueError:
        return False



def fallback_date_warnings(value, path="payload"):
    """Find explicit prior-edition fallback dates that must never auto-publish."""
    warnings = []
    if isinstance(value, dict):
        date_status = value.get("dateStatus")
        fallback_year = value.get("fallbackYear")
        target_edition = value.get("targetEdition")
        if isinstance(date_status, str) and date_status.startswith("fallback_"):
            warnings.append(f"{path}: dateStatus={date_status!r} marks a fallback date.")
        if (isinstance(fallback_year, int) and not isinstance(fallback_year, bool)
                and isinstance(target_edition, int) and not isinstance(target_edition, bool)
                and fallback_year != target_edition):
            warnings.append(
                f"{path}: fallbackYear {fallback_year} differs from targetEdition {target_edition}."
            )
        for key, child in value.items():
            warnings.extend(fallback_date_warnings(child, f"{path}.{key}"))
    elif isinstance(value, list):
        for index, child in enumerate(value):
            warnings.extend(fallback_date_warnings(child, f"{path}[{index}]"))
    return warnings

def classify(rows, event_by_id, route_to_event):
    proposed_events = {}
    for row in rows:
        if row.get("proposal_type") == "new_event":
            payload = row.get("payload") or {}
            body = body_for("new_event", payload)
            if isinstance(body, dict) and isinstance(body.get("id"), str) and body["id"]:
                proposed_events.setdefault(body["id"], []).append(row.get("id"))

    results = []
    for row in rows:
        proposal_id = row.get("id")
        proposal_type = row.get("proposal_type")
        payload = row.get("payload") if isinstance(row.get("payload"), dict) else {}
        body = body_for(proposal_type, payload)
        reasons = []
        targets = {}
        status = "valid"

        def review(reason):
            nonlocal status
            if status != "unsupported":
                status = "needs_review"
            reasons.append(reason)

        def unsupported(reason):
            nonlocal status
            status = "unsupported"
            reasons.append(reason)

        for warning in fallback_date_warnings(payload):
            review("Vorjahres-Ersatzdatum nicht automatisch übernehmen: " + warning)

        if proposal_type == "new_event":
            if not isinstance(body, dict):
                unsupported("Kein eindeutig unterstütztes Event-Objekt (event/proposedValue).")
            else:
                event_id = body.get("id")
                targets["event_id"] = event_id
                required = ("id", "name", "country", "date")
                missing = [key for key in required if not isinstance(body.get(key), str) or not body[key].strip()]
                if missing:
                    review("Pflichtfelder fehlen: " + ", ".join(missing))
                if not valid_date(body.get("date")):
                    review("Eventdatum fehlt oder ist kein gültiges YYYY-MM-DD-Datum.")
                if not isinstance(body.get("routes"), list) or not body["routes"]:
                    review("Event benötigt mindestens eine Route.")
                if not isinstance(event_id, str) or not event_id:
                    review("Event-ID fehlt oder ist kein Textwert.")
                elif event_id in event_by_id:
                    review("Event-ID existiert bereits im öffentlichen Katalog; als Dublette/Änderung prüfen.")
                if event_id and len(proposed_events.get(event_id, [])) > 1:
                    review("Event-ID kommt mehrfach in den neuen Eventvorschlägen vor.")

        elif proposal_type == "new_route":
            if not isinstance(body, dict):
                unsupported("Kein eindeutig unterstütztes Streckenobjekt (proposedValue/route).")
            else:
                event_id = payload.get("eventId") or body.get("eventId")
                route_id = payload.get("routeId") or body.get("id")
                targets.update(event_id=event_id, route_id=route_id)
                if not isinstance(event_id, str) or not isinstance(route_id, str) or not event_id or not route_id:
                    review("Event-ID oder Strecken-ID fehlt bzw. ist kein Textwert.")
                if isinstance(route_id, str) and route_id in route_to_event:
                    review("Strecken-ID existiert bereits im öffentlichen Katalog.")
                parent_exists = isinstance(event_id, str) and event_id in event_by_id
                parent_proposed = bool(isinstance(event_id, str) and proposed_events.get(event_id))
                if not parent_exists and not parent_proposed:
                    review("Eltern-Event-ID lässt sich weder im Katalog noch unter den mitgelieferten neuen Events auflösen.")
                elif parent_proposed and not parent_exists:
                    targets["parent_event_source"] = "new_event_proposal"
                for key in ("name",):
                    if not isinstance(body.get(key), str) or not body[key].strip():
                        review(f"Pflichtfeld {key} fehlt.")
                for key in ("km", "hm"):
                    value = body.get(key)
                    if isinstance(value, bool) or not isinstance(value, (int, float)) or value < 0:
                        review(f"{key} muss als nichtnegative JSON-Zahl vorliegen.")
                if not valid_date(body.get("date")):
                    review("Streckendatum fehlt oder ist ungültig.")
                if body.get("id") and payload.get("routeId") and body["id"] != payload["routeId"]:
                    review("routeId und proposedValue.id widersprechen sich.")

        elif proposal_type == "event_change":
            event_id = payload.get("eventId")
            targets["event_id"] = event_id
            if not isinstance(event_id, str) or not event_id:
                unsupported("Eventänderung ohne gültige Event-ID.")
            elif event_id not in event_by_id:
                review("Ziel-Event-ID ist im aktuellen Katalog nicht vorhanden.")
            review("Änderung benötigt noch eine geprüfte Feld-Allowlist bzw. typisierte Merge-Regel.")

        elif proposal_type in ("route_change", "data_correction"):
            event_id, route_id = payload.get("eventId"), payload.get("routeId")
            targets.update(event_id=event_id, route_id=route_id)
            if not isinstance(event_id, str) or not isinstance(route_id, str) or not event_id or not route_id:
                unsupported("Änderung/Korrektur ohne gültige Event- und Strecken-ID.")
            else:
                actual_parent = route_to_event.get(route_id)
                if actual_parent is None:
                    review("Ziel-Strecken-ID ist im aktuellen Katalog nicht vorhanden.")
                elif actual_parent != event_id:
                    review("Strecken-ID gehört im Katalog zu einem anderen Event als der angegebene eventId.")
                if proposal_type == "route_change":
                    review("Streckenänderung benötigt noch eine geprüfte Feld-Allowlist bzw. typisierte Merge-Regel.")
                else:
                    review("Datenkorrektur benötigt noch eine geprüfte Feld-Allowlist; routeIndex ist kein Ersatz für routeId.")
        else:
            unsupported(f"Unbekannter proposal_type: {proposal_type!r}")

        if status == "valid":
            reasons.append("Strukturelle Referenzprüfung bestanden; keine Veröffentlichungsfreigabe.")
        results.append({
            "proposal_id": proposal_id,
            "proposal_type": proposal_type,
            "classification": status,
            "targets": targets,
            "reasons": reasons,
        })

    counts = Counter(item["classification"] for item in results)
    return {
        "mode": "read-only-dry-run",
        "publication_performed": False,
        "catalog": {"events": len(event_by_id), "routes": len(route_to_event)},
        "input_proposals": len(rows),
        "counts": {key: counts.get(key, 0) for key in ("valid", "needs_review", "unsupported")},
        "results": results,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, default=Path("index.html"))
    parser.add_argument("--proposals", type=Path, required=True,
                        help="JSON array or object containing a proposals array")
    parser.add_argument("--output", type=Path, help="Optional JSON report path")
    args = parser.parse_args()
    raw = json.loads(args.proposals.read_text(encoding="utf-8"))
    rows = raw.get("proposals", []) if isinstance(raw, dict) else raw
    if not isinstance(rows, list):
        parser.error("Proposal input must be a JSON array or contain a proposals array.")
    event_by_id, route_to_event = load_catalog(args.catalog)
    report = classify(rows, event_by_id, route_to_event)
    rendered = json.dumps(report, ensure_ascii=False, indent=2)
    if args.output:
        args.output.write_text(rendered + "\n", encoding="utf-8")
    print(json.dumps({key: value for key, value in report.items() if key != "results"},
                     ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
