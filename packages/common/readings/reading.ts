/** Any count at a point in time, or its change over the week ending then. */
type Reading = {
    time: number;
    value: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

const WEEK_MS = 7 * DAY_MS;

/** Weekly collection began here. Earlier readings are too sparse to draw or compare. */
const WEEKLY_START = Date.UTC(2024, 3, 1);

/** Captures further apart than this can't support a claim about "a week" or an exact month. */
const MAX_STEP_MS = 21 * DAY_MS;

/** Captures closer together than this are too noisy to scale up to a week. */
const MIN_STEP_MS = 4 * DAY_MS;

/** Change per week, skipping gaps and captures taken too close together. */
const getWeeklyChanges = (readings: Reading[]): Reading[] => {
    const changes: Reading[] = [];
    let [previous] = readings;

    for (const reading of readings.slice(1)) {
        if (previous === undefined) {
            break;
        }

        const step = reading.time - previous.time;

        if (step < MIN_STEP_MS) {
            continue;
        }

        if (step <= MAX_STEP_MS) {
            changes.push({
                time: reading.time,
                value: ((reading.value - previous.value) / step) * WEEK_MS,
            });
        }

        previous = reading;
    }

    return changes;
};

/**
 * The change ending at the newest reading. Undefined right after a gap, so a resumed artist
 * doesn't have months of growth reported as one week.
 */
const getLatestWeeklyChange = (readings: Reading[]): number | undefined => {
    const latest = getWeeklyChanges(readings).at(-1);
    const end = readings.at(-1);

    return latest !== undefined &&
        end !== undefined &&
        end.time - latest.time < MIN_STEP_MS
        ? latest.value
        : undefined;
};

/** The oldest time that counts as recent. Weekly artists stay well inside it, even after a missed sync. */
const getRecentCutoff = (): number => Date.now() - MAX_STEP_MS;

const isRecent = (time: number): boolean => time >= getRecentCutoff();

export {
    DAY_MS,
    getLatestWeeklyChange,
    getRecentCutoff,
    getWeeklyChanges,
    isRecent,
    MAX_STEP_MS,
    WEEK_MS,
    WEEKLY_START,
};
export type { Reading };
