const {
    ANALYTICS_ITEMS,
    PLACE_ANALYTICS_SECTIONS
} = require('../constants/analyticsItemsConfig');

const NOT_AVAILABLE = 'N/A';
const ALL_TIME = 'all_time';
const KPI_LABELS = Object.freeze([
    ['totalVisits', 'Total visits'],
    ['pageViews', 'Page views'],
    ['returnVisits', 'Return visits'],
    ['reviews', 'Reviews'],
    ['buttonClicks', 'Button clicks'],
    ['performance', 'Performance score (0-100)']
]);

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const toIsoString = (date) => (date ? new Date(date).toISOString() : NOT_AVAILABLE);

const formatHour = (hour) => `${String(hour).padStart(2, '0')}:00`;

// Every table is { name (sheet name, max 31 characters), title, columns, rows }.
// A table is one sheet in Excel and one block in CSV.

const buildReportTable = ({ place, generatedAt, filters, data }) => {
    const sections = PLACE_ANALYTICS_SECTIONS.filter(item => data[item]);

    const rows = [
        ['Place', place.name],
        ['Place ID', place.id],
        ['Generated at (UTC)', toIsoString(generatedAt)],
        ['Included analytics', sections.join(', ')]
    ];

    const kpis = data[ANALYTICS_ITEMS.KPIS];
    const visitTrends = data[ANALYTICS_ITEMS.VISIT_TRENDS];

    if (kpis || visitTrends) {
        const hasRange = filters.range !== ALL_TIME;
        const rangeStart = kpis?.startDate ?? visitTrends?.hourlyPeriod.startDate;
        const rangeEnd = kpis?.endDate ?? visitTrends?.hourlyPeriod.endDate;

        rows.push(
            ['Time range (KPIs and visits)', filters.range],
            ['Range start (UTC)', hasRange ? toIsoString(rangeStart) : NOT_AVAILABLE],
            ['Range end (UTC)', toIsoString(rangeEnd)]
        );
    }

    const sentiment = data[ANALYTICS_ITEMS.SENTIMENT];

    if (sentiment) {
        rows.push(
            ['Sentiment filter', filters.sentiment],
            ['Sentiment time range', filters.sentimentRange],
            ['Sentiment grouping', filters.grouping],
            ['Sentiment display mode', filters.mode],
            ['Sentiment period (Cairo time)', `${sentiment.period.from} to ${sentiment.period.to}`]
        );
    }

    return { name: 'Report', title: 'Report', columns: ['Field', 'Value'], rows };
};

const buildKpiTables = (kpis) => [
    {
        name: 'KPIs',
        title: 'KPIs',
        columns: ['Metric', 'Value'],
        rows: KPI_LABELS.map(([key, label]) => [label, kpis.kpis[key] ?? 0])
    }
];

const buildVisitTrendTables = (visitTrends) => {
    const { weeklyGrowth } = visitTrends;
    const { currentPeriod, previousPeriod } = visitTrends.weeklyPeriods;

    return [
        {
            name: 'Hourly Visits',
            title: `Hourly visits (${visitTrends.timeZone} time)`,
            columns: ['Hour', 'Visits'],
            rows: visitTrends.hourlyVisits.map(({ hour, visits }) => [
                formatHour(hour),
                visits
            ])
        },
        {
            name: 'Weekly Growth',
            title: 'Weekly growth',
            columns: ['Period', 'From (UTC)', 'To (UTC)', 'Visits'],
            rows: [
                [
                    'Previous 7 days',
                    toIsoString(previousPeriod.startDate),
                    toIsoString(previousPeriod.endDate),
                    weeklyGrowth.previousWeekVisits
                ],
                [
                    'Current 7 days',
                    toIsoString(currentPeriod.startDate),
                    toIsoString(currentPeriod.endDate),
                    weeklyGrowth.currentWeekVisits
                ],
                ['Growth (%)', '', '', weeklyGrowth.growthPercentage]
            ]
        }
    ];
};

const buildUserDistributionTables = (distribution) => [
    {
        name: 'Audience',
        title: 'Audience',
        columns: ['Metric', 'Value'],
        rows: [
            ['Place city', distribution.placeCity ?? NOT_AVAILABLE],
            ['Unique users', distribution.uniqueUsers],
            ['Users without home city', distribution.usersWithoutHomeCity]
        ]
    },
    {
        name: 'Users by City',
        title: 'Users by home city',
        columns: ['City', 'Users', 'Percentage (%)'],
        rows: distribution.cityDistribution.map(({ city, users, percentage }) => [
            city,
            users,
            percentage
        ])
    },
    {
        name: 'Locals vs Visitors',
        title: 'Locals vs visitors',
        columns: ['Type', 'Users', 'Percentage (%)'],
        rows: [
            [
                'Locals',
                distribution.localsAndVisitors.locals.users,
                distribution.localsAndVisitors.locals.percentage
            ],
            [
                'Visitors',
                distribution.localsAndVisitors.visitors.users,
                distribution.localsAndVisitors.visitors.percentage
            ]
        ]
    }
];

const buildSentimentTables = (sentiment) => {
    const unit = sentiment.mode === 'percentage' ? '%' : 'count';
    const labels = Object.keys(sentiment.summary.values);

    const toRow = (name, { total, values }) => [
        name,
        total,
        ...labels.map(label => values[label])
    ];

    return [
        {
            name: 'Sentiment',
            title: `Review sentiment (${sentiment.grouping}, ${sentiment.mode})`,
            columns: [
                'Period start',
                'Analysed reviews',
                ...labels.map(label => `${capitalize(label)} (${unit})`)
            ],
            rows: [
                ...sentiment.buckets.map(bucket => toRow(bucket.bucket, bucket)),
                toRow('Whole period', sentiment.summary)
            ]
        }
    ];
};

// Turns the analytics of ONE place into the tables of the export file.
// data holds only the unlocked items (see the place overview), so a locked
// item never gets a table.
const buildAnalyticsExportTables = ({ place, generatedAt, filters, data }) => {
    const tables = [buildReportTable({ place, generatedAt, filters, data })];

    if (data[ANALYTICS_ITEMS.KPIS]) {
        tables.push(...buildKpiTables(data[ANALYTICS_ITEMS.KPIS]));
    }

    if (data[ANALYTICS_ITEMS.VISIT_TRENDS]) {
        tables.push(...buildVisitTrendTables(data[ANALYTICS_ITEMS.VISIT_TRENDS]));
    }

    if (data[ANALYTICS_ITEMS.USER_DISTRIBUTION]) {
        tables.push(
            ...buildUserDistributionTables(data[ANALYTICS_ITEMS.USER_DISTRIBUTION])
        );
    }

    if (data[ANALYTICS_ITEMS.SENTIMENT]) {
        tables.push(...buildSentimentTables(data[ANALYTICS_ITEMS.SENTIMENT]));
    }

    return tables;
};

module.exports = buildAnalyticsExportTables;
