const { retryPendingSentiments } = require('../services/reviewSentimentService');
const { SENTIMENT_RETRY } = require('../constants/sentimentConfig');

let isRunning = false;

// ==========================================
// RETRY FAILED SENTIMENT ANALYSES
// ==========================================

const runSentimentRetry = async () => {

    // Never start a run while the previous one is still working.
    if (isRunning) {
        return;
    }

    isRunning = true;

    try {

        const summary = await retryPendingSentiments();

        if (summary.processed > 0) {

            console.log(
                `[Sentiment Job] processed ${summary.processed}: ` +
                `${summary.completed} completed, ${summary.failed} failed.`
            );
        }

    } catch (error) {

        console.error(
            '[Sentiment Job] Failed:',
            error.message
        );

    } finally {

        isRunning = false;
    }
};


// ==========================================
// START SENTIMENT RETRY JOB
// ==========================================
//
// Runs once when the server starts (to pick up work left by a restart),
// then every few minutes.
//

const startSentimentRetryJob = () => {

    runSentimentRetry();

    setInterval(() => {

        runSentimentRetry();

    }, SENTIMENT_RETRY.intervalMs);
};


module.exports = {
    startSentimentRetryJob,
    runSentimentRetry
};
