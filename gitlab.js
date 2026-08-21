import "dotenv/config";

const {
    GITLAB_URL = "http://localhost:8080",
    GITLAB_TOKEN,
    GITLAB_PROJECT_PATH = "putler/hackbattle"
} = process.env;

if (!GITLAB_TOKEN) {
    throw new Error("GITLAB_TOKEN is missing in .env");
}

const projectId = encodeURIComponent(GITLAB_PROJECT_PATH);

export async function createGitLabIssue(title, description) {
    const url = `${GITLAB_URL}/api/v4/projects/${projectId}/issues`;

    const body = new URLSearchParams({
        title,
        description,
        labels: "automated-error"
    });

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "PRIVATE-TOKEN": GITLAB_TOKEN,
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body
    });

    const responseText = await response.text();

    if (!response.ok) {
        throw new Error(
            `GitLab API returned ${response.status}: ${responseText}`
        );
    }

    return JSON.parse(responseText);
}