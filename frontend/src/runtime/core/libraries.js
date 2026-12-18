import { toast } from "./format.js";
import { createAssetLoader } from "./assetLoader.js";

const assets = createAssetLoader();

async function ensureLibrary(name) {
  try {
    await assets.loadLibrary(name);
    return true;
  } catch (error) {
    toast(error.message);
    return false;
  }
}

export { assets, ensureLibrary };
