import pool from "./db.js";

export async function findErrorByFingerprint(fingerprint) {
    const [rows] = await pool.query(
        `
        SELECT *
        FROM error_issues
        WHERE fingerprint = ?
        LIMIT 1
        `,
        [fingerprint]
    );

    return rows.length > 0 ? rows[0] : null;
}

export async function updateExistingError(id) {
    await pool.query(
        `
        UPDATE error_issues
        SET
            occurrence_count = occurrence_count + 1,
            last_seen_at = NOW()
        WHERE id = ?
        `,
        [id]
    );
}

export async function createErrorRecord({
    fingerprint,
    normalizedError,
    gitlabIssue
}) {
    const [result] = await pool.query(
        `
        INSERT INTO error_issues (
            fingerprint,
            normalized_error,
            gitlab_issue_id,
            gitlab_issue_iid,
            gitlab_issue_url
        )
        VALUES (?, ?, ?, ?, ?)
        `,
        [
            fingerprint,
            normalizedError,
            gitlabIssue.id,
            gitlabIssue.iid,
            gitlabIssue.web_url
        ]
    );

    return result.insertId;
}

export async function getExistingErrors() {
    const [rows] = await pool.query(
        `
        SELECT
            id,
            normalized_error,
            gitlab_issue_iid,
            gitlab_issue_url,
            occurrence_count,
            priority,
            status
        FROM error_issues
        WHERE status = 'OPEN'
        ORDER BY occurrence_count DESC
        `
    );

    return rows;
}