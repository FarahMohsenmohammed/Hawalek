const Place = require('../models/Place');
const User = require('../models/User');
const PlaceInteraction = require('../models/PlaceInteraction');
const createHttpError = require('../utils/createHttpError');
const isObjectIdString = require('../utils/isObjectIdString');

const defaultModels = {
    Place,
    User,
    PlaceInteraction
};

// ==========================================
// DATA SOURCES
// ==========================================
// Users who interacted with a place -> PlaceInteraction (any event type).
//   They are grouped by (place, user), so a user who interacts with the same
//   place many times is counted only once for that place.
// User's registered home city        -> User.district -> District.cityName
// Place's registered city            -> Place.district -> District.cityName
// The user's current GPS location (User.location) is never used.
//
// A user without a home city is not counted in the city distribution or in
// the locals / visitors numbers. Such users are only shown in
// usersWithoutHomeCity.

const percentageOf = (count, total) =>
    total === 0 ? 0 : Math.round((count / total) * 1000) / 10;

// Cities are compared ignoring letter case and extra spaces, so
// "Beni Suef" and " beni  suef" are the same city.
const normalizeCityName = (cityName) =>
    cityName.trim().replace(/\s+/g, ' ').toLowerCase();

// The city name of a populated district, or null when it has none.
const readCityName = (district) => {
    const cityName = district?.cityName;

    return typeof cityName === 'string' && cityName.trim() !== ''
        ? cityName.trim()
        : null;
};

// The owner's places, or only the selected one. A place that does not exist
// and a place of another owner give the same answer, so ids of other owners'
// places cannot be discovered.
const findPlaces = async (ownerId, placeId, PlaceModel) => {
    const filter = { owner: ownerId };

    if (placeId !== undefined) {
        filter._id = placeId.toLowerCase();
    }

    const places = await PlaceModel.find(filter)
        .select('_id placeName district')
        .populate('district', 'cityName')
        .sort({ placeName: 1, _id: 1 })
        .lean();

    if (placeId !== undefined && places.length === 0) {
        throw createHttpError(
            'This place does not belong to your account.',
            403
        );
    }

    return places;
};

// One row for each (place, user) pair that has at least one interaction.
// Rows look like: { _id: { place, user } }
const findUniqueUsersPerPlace = (placeIds, PlaceInteractionModel) =>
    PlaceInteractionModel.aggregate([
        {
            $match: {
                place: { $in: placeIds }
            }
        },
        {
            $group: {
                _id: { place: '$place', user: '$user' }
            }
        }
    ]);

// Returns a Map: placeId (string) -> array of user ids (strings).
const groupUserIdsByPlace = (rows) => {
    const userIdsByPlace = new Map();

    rows.forEach(({ _id }) => {
        const placeKey = String(_id.place);

        if (!userIdsByPlace.has(placeKey)) {
            userIdsByPlace.set(placeKey, []);
        }

        userIdsByPlace.get(placeKey).push(String(_id.user));
    });

    return userIdsByPlace;
};

// Returns a Map: userId (string) -> home city name (null when the user has
// no home city). Only the district is read, never the GPS location.
const findHomeCityByUser = async (userIds, UserModel) => {
    if (userIds.length === 0) {
        return new Map();
    }

    const users = await UserModel.find({ _id: { $in: userIds } })
        .select('district')
        .populate('district', 'cityName')
        .lean();

    return new Map(
        users.map(user => [String(user._id), readCityName(user.district)])
    );
};

const buildCityDistribution = (usersByCity, usersWithHomeCity) =>
    [...usersByCity.entries()]
        .sort(
            ([firstKey, first], [secondKey, second]) =>
                second.users - first.users ||
                firstKey.localeCompare(secondKey)
        )
        .map(([, { city, users }]) => ({
            city,
            users,
            percentage: percentageOf(users, usersWithHomeCity)
        }));

const buildPlaceDistribution = (place, userIds, homeCityByUser) => {
    const placeCity = readCityName(place.district);
    const placeCityKey = placeCity === null ? null : normalizeCityName(placeCity);

    const usersByCity = new Map();
    let locals = 0;
    let visitors = 0;
    let usersWithoutHomeCity = 0;

    userIds.forEach(userId => {
        const homeCity = homeCityByUser.get(userId) ?? null;

        if (homeCity === null) {
            usersWithoutHomeCity += 1;
            return;
        }

        const cityKey = normalizeCityName(homeCity);
        const cityEntry = usersByCity.get(cityKey) ?? { city: homeCity, users: 0 };
        cityEntry.users += 1;
        usersByCity.set(cityKey, cityEntry);

        // A place without a city cannot be used to classify users.
        if (placeCityKey !== null) {
            if (cityKey === placeCityKey) {
                locals += 1;
            } else {
                visitors += 1;
            }
        }
    });

    const usersWithHomeCity = userIds.length - usersWithoutHomeCity;
    const classifiedUsers = locals + visitors;

    return {
        placeId: String(place._id),
        placeName: place.placeName,
        placeCity,
        uniqueUsers: userIds.length,
        usersWithoutHomeCity,
        cityDistribution: buildCityDistribution(usersByCity, usersWithHomeCity),
        localsAndVisitors: {
            locals: {
                users: locals,
                percentage: percentageOf(locals, classifiedUsers)
            },
            visitors: {
                users: visitors,
                percentage: percentageOf(visitors, classifiedUsers)
            }
        }
    };
};

// Where the audience of each place comes from.
// placeId (optional) returns only that place. It must belong to the owner.
// Percentages of locals and visitors are calculated against the users that
// were classified (locals + visitors). Percentages of cities are calculated
// against the users that have a home city.
const getOwnerPlacesUserDistribution = async (
    { ownerId, placeId },
    {
        Place: PlaceModel,
        User: UserModel,
        PlaceInteraction: PlaceInteractionModel
    } = defaultModels
) => {
    if (placeId !== undefined && !isObjectIdString(placeId)) {
        throw createHttpError('placeId must be a valid place id.', 422);
    }

    const places = await findPlaces(ownerId, placeId, PlaceModel);

    if (places.length === 0) {
        return { places: [] };
    }

    const rows = await findUniqueUsersPerPlace(
        places.map(place => place._id),
        PlaceInteractionModel
    );

    const userIdsByPlace = groupUserIdsByPlace(rows);
    const allUserIds = [...new Set(rows.map(({ _id }) => String(_id.user)))];
    const homeCityByUser = await findHomeCityByUser(allUserIds, UserModel);

    return {
        places: places.map(place =>
            buildPlaceDistribution(
                place,
                userIdsByPlace.get(String(place._id)) ?? [],
                homeCityByUser
            )
        )
    };
};

module.exports = {
    getOwnerPlacesUserDistribution
};