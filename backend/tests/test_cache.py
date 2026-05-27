import time

import pytest

from app.cache import TTLCache


def test_set_and_get() -> None:
    c = TTLCache()
    c.set("k", "hello", ttl=60)
    assert c.get("k") == "hello"


def test_get_missing_key() -> None:
    c = TTLCache()
    assert c.get("nope") is None


def test_expired_entry_returns_none() -> None:
    c = TTLCache()
    # Plant an already-expired entry directly in the store
    c._store["k"] = (time.time() - 1, "v")
    assert c.get("k") is None


def test_invalidate_removes_entry() -> None:
    c = TTLCache()
    c.set("k", 42)
    c.invalidate("k")
    assert c.get("k") is None


def test_invalidate_missing_key_is_noop() -> None:
    c = TTLCache()
    c.invalidate("missing")  # should not raise


def test_overwrite_key() -> None:
    c = TTLCache()
    c.set("k", "first", ttl=60)
    c.set("k", "second", ttl=60)
    assert c.get("k") == "second"


def test_default_ttl() -> None:
    c = TTLCache(default_ttl=300)
    c.set("k", "v")  # no explicit ttl → uses default
    assert c.get("k") == "v"


def test_stores_arbitrary_types() -> None:
    c = TTLCache()
    c.set("list", [1, 2, 3], ttl=60)
    c.set("dict", {"a": 1}, ttl=60)
    assert c.get("list") == [1, 2, 3]
    assert c.get("dict") == {"a": 1}
