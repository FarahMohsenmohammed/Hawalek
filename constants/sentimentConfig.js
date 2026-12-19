// Sentiment categories stored for every analysed review.
const SENTIMENT_LABELS = Object.freeze({
    POSITIVE: 'positive',
    NEUTRAL: 'neutral',
    NEGATIVE: 'negative'
});

const SENTIMENT_LABEL_VALUES = Object.freeze(Object.values(SENTIMENT_LABELS));

// Life cycle of one sentiment analysis.
const SENTIMENT_STATUSES = Object.freeze({
    PENDING: 'pending',
    PROCESSING: 'processing',
    COMPLETED: 'completed',
    FAILED: 'failed'
});

// Values the owner can send as the sentiment filter.
const SENTIMENT_FILTERS = Object.freeze({
    ALL: 'all',
    ...SENTIMENT_LABELS
});

// Time ranges of the analytics. The key is what the client sends, the value
// is the number of days counted back from today (today included).
const SENTIMENT_TIME_RANGES = Object.freeze({
    last_7_days: 7,
    last_30_days: 30,
    last_90_days: 90,
    last_1_year: 365
});

const SENTIMENT_GROUPINGS = Object.freeze({
    DAILY: 'daily',
    WEEKLY: 'weekly',
    MONTHLY: 'monthly'
});

const SENTIMENT_DISPLAY_MODES = Object.freeze({
    COUNT: 'count',
    PERCENTAGE: 'percentage'
});

// Used when the client does not send the option.
const SENTIMENT_QUERY_DEFAULTS = Object.freeze({
    sentiment: SENTIMENT_FILTERS.ALL,
    range: 'last_30_days',
    grouping: SENTIMENT_GROUPINGS.DAILY,
    mode: SENTIMENT_DISPLAY_MODES.COUNT
});

// Egypt time, the same zone used by the other owner analytics.
const SENTIMENT_TIME_ZONE = 'Africa/Cairo';

// Pre-trained multilingual model (Arabic + English). It can be replaced
// from the environment without changing the code, as long as the service
// returns the standard text-classification response.
const DEFAULT_SENTIMENT_MODEL = 'cardiffnlp/twitter-xlm-roberta-base-sentiment';

const SENTIMENT_MODEL = Object.freeze({
    name: process.env.SENTIMENT_MODEL_NAME || DEFAULT_SENTIMENT_MODEL,
    url:
        process.env.SENTIMENT_API_URL ||
        `https://router.huggingface.co/hf-inference/models/${DEFAULT_SENTIMENT_MODEL}`,
    token: process.env.SENTIMENT_API_TOKEN || '',
    timeoutMs: Number(process.env.SENTIMENT_API_TIMEOUT_MS) || 10000,
    // Longer comments are cut before they are sent to the model.
    maxTextLength: 1000
});

// Retry rules for analyses that failed or were never started.
const SENTIMENT_RETRY = Object.freeze({
    maxAttempts: 5,
    // Wait 1, 2, 4, 8 ... minutes between attempts.
    baseDelayMs: 60 * 1000,
    batchSize: 50,
    // An analysis stuck in "processing" longer than this is put back in the queue.
    stuckAfterMs: 10 * 60 * 1000,
    intervalMs: 5 * 60 * 1000
});

module.exports = {
    SENTIMENT_LABELS,
    SENTIMENT_LABEL_VALUES,
    SENTIMENT_STATUSES,
    SENTIMENT_FILTERS,
    SENTIMENT_TIME_RANGES,
    SENTIMENT_GROUPINGS,
    SENTIMENT_DISPLAY_MODES,
    SENTIMENT_QUERY_DEFAULTS,
    SENTIMENT_TIME_ZONE,
    SENTIMENT_MODEL,
    SENTIMENT_RETRY
};
