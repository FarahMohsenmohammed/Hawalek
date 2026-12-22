const {
    createOffer,
    publishOffer,
    getOwnerOffers,
    getActiveOffersOfPlace,
    getOfferById
} = require('../services/offerService');

// The owner always comes from the token (req.userId). The owner and the status
// of an offer are never read from the request body.

const handle = (action) => async (req, res, next) => {
    try {
        await action(req, res);
    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = err.name === 'ValidationError' ? 422 : 500;
        }

        next(err);
    }
};

// ==========================================
// CREATE OFFER (draft) - owner
// ==========================================

exports.createOffer = handle(async (req, res) => {
    const offer = await createOffer(req.userId, req.body);

    res.status(201).json({
        message: 'Offer created successfully. Publish it to make it visible to explorers.',
        offer
    });
});

// ==========================================
// PUBLISH OFFER - owner
// ==========================================

exports.publishOffer = handle(async (req, res) => {
    const offer = await publishOffer(req.userId, req.params.id);

    res.status(200).json({
        message: 'Offer published successfully',
        notificationsSent: offer.notificationsSent,
        offer
    });
});

// ==========================================
// MY OFFERS - owner
// ==========================================

exports.getMyOffers = handle(async (req, res) => {
    const offers = await getOwnerOffers(req.userId, {
        placeId: req.query.placeId,
        status: req.query.status
    });

    res.status(200).json({ count: offers.length, offers });
});

// ==========================================
// ACTIVE OFFERS OF A PLACE - any logged-in user
// ==========================================

exports.getPlaceOffers = handle(async (req, res) => {
    const offers = await getActiveOffersOfPlace(req.params.placeId);

    res.status(200).json({ count: offers.length, offers });
});

// ==========================================
// ONE OFFER - any logged-in user
// ==========================================

exports.getOffer = handle(async (req, res) => {
    const offer = await getOfferById(req.params.id, req.userId);

    res.status(200).json(offer);
});
