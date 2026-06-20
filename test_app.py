import unittest
from app import app, fetch_and_parse_feed

class TestApp(unittest.TestCase):
    def setUp(self):
        self.app = app.test_client()
        self.app.testing = True

    def test_fetch_and_parse_feed(self):
        # Test directly
        releases = fetch_and_parse_feed()
        self.assertIsInstance(releases, list)
        self.assertGreater(len(releases), 0)
        
        # Verify first entry structure
        first = releases[0]
        self.assertIn("id", first)
        self.assertIn("title", first)
        self.assertIn("updated", first)
        self.assertIn("link", first)
        self.assertIn("content", first)
        
        print("Test feed fetch successful. Count:", len(releases))

    def test_api_endpoint(self):
        # Test Flask route
        response = self.app.get('/api/releases?refresh=true')
        self.assertEqual(response.status_code, 200)
        json_data = response.get_json()
        self.assertEqual(json_data["status"], "success")
        self.assertIn("last_fetched", json_data)
        self.assertIsInstance(json_data["releases"], list)
        self.assertGreater(len(json_data["releases"]), 0)
        print("API endpoint test successful. Version notes parsed successfully.")

if __name__ == "__main__":
    unittest.main()
