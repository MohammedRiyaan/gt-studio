"""How the worker explains it when the storage refuses."""

import pytest
from botocore.exceptions import ClientError

from services import ServiceProblem, Storage


def refuse(message):
    def action():
        answer = {"Error": {"Code": "AccessDenied", "Message": message}, "ResponseMetadata": {"HTTPStatusCode": 403}}
        raise ClientError(answer, "GetObject")

    return action


@pytest.fixture
def storage():
    return Storage("localhost:1", "test", "test", "test", "test")


def test_the_daily_limit_is_explained(storage):
    # Backblaze's own words, from 26 Dec 2026
    limit = "Cannot download file, download bandwidth or transaction (Class B) cap exceeded."
    with pytest.raises(ServiceProblem, match="5:30 in the morning"):
        storage.ask(refuse(limit))


def test_a_wrong_key_is_still_explained_as_a_wrong_key(storage):
    with pytest.raises(ServiceProblem, match="Check the S3_ values"):
        storage.ask(refuse("not entitled"))
