import crypto from "crypto";

function generateFingerprint(normalizedError) {
    return crypto
        .createHash("sha256")
        .update(normalizedError)
        .digest("hex");
}

export default generateFingerprint;