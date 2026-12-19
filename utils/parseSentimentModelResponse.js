const {
    SENTIMENT_LABELS,
    SENTIMENT_LABEL_VALUES
} = require('../constants/sentimentConfig');

// Model hosts name the classes differently (for example "LABEL_2").
const RAW_LABELS = Object.freeze({
    positive: SENTIMENT_LABELS.POSITIVE,
    label_2: SENTIMENT_LABELS.POSITIVE,
    neutral: SENTIMENT_LABELS.NEUTRAL,
    label_1: SENTIMENT_LABELS.NEUTRAL,
    negative: SENTIMENT_LABELS.NEGATIVE,
    label_0: SENTIMENT_LABELS.NEGATIVE
});

// Turns the response of a text-classification model into
// { label, confidence, scores }. Accepts both [[{ label, score }]] and
// [{ label, score }]. Throws when the response is not usable.
const parseSentimentModelResponse = (payload) => {
    const predictions = Array.isArray(payload?.[0]) ? payload[0] : payload;

    if (!Array.isArray(predictions) || predictions.length === 0) {
        throw new Error('Unexpected sentiment model response.');
    }

    const scores = Object.fromEntries(
        SENTIMENT_LABEL_VALUES.map(label => [label, 0])
    );

    predictions.forEach(prediction => {
        const rawLabel = String(prediction?.label ?? '').trim().toLowerCase();
        const label = Object.hasOwn(RAW_LABELS, rawLabel)
            ? RAW_LABELS[rawLabel]
            : undefined;

        if (label && Number.isFinite(prediction.score)) {
            scores[label] = prediction.score;
        }
    });

    const [label, confidence] = Object.entries(scores).sort(
        ([, first], [, second]) => second - first
    )[0];

    if (confidence <= 0) {
        throw new Error('Sentiment model returned no known sentiment label.');
    }

    return { label, confidence, scores };
};

module.exports = parseSentimentModelResponse;
