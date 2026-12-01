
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
    const story = body.story?.trim();

    if (!story) {
      throw new Error("Please provide a story");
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
              content: "You are a professional AI film director. Convert stories into 6 cinematic video scenes. For each scene provide Scene Number, Duration, Visual Description, Image Prompt, Video Prompt and Voiceover in Hindi. Keep characters visually consistent. Return clear readable output."
            },
            {
              role: "user",
              content: "Convert this story into 6 detailed video scenes:\n\n" + story
            }
          ],
          temperature: 0.7
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || "Scene generation failed");
    }

    const result = data.choices?.[0]?.message?.content;

    if (!result) {
      throw new Error("Empty AI response");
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
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json; charset=utf-8"
        }
      }
    );
  }
};
