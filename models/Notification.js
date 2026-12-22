const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    title: {
      type: String,
      required: true,
    },

    body: {
      type: String,
      required: true,
    },

    type: {
      type: String,
      enum: [
        "review_reply",
        "review_liked",
        "reply_liked",
        "new_place",
        "system",
        "moderation",
        "order_update",
        "owner_message",
        "offer",
      ],
      required: true,
    },

    isRead: {
      type: Boolean,
      default: false,
    },
    // Set for type 'offer', so the app can open the offer from the notification.
    offer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Offer",
      default: null,
    },

    place: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Place",
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("Notification", notificationSchema);
