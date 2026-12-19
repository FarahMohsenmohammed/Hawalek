const {
    ANALYTICS_SECTIONS
} = require('../constants/analyticsExportConfig');

const NOT_AVAILABLE = 'N/A';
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

const buildReportTable = ({ place, generatedAt, filters, sections, data }) => {
    const rows = [
        ['Place', place.name],
        ['Place ID', place.id],
        ['Generated at (UTC)', toIsoString(generatedAt)],
        ['Included analytics', sections.join(', ')]
    ];

    if (data.kpis || data.visitTrends) {
        const hasRange = filters.range !== undefined;
        const rangeStart = data.kpis?.startDate ?? data.visitTrends?.hourlyPeriod.startDate;
        const rangeEnd = data.kpis?.endDate ?? data.visitTrends?.hourlyPeriod.endDate;

        rows.push(
            ['Time range (KPIs and visits)', filters.range ?? 'all_time'],
            ['Range start (UTC)', hasRange ? toIsoString(rangeStart) : NOT_AVAILABLE],
            ['Range end (UTC)', toIsoString(rangeEnd)]
        );
    }

    if (data.sentiment) {
        rows.push(
            ['Sentiment filter', filters.sentiment],
            ['Sentiment time range', filters.sentimentRange],
            ['Sentiment grouping', filters.grouping],
            ['Sentiment display mode', filters.mode],
            ['Sentiment period (Cairo time)', `${data.sentiment.period.from} to ${data.sentiment.period.to}`]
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

const buildVisitTrendTables = (placeTrends, visitTrends) => {
    const { weeklyGrowth } = placeTrends;
    const { currentPeriod, previousPeriod } = visitTrends.weeklyPeriods;

    return [
        {
            name: 'Hourly Visits',
            title: `Hourly visits (${visitTrends.timeZone} time)`,
            columns: ['Hour', 'Visits'],
            rows: placeTrends.hourlyVisits.map(({ hour, visits }) => [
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
// Only the sections that were collected (the unlocked ones) are included.
const buildAnalyticsExportTables = ({
    place,
    generatedAt,
    filters,
    sections,
    data
}) => {
    const tables = [
        buildReportTable({ place, generatedAt, filters, sections, data })
    ];

    if (sections.includes(ANALYTICS_SECTIONS.KPIS) && data.kpis) {
        tables.push(...buildKpiTables(data.kpis.place));
    }

    if (sections.includes(ANALYTICS_SECTIONS.VISIT_TRENDS) && data.visitTrends) {
        tables.push(
            ...buildVisitTrendTables(data.visitTrends.place, data.visitTrends)
        );
    }

    if (
        sections.includes(ANALYTICS_SECTIONS.USER_DISTRIBUTION) &&
        data.userDistribution
    ) {
        tables.push(...buildUserDistributionTables(data.userDistribution.place));
    }

    if (sections.includes(ANALYTICS_SECTIONS.SENTIMENT) && data.sentiment) {
        tables.push(...buildSentimentTables(data.sentiment));
    }

    return tables;
};

module.exports = buildAnalyticsExportTables;
