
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

    const client = new InferenceClient(token);
    const contentType = req.headers.get("content-type") || "";

    // IMAGE TO VIDEO
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();

      const image = form.get("image");
      const prompt = String(form.get("prompt") || "").trim();

      if (!image || typeof image.arrayBuffer !== "function") {
        throw new Error("Please upload an image");
      }

      if (!image.type?.startsWith("image/")) {
        throw new Error("Invalid image format");
      }

      if (image.size > 5 * 1024 * 1024) {
        throw new Error("Image must be smaller than 5 MB");
      }

      if (!prompt) {
        throw new Error("Motion prompt required");
      }

      const imageBlob = new Blob(
        [await image.arrayBuffer()],
        { type: image.type }
      );

      const video = await client.imageToVideo({
        provider: "fal-ai",
        model: "Wan-AI/Wan2.2-I2V-A14B",
        inputs: imageBlob,
        parameters: {
          prompt: prompt
        }
      });

      return new Response(video, {
        headers: {
          "Content-Type": "video/mp4"
        }
      });
    }

    // OLD TEXT TO VIDEO
    const body = await req.json();
    const prompt = body.prompt?.trim();

    if (!prompt) {
      throw new Error("Video prompt required");
    }

    const video = await client.textToVideo({
      provider: "fal-ai",
      model: "Wan-AI/Wan2.2-TI2V-5B",
      inputs: prompt
    });

    return new Response(video, {
      headers: {
        "Content-Type": "video/mp4"
      }
    });

  } catch (error) {
    return new Response(
      JSON.stringify({
        error: String(error.message || "Video generation failed")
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
