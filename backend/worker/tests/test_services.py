"""How the worker explains it when the storage refuses."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

import pytest
from botocore.exceptions import ClientError

from services import ServiceProblem, Storage

# Backblaze's own words, from 26 Dec 2026
LIMIT = "Cannot download file, download bandwidth or transaction (Class B) cap exceeded."


def refuse(message):
    def action():
        answer = {"Error": {"Code": "AccessDenied", "Message": message}, "ResponseMetadata": {"HTTPStatusCode": 403}}
        raise ClientError(answer, "GetObject")

    return action


@pytest.fixture
def storage():
    return Storage("localhost:1", "test", "test", "test", "test")


@pytest.fixture
def used_up_storage():
    """A storage on this laptop that refuses every download, because the free ones of the day are used up."""

    class Answers(BaseHTTPRequestHandler):
        def do_GET(self):
            text = f"<Error><Code>AccessDenied</Code><Message>{LIMIT}</Message></Error>".encode()
            self.send_response(403)
            self.send_header("Content-Length", str(len(text)))
            self.end_headers()
            self.wfile.write(text)

        def do_HEAD(self):  # A question for the size only. Its answer never has a text, so the reason is lost.
            self.send_response(403)
            self.end_headers()

        def log_message(self, *_):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Answers)
    Thread(target=server.serve_forever, daemon=True).start()
    yield Storage(f"http://127.0.0.1:{server.server_port}", "test", "test", "test", "test")
    server.shutdown()
    server.server_close()


def test_the_daily_limit_is_explained(storage):
    with pytest.raises(ServiceProblem, match="5:30 in the morning"):
        storage.ask(refuse(LIMIT))


def test_a_download_also_finds_out_about_the_daily_limit(used_up_storage, tmp_path):
    # With other settings, boto3 asks for the size first, and the admin would read about a wrong key.
    with pytest.raises(ServiceProblem, match="5:30 in the morning"):
        used_up_storage.download("uploads/photo.jpg", tmp_path / "photo.jpg")


def test_a_wrong_key_is_still_explained_as_a_wrong_key(storage):
    with pytest.raises(ServiceProblem, match="Check the S3_ values"):
        storage.ask(refuse("not entitled"))
