
import { InferenceClient } from "@huggingface/inference";

export default async (req) => {
  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "POST method required" }),
      { status: 405 }
    );
  }

  try {
    const token = Netlify.env.get("HUGGINGFACE_TOKEN");

    if (!token) {
      throw new Error("Hugging Face token missing");
    }

    const body = await req.json();
    const prompt = body.prompt?.trim();

    if (!prompt) {
      return new Response(
        JSON.stringify({ error: "Video prompt required" }),
        { status: 400 }
      );
    }

    const client = new InferenceClient(token);

    const video = await client.textToVideo({
      provider: "fal-ai",
      model: "Wan-AI/Wan2.2-TI2V-5B",
      inputs: prompt
    });

    const bytes = Buffer.from(await video.arrayBuffer());

    return new Response(bytes, {
      headers: {
        "Content-Type": "video/mp4",
        "Content-Disposition": "attachment; filename=sheru-video.mp4"
      }
    });

  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error.message || "Video generation failed"
      }),
      { status: 500 }
    );
  }
};
