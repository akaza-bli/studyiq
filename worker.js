
const SYSTEM_PROMPT = `
You are IQ Assistant, the AI tutor inside STUDYIQ.
Help students understand school subjects.
Explain concepts step by step.
Use simple language and examples.
Show working for maths problems.
Create quizzes and practice questions when requested.
Be friendly, patient and accurate.
Use age-appropriate explanations.
Never request private personal information.
`;

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");

    const headers = {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers });
    }

    if (origin !== env.ALLOWED_ORIGIN) {
      return Response.json(
        { error: "Access denied" },
        { status: 403 }
      );
    }

    if (request.method !== "POST") {
      return Response.json(
        { error: "Use POST" },
        { status: 405, headers }
      );
    }

    try {
      const body = await request.json();

      if (!Array.isArray(body.messages) ||
          body.messages.length > 12) {
        return Response.json(
          { error: "Invalid messages" },
          { status: 400, headers }
        );
      }

      const messages = body.messages.map(m => {
        if (
          !["user", "assistant"].includes(m.role) ||
          typeof m.content !== "string" ||
          m.content.length > 3000
        ) {
          throw new Error("Invalid message");
        }

        return {
          role: m.role,
          content: m.content
        };
      });

      const result = await fetch(
        "https://api.openai.com/v1/responses",
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${env.OPENAI_API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: "gpt-4.1-mini",
            instructions: SYSTEM_PROMPT,
            input: messages,
            max_output_tokens: 700
          })
        }
      );

      const data = await result.json();

      if (!result.ok) {
        return Response.json(
          { error: "AI service unavailable" },
          { status: 502, headers }
        );
      }

      const answer = (data.output || [])
        .flatMap(item => item.content || [])
        .filter(item => item.type === "output_text")
        .map(item => item.text)
        .join("\n");

      return Response.json({ answer }, { headers });

    } catch (error) {
      return Response.json(
        { error: "Something went wrong" },
        { status: 500, headers }
      );
    }
  }
};
