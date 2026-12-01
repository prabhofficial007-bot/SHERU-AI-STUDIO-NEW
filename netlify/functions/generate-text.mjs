
export default async (req) => {
  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "POST method required" }),
      { status: 405 }
    );
  }

  try {
    const apiKey = Netlify.env.get("AGNES_API_KEY");

    if (!apiKey) {
      throw new Error("Agnes API key missing");
    }

    const body = await req.json();
    const prompt = body.prompt?.trim();
    const task = body.task || "AI Content Generator";

    if (!prompt) {
      return new Response(
        JSON.stringify({ error: "Prompt is required" }),
        { status: 400 }
      );
    }

    const response = await fetch(
      "https://apihub.agnes-ai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "agnes-2.5-flash",
          messages: [
            {
              role: "system",
              content: "You are Sheru AI Studio, a helpful AI assistant for YouTube creators. Generate high quality, creative and useful content."
            },
            {
              role: "user",
              content: "Task: " + task + "\n\n" + prompt
            }
          ],
          temperature: 0.7
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error?.message || "Agnes API request failed"
      );
    }

    const result = data.choices?.[0]?.message?.content;

    if (!result) {
      throw new Error("AI returned an empty response");
    }

    return new Response(
      JSON.stringify({ result }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8"
        }
      }
    );

  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error.message || "AI generation failed"
      }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json; charset=utf-8"
        }
      }
    );
  }
};
