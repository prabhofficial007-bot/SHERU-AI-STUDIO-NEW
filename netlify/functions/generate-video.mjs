
const API_BASE = "https://api.magichour.ai";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8"
    }
  });
}

async function magicHourRequest(path, apiKey, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      ...(options.headers || {}),
      ...(options.body && !(options.body instanceof Uint8Array)
        ? { "Content-Type": "application/json" }
        : {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message ||
      data.error?.message ||
      data.error ||
      `Magic Hour API error: ${response.status}`
    );
  }

  return data;
}

export default async (req) => {
  try {
    const apiKey = Netlify.env.get("MAGIC_HOUR_API_KEY");

    if (!apiKey) {
      throw new Error("MAGIC_HOUR_API_KEY Netlify में नहीं मिली।");
    }

    const url = new URL(req.url);

    // VIDEO STATUS CHECK
    if (req.method === "GET") {
      const id = url.searchParams.get("id");

      if (!id) {
        return json({ error: "Video project ID missing" }, 400);
      }

      const data = await magicHourRequest(
        `/v1/video-projects/${encodeURIComponent(id)}`,
        apiKey
      );

      return json({
        id: data.id,
        status: data.status,
        videoUrl:
          data.status === "complete"
            ? data.downloads?.[0]?.url || data.download?.url || null
            : null,
        error: data.error?.message || null
      });
    }

    if (req.method !== "POST") {
      return json({ error: "POST method required" }, 405);
    }

    const contentType = req.headers.get("content-type") || "";

    // IMAGE TO VIDEO
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const image = form.get("image");
      const prompt = String(form.get("prompt") || "").trim();

      if (!image || typeof image.arrayBuffer !== "function") {
        throw new Error("कृपया एक फोटो अपलोड करें।");
      }

      if (!image.type?.startsWith("image/")) {
        throw new Error("सिर्फ image फाइल अपलोड करें।");
      }

      if (image.size > 5 * 1024 * 1024) {
        throw new Error("फोटो 5 MB से छोटी होनी चाहिए।");
      }

      if (!prompt) {
        throw new Error("Motion Prompt खाली है।");
      }

      const extensions = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp"
      };

      const extension = extensions[image.type];

      if (!extension) {
        throw new Error("केवल JPG, PNG या WEBP फोटो स्वीकार हैं।");
      }

      // 1. Request a secure upload URL
      const uploadData = await magicHourRequest(
        "/v1/files/upload-urls",
        apiKey,
        {
          method: "POST",
          body: JSON.stringify({
            items: [{
              type: "image",
              extension
            }]
          })
        }
      );

      const uploadItem = uploadData.items?.[0];

      if (!uploadItem?.upload_url || !uploadItem?.file_path) {
        throw new Error("Magic Hour से image upload URL नहीं मिला।");
      }

      // 2. Upload image
      const imageBytes = new Uint8Array(
        await image.arrayBuffer()
      );

      const uploadResponse = await fetch(uploadItem.upload_url, {
        method: "PUT",
        headers: {
          "Content-Type": image.type
        },
        body: imageBytes
      });

      if (!uploadResponse.ok) {
        throw new Error("फोटो Magic Hour पर upload नहीं हो पाई।");
      }

      // 3. Create Image-to-Video project
      const project = await magicHourRequest(
        "/v1/image-to-video",
        apiKey,
        {
          method: "POST",
          body: JSON.stringify({
            assets: {
              image_file_path: uploadItem.file_path
            },
            end_seconds: 5,
            model: "ltx-2.5",
            resolution: "480p",
            style: {
              prompt
            }
          })
        }
      );

      return json({
        success: true,
        id: project.id,
        status: "queued"
      });
    }

    // TEXT TO VIDEO
    const body = await req.json();
    const prompt = String(body.prompt || "").trim();

    if (!prompt) {
      throw new Error("Video Prompt खाली है।");
    }

    const project = await magicHourRequest(
      "/v1/text-to-video",
      apiKey,
      {
        method: "POST",
        body: JSON.stringify({
          end_seconds: 5,
          aspect_ratio: "16:9",
          style: {
            prompt
          },
          model: "ltx-2.5",
          resolution: "480p"
        })
      }
    );

    return json({
      success: true,
      id: project.id,
      status: "queued"
    });

  } catch (error) {
    return json({
      error: String(error.message || "Video generation failed")
    }, 500);
  }
};
