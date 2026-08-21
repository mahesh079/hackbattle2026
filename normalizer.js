function normalizeError(message) {
    let normalized = message;

    // Numeric IDs
    normalized = normalized.replace(/\b\d+\b/g, "<ID>");

    // UUIDs
    normalized = normalized.replace(
        /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi,
        "<UUID>"
    );

    // IP addresses
    normalized = normalized.replace(
        /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
        "<IP>"
    );

    // Email addresses
    normalized = normalized.replace(
        /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
        "<EMAIL>"
    );

    // Extra whitespace
    normalized = normalized.replace(/\s+/g, " ").trim();

    return normalized;
}

export default normalizeError;