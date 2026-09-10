const OCCASIONS = {
    "20-10": {
        name: "Ngày Phụ nữ Việt Nam",
        defaultRecipient: "test-recipient"
    },

    default: {
        name: "Special Occasion",
        defaultRecipient: "test-recipient"
    }
};

function getOccasionsConfig(key) {
    return OCCASIONS[key] || OCCASIONS.default;
}