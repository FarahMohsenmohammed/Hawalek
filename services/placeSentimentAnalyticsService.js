const mongoose = require('mongoose');
const Place = require('../models/Place');
const ReviewSentiment = require('../models/ReviewSentiment');
const createHttpError = require('../utils/createHttpError');
const parseSentimentQuery = require('../utils/parseSentimentQuery');
const {
    MILLISECONDS_PER_DAY,
    toLocalDate,
    shiftLocalDate,
    buildBucketKeys
} = require('../utils/sentimentDates');
const {
    createEmptyCounts,
    mergeCounts,
    buildSentimentStats
} = require('../utils/sentimentStats');
const {
    SENTIMENT_STATUSES,
    SENTIMENT_TIME_RANGES,
    SENTIMENT_GROUPINGS,
    SENTIMENT_TIME_ZONE
} = require('../constants/sentimentConfig');

const defaultModels = {
    Place,
    ReviewSentiment
};

// Unit used by MongoDB to cut a date into buckets.
const BUCKET_UNITS = Object.freeze({
    [SENTIMENT_GROUPINGS.DAILY]: 'day',
    [SENTIMENT_GROUPINGS.WEEKLY]: 'week',
    [SENTIMENT_GROUPINGS.MONTHLY]: 'month'
});

// ==========================================
// DATA SOURCE
// ==========================================
// Only reviews whose analysis is "completed" are counted. Pending, failed and
// not yet analysed reviews are left out, so they are also not part of the
// percentage denominator. A review belongs to the day it was created, in
// Egypt time (Africa/Cairo). Weeks start on Monday.
// Needs MongoDB 5.0+ ($dateTrunc).

const toLocalDayExpression = (dateExpression) => ({
    $dateToString: {
        format: '%Y-%m-%d',
        date: dateExpression,
        timezone: SENTIMENT_TIME_ZONE
    }
});

// First day of the bucket (YYYY-MM-DD) of each review.
const toBucketExpression = (grouping) =>
    toLocalDayExpression({
        $dateTrunc: {
            date: '$reviewCreatedAt',
            unit: BUCKET_UNITS[grouping],
            timezone: SENTIMENT_TIME_ZONE,
            ...(grouping === SENTIMENT_GROUPINGS.WEEKLY && {
                startOfWeek: 'monday'
            })
        }
    });

// Rows look like: { _id: { bucket, label }, count }
const countSentimentsPerBucket = (
    { placeId, grouping, fromLocalDate, now, days },
    ReviewSentimentModel
) =>
    ReviewSentimentModel.aggregate([
        {
            $match: {
                place: new mongoose.Types.ObjectId(placeId),
                status: SENTIMENT_STATUSES.COMPLETED,
                // Wide limit that can use the index. The exact limit is the
                // local day filter below.
                reviewCreatedAt: {
                    $gte: new Date(now.getTime() - (days + 1) * MILLISECONDS_PER_DAY),
                    $lte: now
                }
            }
        },
        {
            $addFields: {
                localDay: toLocalDayExpression('$reviewCreatedAt'),
                bucket: toBucketExpression(grouping)
            }
        },
        { $match: { localDay: { $gte: fromLocalDate } } },
        {
            $group: {
                _id: { bucket: '$bucket', label: '$label' },
                count: { $sum: 1 }
            }
        }
    ]);

const groupRowsByBucket = (rows) => {
    const countsByBucket = new Map();

    rows.forEach(({ _id, count }) => {
        if (!countsByBucket.has(_id.bucket)) {
            countsByBucket.set(_id.bucket, createEmptyCounts());
        }

        countsByBucket.get(_id.bucket)[_id.label] = count;
    });

    return countsByBucket;
};

// A place that does not exist and a place of another owner give the same
// answer, so ids of other owners' places cannot be discovered.
const assertPlaceBelongsToOwner = async (ownerId, placeId, PlaceModel) => {
    const place = await PlaceModel.exists({ _id: placeId, owner: ownerId });

    if (!place) {
        throw createHttpError(
            'This place does not belong to your account.',
            403
        );
    }
};

// Sentiment analytics of ONE place of the owner.
//
// query: { placeId, sentiment, range, grouping, mode }
//   sentiment: all | positive | neutral | negative       (default all)
//   range:     last_7_days | last_30_days | last_90_days | last_1_year
//              (default last_30_days)
//   grouping:  daily | weekly | monthly                  (default daily)
//   mode:      count | percentage                        (default count)
//
// The period starts at the beginning of the day (days - 1) days ago, so
// "last 7 days" is exactly 7 daily buckets with today. A weekly or monthly
// bucket at the start of the period only holds the reviews inside the period.
// Buckets without reviews are returned with zeros.
const getPlaceSentimentAnalytics = async (
    { ownerId, query, now = new Date() },
    { Place: PlaceModel, ReviewSentiment: ReviewSentimentModel } = defaultModels
) => {
    // Cheap input checks first, before any database work.
    const options = parseSentimentQuery(query);
    const { placeId, sentiment, range, grouping, mode } = options;

    await assertPlaceBelongsToOwner(ownerId, placeId, PlaceModel);

    const days = SENTIMENT_TIME_RANGES[range];
    const toLocalDateValue = toLocalDate(now, SENTIMENT_TIME_ZONE);
    const fromLocalDate = shiftLocalDate(toLocalDateValue, -(days - 1));

    const rows = await countSentimentsPerBucket(
        { placeId, grouping, fromLocalDate, now, days },
        ReviewSentimentModel
    );

    const countsByBucket = groupRowsByBucket(rows);
    const statsOptions = { sentiment, mode };

    return {
        placeId,
        sentiment,
        range,
        grouping,
        mode,
        timeZone: SENTIMENT_TIME_ZONE,
        period: { from: fromLocalDate, to: toLocalDateValue },
        summary: buildSentimentStats(
            mergeCounts([...countsByBucket.values()]),
            statsOptions
        ),
        buckets: buildBucketKeys(
            fromLocalDate,
            toLocalDateValue,
            grouping
        ).map(bucket => ({
            bucket,
            ...buildSentimentStats(
                countsByBucket.get(bucket) ?? createEmptyCounts(),
                statsOptions
            )
        }))
    };
};

module.exports = {
    getPlaceSentimentAnalytics
};
