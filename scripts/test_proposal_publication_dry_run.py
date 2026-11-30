import unittest

from proposal_publication_dry_run import classify


class PublicationDryRunTests(unittest.TestCase):
    def setUp(self):
        self.events = {
            "existing-event": {"id": "existing-event"},
        }
        self.routes = {"existing-route": "existing-event"}

    def test_new_route_accepts_existing_parent_and_new_id(self):
        rows = [{
            "id": "p1", "proposal_type": "new_route",
            "payload": {"eventId": "existing-event", "routeId": "new-route",
                        "proposedValue": {"id": "new-route", "name": "Long Trail",
                                          "km": 42.0, "hm": 1800, "date": "2027-06-01"}}
        }]
        report = classify(rows, self.events, self.routes)
        self.assertEqual(report["counts"]["valid"], 1)

    def test_new_route_can_reference_new_event_in_same_batch(self):
        rows = [
            {"id": "e1", "proposal_type": "new_event", "payload": {
                "event": {"id": "new-event", "name": "Race", "country": "AT",
                          "date": "2027-06-01", "routes": [{"id": "r1"}]}}},
            {"id": "r1", "proposal_type": "new_route", "payload": {
                "eventId": "new-event", "routeId": "new-route",
                "proposedValue": {"id": "new-route", "name": "Route",
                                  "km": 20, "hm": 900, "date": "2027-06-01"}}},
        ]
        report = classify(rows, self.events, self.routes)
        self.assertEqual(report["results"][1]["classification"], "valid")
        self.assertEqual(report["results"][1]["targets"]["parent_event_source"], "new_event_proposal")

    def test_event_id_collision_is_review_not_create(self):
        rows = [{"id": "p1", "proposal_type": "new_event", "payload": {
            "event": {"id": "existing-event", "name": "Race", "country": "AT",
                      "date": "2027-06-01", "routes": [{"id": "new-route"}]}}}]
        report = classify(rows, self.events, self.routes)
        self.assertEqual(report["results"][0]["classification"], "needs_review")

    def test_route_must_belong_to_declared_event(self):
        rows = [{"id": "p1", "proposal_type": "route_change", "payload": {
            "eventId": "other-event", "routeId": "existing-route", "field": "date",
            "newValue": "2027-06-02"}}]
        report = classify(rows, self.events, self.routes)
        self.assertIn("anderen Event", " ".join(report["results"][0]["reasons"]))

    def test_patch_never_claims_publish_ready(self):
        rows = [{"id": "p1", "proposal_type": "data_correction", "payload": {
            "eventId": "existing-event", "routeId": "existing-route",
            "field": "hm", "newValue": 1200}}]
        report = classify(rows, self.events, self.routes)
        self.assertEqual(report["results"][0]["classification"], "needs_review")

    def test_unsupported_payload_is_quarantined(self):
        report = classify([{"id": "p1", "proposal_type": "new_event", "payload": {}}],
                          self.events, self.routes)
        self.assertEqual(report["results"][0]["classification"], "unsupported")


if __name__ == "__main__":
    unittest.main()
