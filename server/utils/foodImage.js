const cloudinaryUrl = process.env.CLOUDINARY_URL?.trim();
if (cloudinaryUrl && !/^cloudinary:\/\//i.test(cloudinaryUrl)) {
  console.warn("Ignoring invalid CLOUDINARY_URL; food photos will be stored in the database.");
  delete process.env.CLOUDINARY_URL;
}

const { v2: cloudinary } = await import("cloudinary");

// Food photos are stored on Cloudinary when it is configured: the log keeps only the image URL.
// Configure with CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
// or with CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.
// Without it, photos are kept in the database as small data URLs, as before.

const FOLDER = process.env.CLOUDINARY_FOLDER || "calsnap/food";
const DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

let configured = null;
export function isCloudinaryConfigured() {
  if (configured !== null) return configured;
  const { CLOUDINARY_URL, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (CLOUDINARY_URL) {
    cloudinary.config(true); // the SDK reads CLOUDINARY_URL itself
  } else if (CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET) {
    cloudinary.config({
      cloud_name: CLOUDINARY_CLOUD_NAME,
      api_key: CLOUDINARY_API_KEY,
      api_secret: CLOUDINARY_API_SECRET,
    });
  }
  cloudinary.config({ secure: true });
  configured = Boolean(cloudinary.config().cloud_name && cloudinary.config().api_key && cloudinary.config().api_secret);
  return configured;
}

export const isDataUrl = (v) => typeof v === "string" && v.startsWith("data:");

// True for a URL of an image this server uploaded to its own Cloudinary account
export function isOwnCloudinaryUrl(v) {
  if (typeof v !== "string" || !isCloudinaryConfigured()) return false;
  return v.startsWith(`https://res.cloudinary.com/${cloudinary.config().cloud_name}/image/upload/`);
}

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

// Throws a 400 unless dataUrl is a JPEG, PNG or WebP data URL of a sensible size
export function checkImageDataUrl(dataUrl) {
  if (!DATA_URL_RE.test(dataUrl)) throw badRequest("Invalid image. Please use a JPEG, PNG or WebP photo.");
  const bytes = Math.floor((dataUrl.length - dataUrl.indexOf(",") - 1) * 0.75);
  if (bytes > MAX_IMAGE_BYTES) throw badRequest("Image is too large. Please use a smaller photo.");
}

// Uploads a data-URL photo for a user. Returns { url, publicId }.
export async function uploadFoodImage(dataUrl, userId) {
  checkImageDataUrl(dataUrl);
  const result = await cloudinary.uploader.upload(dataUrl, {
    folder: `${FOLDER}/${userId}`,
    resource_type: "image",
    // Keep stored photos small: at most 1080px on the long side, re-encoded at good quality
    transformation: [{ width: 1080, height: 1080, crop: "limit", quality: "auto:good", fetch_format: "auto" }],
  });
  return { url: result.secure_url, publicId: result.public_id };
}

// Best-effort removal: a failed delete must never fail the user's request
export async function deleteFoodImages(publicIds) {
  const ids = [...new Set((publicIds || []).filter(Boolean))];
  if (!ids.length || !isCloudinaryConfigured()) return;
  try {
    for (let i = 0; i < ids.length; i += 100) {
      await cloudinary.api.delete_resources(ids.slice(i, i + 100), { resource_type: "image" });
    }
  } catch (err) {
    console.warn(`Could not delete ${ids.length} Cloudinary image(s): ${err.message || err}`);
  }
}

// Removes every photo a user uploaded (their folder), used when an account is deleted
export async function deleteUserFoodImages(userId) {
  if (!isCloudinaryConfigured()) return;
  try {
    await cloudinary.api.delete_resources_by_prefix(`${FOLDER}/${userId}/`, { resource_type: "image" });
  } catch (err) {
    console.warn(`Could not delete Cloudinary images for user ${userId}: ${err.message || err}`);
  }
}
