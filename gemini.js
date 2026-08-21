import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const MODEL = "gemini-3.5-flash";

export async function findSimilarIssue(
    newError,
    existingErrors
) {
    if (!existingErrors.length) {
        return {
            match: false,
            issueId: null,
            similarity: 0
        };
    }

    const existingIssues = existingErrors.map((issue) => ({
        id: issue.id,
        error: issue.normalized_error,
        gitlabIssueIid: issue.gitlab_issue_iid
    }));

    const prompt = `
You are an error deduplication system.

We have a NEW application error and a list of EXISTING OPEN issues.

Your job is to determine whether the new error represents the same underlying problem as one of the existing issues.

Do NOT compare dynamic values such as:
- user IDs
- order IDs
- transaction IDs
- timestamps
- UUIDs
- IP addresses

Focus on the underlying technical problem.

NEW ERROR:
${newError}

EXISTING ISSUES:
${JSON.stringify(existingIssues, null, 2)}

Return ONLY valid JSON in exactly this format:

{
  "match": true,
  "issueId": 123,
  "similarity": 95
}

OR:

{
  "match": false,
  "issueId": null,
  "similarity": 42
}

Rules:
- similarity must be an integer from 0 to 100.
- match must be true only when similarity is >= 90.
- issueId must be the database id of the matching issue.
- If no issue has similarity >= 90, match must be false and issueId must be null.
`;

    const response = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: {
            responseMimeType: "application/json"
        }
    });

    const text = response.text.trim();

    let result;

    try {
        result = JSON.parse(text);
    } catch (error) {
        throw new Error(
            `Gemini returned invalid JSON: ${text}`
        );
    }

    return result;
}