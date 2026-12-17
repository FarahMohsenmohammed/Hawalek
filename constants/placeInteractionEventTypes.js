const EVENT_TYPES = Object.freeze({
    PAGE_VIEW: 'page_view',
    RETURN_VISIT: 'return_visit',
    CALL_CLICK: 'call_click',

    DIRECTION_CLICK: 'direction_click',
    SOCIAL_MEDIA_OPEN: 'social_media_open'
});

// Events that the Explorer is allowed to send explicitly.
const CLIENT_EVENT_TYPES = Object.freeze([
    EVENT_TYPES.CALL_CLICK,
    EVENT_TYPES.DIRECTION_CLICK,
    EVENT_TYPES.SOCIAL_MEDIA_OPEN
]);

module.exports = {
    EVENT_TYPES,
    CLIENT_EVENT_TYPES
};