"""The two services on the internet that the render worker uses.

Jobs      the queue in the database (Supabase). It uses the secret key, which skips the access rules, so this key must
          never leave the laptop. database/migrations/0005_grants.sql lists the little it may do.
Storage   the photos, clips and finished videos (Backblaze B2, see docs/storage.md)
"""

from datetime import UTC, datetime, timedelta
from pathlib import Path

import boto3
import requests
from boto3.exceptions import Boto3Error
from botocore.config import Config
from botocore.exceptions import ClientError, ConnectionError, HTTPClientError, IncompleteReadError

LONGEST_WAIT = 30  # seconds without any answer
FILE_TYPES = {".mp4": "video/mp4", ".jpg": "image/jpeg", ".heic": "image/heic"}  # what this laptop uploads
# Uploads are deleted after 30 days. Like the website, stop using them half a day earlier (frontend upload-age.ts).
UPLOADS_LAST = timedelta(days=29.5)


class NoConnection(Exception):
    """The service can't be reached right now. Trying again later can help."""


class ServiceProblem(Exception):
    """The service refused. Trying again doesn't help. The message is for the admin."""


class Jobs:
    def __init__(self, url: str, secret_key: str):
        self.address = f"{url.rstrip('/')}/rest/v1"
        self.session = requests.Session()
        self.session.headers["apikey"] = secret_key

    def find_next(self) -> dict | None:
        """The render that has waited longest, with the details of its video."""
        columns = "id, quality, music, attempts, videos(id, type, title, event_id, events(event_date))"
        rows = self.ask("GET", "jobs", {"select": columns, "status": "eq.queued", "order": "created_at", "limit": 1})
        return rows[0] if rows else None

    def take(self, job: dict) -> bool:
        """Marks a job as "rendering". False if it is no longer waiting, for example because its event was deleted."""
        # The database replaces "now" by its own time, so a wrong clock on this laptop doesn't matter.
        changes = {"status": "rendering", "started_at": "now", "attempts": job["attempts"] + 1}
        query = {"id": f"eq.{job['id']}", "status": "eq.queued", "select": "id"}
        return bool(self.ask("PATCH", "jobs", query, changes))

    def requeue_unfinished(self) -> int:
        """Puts all renders that are marked as "rendering" back into the queue. Gives back how many there were."""
        changes = {"status": "queued", "started_at": None}
        return len(self.ask("PATCH", "jobs", {"status": "eq.rendering", "select": "id"}, changes))

    def show_online(self) -> None:
        """Saves the time, so the website knows that this laptop is running."""
        self.ask("PATCH", "worker_status", {"id": "eq.1", "select": "id"}, {"last_seen_at": "now"})

    def update(self, job_id: str, changes: dict) -> bool:
        """False if the job no longer exists."""
        return bool(self.ask("PATCH", "jobs", {"id": f"eq.{job_id}", "select": "id"}, changes))

    def list_media(self, video_id: str) -> list[dict]:
        """The photos and clips of a video, without the ones that were removed on the review screen or are too old."""
        columns = "trim_start, trim_end, is_muted, media!inner(id, kind, file_name, file_type, storage_key)"
        query = {"select": columns, "video_id": f"eq.{video_id}", "is_removed": "is.false", "media.status": "eq.ready"}
        query["media.created_at"] = f"gt.{(datetime.now(UTC) - UPLOADS_LAST).isoformat()}"
        # The edits of a clip belong to the video, not to the file. Here they are one thing.
        return [row.pop("media") | row for row in self.ask("GET", "video_media", query)]

    def ask(self, method: str, table: str, query: dict, changes: dict | None = None) -> list[dict]:
        try:
            answer = self.session.request(
                method,
                f"{self.address}/{table}",
                params=query,
                json=changes,
                headers={"Prefer": "return=representation"},
                timeout=LONGEST_WAIT,
            )
        except requests.RequestException as error:
            raise NoConnection(f"The database can't be reached ({type(error).__name__}).") from error
        if answer.status_code >= 500 or answer.status_code == 429:
            raise NoConnection(f"The database is not working right now ({answer.status_code}).")
        if answer.status_code in (401, 403):
            raise ServiceProblem(
                f"The database refused the render laptop ({answer.status_code}). "
                "Check SUPABASE_URL and SUPABASE_SECRET_KEY in backend/.env."
            )
        if not answer.ok:
            raise ServiceProblem(f"The database refused a request ({answer.status_code}): {answer.text[:300]}")
        try:
            return answer.json()
        except requests.JSONDecodeError as error:  # the connection broke, or a Wi-Fi login page answered
            raise NoConnection("The database gave an unreadable answer.") from error


class Storage:
    def __init__(self, endpoint: str, region: str, bucket: str, key_id: str, secret_key: str):
        self.bucket = bucket
        self.client = boto3.client(
            "s3",
            # Backblaze shows the endpoint without "https://"
            endpoint_url=endpoint if "://" in endpoint else f"https://{endpoint}",
            region_name=region,
            aws_access_key_id=key_id,
            aws_secret_access_key=secret_key,
            config=Config(
                s3={"addressing_style": "path"},
                connect_timeout=LONGEST_WAIT,
                read_timeout=LONGEST_WAIT,
                retries={"mode": "standard", "total_max_attempts": 5},
                # Amazon's newest extra checksums are not known to work with every other storage
                request_checksum_calculation="when_required",
                response_checksum_validation="when_required",
            ),
        )

    def check(self) -> None:
        """A harmless question, to find a wrong key before the first video."""
        self.ask(self.client.list_objects_v2, Bucket=self.bucket, Prefix="videos/", MaxKeys=1)

    def download(self, key: str, file: Path) -> bool:
        """False if the file is no longer there."""
        try:
            self.ask(self.client.download_file, self.bucket, key, str(file))
        except FileNotFoundError:
            return False
        return True

    def upload(self, file: Path, key: str) -> None:
        with file.open("rb") as content:
            self.ask(
                self.client.upload_fileobj,
                content,
                self.bucket,
                key,
                ExtraArgs={"ContentType": FILE_TYPES[file.suffix]},
            )

    def delete(self, key: str) -> None:
        # Backblaze keeps older versions of a file. Without naming the version, it would only hide the file.
        found = self.ask(self.client.list_object_versions, Bucket=self.bucket, Prefix=key)
        for version in found.get("Versions", []) + found.get("DeleteMarkers", []):
            self.ask(self.client.delete_object, Bucket=self.bucket, Key=key, VersionId=version["VersionId"])

    def ask(self, action, *words, **options) -> dict | None:
        try:
            return action(*words, **options)
        except ClientError as error:
            status = error.response["ResponseMetadata"]["HTTPStatusCode"]
            if status == 404:
                raise FileNotFoundError(str(error)) from error
            if status >= 500 or status == 429:
                raise NoConnection(f"The storage is not working right now ({status}).") from error
            if "cap exceeded" in str(error):  # the daily limit of the free plan, see docs/storage.md
                raise ServiceProblem(
                    "Today's free downloads from the storage are used up. They start again at 5:30 in the morning. "
                    "Press Retry after that."
                ) from error
            raise ServiceProblem(
                f"The storage refused the render laptop: {error}. "
                "Check the S3_ values in backend/.env, and the limits on backblaze.com."
            ) from error
        except (ConnectionError, HTTPClientError, IncompleteReadError, Boto3Error) as error:
            raise NoConnection(f"The storage can't be reached ({type(error).__name__}).") from error
