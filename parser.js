function parseLogLine(line) {
    const match = line.match(
        /^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\s+(ERROR|WARN|INFO|DEBUG)\s+(.+)$/
    );

    if (!match) {
        return null;
    }

    const [, timestamp, level, message] = match;

    return {
        timestamp,
        level,
        message
    };
}

export default parseLogLine;