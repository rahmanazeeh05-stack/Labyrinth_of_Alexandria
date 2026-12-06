package com.alexu.cse223.labyrinth.domain.engine;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

/** A clock for tests that only moves when the test says so. */
public final class TestClock extends Clock {

    private Instant now = Instant.parse("2026-01-01T10:00:00Z");

    /** Moves the clock forward. */
    public void advanceSeconds(long seconds) {
        now = now.plusSeconds(seconds);
    }

    @Override
    public ZoneId getZone() {
        return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
        return this;
    }

    @Override
    public Instant instant() {
        return now;
    }
}
