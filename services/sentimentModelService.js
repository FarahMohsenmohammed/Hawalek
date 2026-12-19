const axios = require('axios');
const { SENTIMENT_MODEL } = require('../constants/sentimentConfig');
const parseSentimentModelResponse = require('../utils/parseSentimentModelResponse');

// Classifies one review text with the pre-trained model (Arabic or English).
// Only the text is sent: the star rating never reaches the model.
// Returns { label, confidence, scores, modelName } or throws.
const classifySentiment = async (text) => {
    const headers = { 'Content-Type': 'application/json' };

    if (SENTIMENT_MODEL.token) {
        headers.Authorization = `Bearer ${SENTIMENT_MODEL.token}`;
    }

    const { data } = await axios.post(
        SENTIMENT_MODEL.url,
        {
            inputs: text.slice(0, SENTIMENT_MODEL.maxTextLength),
            options: { wait_for_model: true }
        },
        { headers, timeout: SENTIMENT_MODEL.timeoutMs }
    );

    return {
        ...parseSentimentModelResponse(data),
        modelName: SENTIMENT_MODEL.name
    };
};

module.exports = {
    classifySentiment
};
