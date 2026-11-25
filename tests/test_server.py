import unittest
from urllib.request import urlopen
from threading import Thread
from http.server import HTTPServer

from tetris import create_server


class ServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = create_server(port=0)
        cls.thread = Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.thread.join()
        cls.server.server_close()

    def test_root_serves_game_page(self):
        with urlopen(self.base + "/") as response:
            html = response.read().decode()
        self.assertEqual(response.status, 200)
        self.assertIn("Neon Blocks", html)
        self.assertIn("/static/game.js", html)

    def test_static_game_script_is_served(self):
        with urlopen(self.base + "/static/game.js") as response:
            js = response.read().decode()
        self.assertEqual(response.status, 200)
        self.assertIn("localStorage", js)
        self.assertIn("hardDrop", js)

    def test_unknown_route_returns_not_found(self):
        from urllib.error import HTTPError
        with self.assertRaises(HTTPError) as error:
            urlopen(self.base + "/missing")
        self.assertEqual(error.exception.code, 404)


if __name__ == "__main__":
    unittest.main()
