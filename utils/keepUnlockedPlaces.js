// Removes the places whose plan does not unlock the item from a result
// that has a places list.
const keepUnlockedPlaces = (result, unlockedPlaceIds) => ({
    ...result,
    places: result.places.filter(place => unlockedPlaceIds.has(place.placeId))
});

module.exports = keepUnlockedPlaces;
