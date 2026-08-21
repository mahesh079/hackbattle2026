import fs from "fs";

import parseLogLine from "./parser.js";
import normalizeError from "./normalizer.js";
import generateFingerprint from "./fingerprint.js";

import {
    findErrorByFingerprint,
    updateExistingError,
    createErrorRecord,
    getExistingErrors
} from "./errorRepository.js";

import { createGitLabIssue } from "./gitlab.js";
import { findSimilarIssue } from "./gemini.js";

const LOG_FILE = "./app.log";

let lastPosition = 0;

/**
 * Keep track of the current end of the log file.
 * This prevents old logs from being processed
 * when the application starts.
 */
function initializePosition() {
    const stats = fs.statSync(LOG_FILE);

    lastPosition = stats.size;
}

/**
 * Process only newly appended log data.
 */
async function processNewLogs() {
    const stats = fs.statSync(LOG_FILE);

    // No new content
    if (stats.size <= lastPosition) {
        return;
    }

    const stream = fs.createReadStream(LOG_FILE, {
        start: lastPosition,
        end: stats.size - 1,
        encoding: "utf8"
    });

    let newContent = "";

    stream.on("data", (chunk) => {
        newContent += chunk;
    });

    stream.on("end", async () => {
        lastPosition = stats.size;

        const lines = newContent.split(/\r?\n/);

        for (const line of lines) {
            if (!line.trim()) {
                continue;
            }

            console.log("\nNew log:", line);

            // ---------------------------------------
            // PARSE LOG
            // ---------------------------------------

            const parsedLog = parseLogLine(line);

            if (!parsedLog) {
                console.log("Could not parse log");
                continue;
            }

            // We only care about ERROR logs
            if (parsedLog.level !== "ERROR") {
                continue;
            }

            console.log("🚨 ERROR DETECTED");

            // ---------------------------------------
            // NORMALIZE ERROR
            // ---------------------------------------

            const normalizedError = normalizeError(
                parsedLog.message
            );

            // ---------------------------------------
            // GENERATE FINGERPRINT
            // ---------------------------------------

            const fingerprint = generateFingerprint(
                normalizedError
            );

            console.log("Original:");
            console.log(parsedLog.message);

            console.log("Normalized:");
            console.log(normalizedError);

            console.log("Fingerprint:");
            console.log(fingerprint);

            try {

                // =======================================
                // STEP 1: EXACT FINGERPRINT MATCH
                // =======================================

                const existingError =
                    await findErrorByFingerprint(fingerprint);

                if (existingError) {

                    console.log(
                        "\n♻️ EXISTING ERROR FOUND"
                    );

                    console.log(
                        `GitLab Issue: #${existingError.gitlab_issue_iid}`
                    );

                    console.log(
                        `Previous occurrences: ${
                            existingError.occurrence_count
                        }`
                    );

                    await updateExistingError(
                        existingError.id
                    );

                    console.log(
                        `Occurrence count updated: ${
                            existingError.occurrence_count + 1
                        }`
                    );

                    // Don't call Gemini.
                    // Exact fingerprint already matched.
                    continue;
                }

                // =======================================
                // STEP 2: FINGERPRINT NOT FOUND
                // =======================================

                console.log(
                    "\n🆕 NEW FINGERPRINT"
                );

                console.log(
                    "Checking existing issues with Gemini..."
                );

                // ---------------------------------------
                // GET EXISTING OPEN ISSUES
                // ---------------------------------------

                const existingErrors =
                    await getExistingErrors();

                let similarIssue = null;

                // If there are existing issues,
                // ask Gemini to compare the new error.
                if (existingErrors.length > 0) {

                    similarIssue = await findSimilarIssue(
                        normalizedError,
                        existingErrors
                    );
                }

                // ---------------------------------------
                // GEMINI RESULT
                // ---------------------------------------

                if (similarIssue) {

                    console.log(
                        "\n🤖 Gemini result:"
                    );

                    console.log(
                        `Match: ${similarIssue.match}`
                    );

                    console.log(
                        `Similarity: ${
                            similarIssue.similarity
                        }%`
                    );

                    console.log(
                        `Issue ID: ${
                            similarIssue.issueId
                        }`
                    );
                }

                // =======================================
                // STEP 3: SIMILAR EXISTING ISSUE
                // =======================================

                if (
                    similarIssue &&
                    similarIssue.match === true &&
                    similarIssue.similarity >= 90
                ) {

                    const matchedIssue =
                        existingErrors.find(
                            issue =>
                                issue.id ===
                                similarIssue.issueId
                        );

                    // Safety check:
                    // Gemini must return a valid DB issue ID.
                    if (!matchedIssue) {

                        throw new Error(
                            `Gemini returned invalid issueId: ${similarIssue.issueId}`
                        );
                    }

                    console.log(
                        "\n🔗 SIMILAR EXISTING ISSUE FOUND"
                    );

                    console.log(
                        `GitLab Issue: #${matchedIssue.gitlab_issue_iid}`
                    );

                    console.log(
                        `Similarity: ${
                            similarIssue.similarity
                        }%`
                    );

                    console.log(
                        `URL: ${
                            matchedIssue.gitlab_issue_url
                        }`
                    );

                    // Treat this error as another
                    // occurrence of the existing issue.
                    await updateExistingError(
                        matchedIssue.id
                    );

                    console.log(
                        `Occurrence count updated: ${
                            matchedIssue.occurrence_count + 1
                        }`
                    );

                    // Don't create another GitLab issue.
                    continue;
                }

                // =======================================
                // STEP 4: NO SIMILAR ISSUE
                // =======================================

                console.log(
                    "\n🆕 No similar issue found"
                );

                console.log(
                    "Creating new GitLab issue..."
                );

                // ---------------------------------------
                // CREATE GITLAB ISSUE
                // ---------------------------------------

                const title =
                    `Automated Error: ${normalizedError}`;

                const description = `
## Automated Error

An error was automatically detected from application logs.

### Error

\`${normalizedError}\`

### First Occurrence

\`${parsedLog.timestamp}\`

### Fingerprint

\`${fingerprint}\`

### Original Log

\`\`\`
${line}
\`\`\`

### Detection

- Exact fingerprint match: No
- AI similarity check: ${
    similarIssue
        ? `${similarIssue.similarity}%`
        : "No existing issues"
}
- Automatically created: Yes

---

This issue was automatically created by the HackBattle error automation system.
                `.trim();

                const gitlabIssue =
                    await createGitLabIssue(
                        title,
                        description
                    );

                console.log(
                    "\n✅ GitLab issue created"
                );

                console.log(
                    `Issue: #${gitlabIssue.iid}`
                );

                console.log(
                    `URL: ${gitlabIssue.web_url}`
                );

                // ---------------------------------------
                // SAVE NEW ERROR TO MYSQL
                // ---------------------------------------

                await createErrorRecord({
                    fingerprint,
                    normalizedError,
                    gitlabIssue
                });

                console.log(
                    "✅ Error record saved to MySQL"
                );

            } catch (error) {

                console.error(
                    "\n❌ Error processing log:"
                );

                console.error(
                    error.message
                );
            }
        }
    });

    stream.on("error", (error) => {

        console.error(
            "Error reading log file:",
            error.message
        );
    });
}

/**
 * Start continuously watching the log file.
 */
function startWatcher() {

    initializePosition();

    console.log(
        `Watching: ${LOG_FILE}`
    );

    console.log(
        "Waiting for new logs...\n"
    );

    fs.watch(
        LOG_FILE,
        (eventType) => {

            if (eventType === "change") {
                processNewLogs();
            }
        }
    );
}

startWatcher();