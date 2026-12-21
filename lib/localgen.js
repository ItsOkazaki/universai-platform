// Local AI generation engine — diffusers.js on WebGPU. Runs fully inside the
// project on the user's GPU: images, music and video. No external AI services.
// Heavy library is dynamically imported on user action (AGENTS.md rule).

export const MODELS = {
  image: [
    { id: "prism-ml/bonsai-image-ternary-4B-mlx-2bit", size: "3.9 GB", steps: 4, license: "Apache 2.0", commercial: true },
    { id: "prism-ml/bonsai-image-binary-4B-mlx-1bit", size: "", steps: 4, license: "Apache 2.0", commercial: true },
    { id: "carlofkl/DreamLite-mobile", size: "3.6 GB", steps: 4, license: "CC BY-NC 4.0", commercial: false },
  ],
  video: [
    { id: "Wan-AI/Wan2.1-T2V-1.3B-Diffusers", size: "6.7 GB", steps: 30, license: "Apache 2.0", commercial: true },
  ],
  music: [
    { id: "ACE-Music/acestep-v15-xl-turbo-diffusers", size: "10.8 GB", steps: 8, license: "MIT", commercial: true },
  ],
};

let lib = null;
async function D() {
  if (!lib) lib = await import("@huggingface/diffusers");
  return lib;
}

export async function supportsWebGPU() {
  try {
    if (typeof navigator === "undefined" || !navigator.gpu) return false;
    return !!(await navigator.gpu.requestAdapter());
  } catch { return false; }
}

export async function checkModel(id) {
  const { DiffusionPipeline } = await D();
  return DiffusionPipeline.checkAvailability(id);
}

export async function loadPipe(id, onProgress, { memorySaver = false, signal } = {}) {
  const { DiffusionPipeline } = await D();
  const pipe = await DiffusionPipeline.from_pretrained(id, {
    ...(memorySaver ? { device_map: "cpu" } : {}),
    ...(signal ? { signal } : {}),
    progress_callback: ({ component, loaded, total }) => {
      if (onProgress && loaded !== undefined && total) {
        onProgress({ component, pct: Math.round((100 * loaded) / total) });
      }
    },
  });
  if (memorySaver && pipe.enable_model_cpu_offload) {
    try { pipe.enable_model_cpu_offload(); } catch {}
  }
  return pipe;
}

function prog(onStep) {
  return (stage, step, total) => {
    if (stage === "denoise" && onStep) onStep(step, total);
  };
}

export async function genImage(pipe, { prompt, width, height, steps, seed, signal }, onStep) {
  const { Generator } = await D();
  const { images } = await pipe({
    prompt, width, height, num_inference_steps: steps,
    generator: new Generator().manual_seed(seed),
    ...(signal ? { signal } : {}),
    progress_callback: prog(onStep),
  });
  return await images[0].toBlob(); // PNG
}

export async function genVideo(pipe, { prompt, width, height, frames, steps, guidance, fast, seed, signal }, onStep) {
  const { Generator, export_to_video } = await D();
  if (fast && !pipe.__uvCausVid) {
    await pipe.load_lora_weights("Kijai/WanVideo_comfy"); // CausVid 4-step (non-commercial)
    pipe.__uvCausVid = true;
  }
  const out = await pipe({
    prompt, width, height, num_frames: frames, num_inference_steps: steps, guidance_scale: guidance,
    generator: new Generator().manual_seed(seed),
    ...(signal ? { signal } : {}),
    progress_callback: prog(onStep),
  });
  return await export_to_video(out.frames[0], undefined, 16); // MP4
}

export function genMusic(pipe, { prompt, lyrics, duration, bpm, keyscale, language, seed, signal }, onStep) {
  return (async () => {
    const { Generator } = await D();
    const { audios } = await pipe({
      prompt,
      ...(lyrics ? { lyrics } : {}),
      audio_duration: duration,
      ...(bpm ? { bpm } : {}),
      ...(keyscale ? { keyscale } : {}),
      ...(language ? { vocal_language: language } : {}),
      generator: new Generator().manual_seed(seed),
      ...(signal ? { signal } : {}),
      progress_callback: prog(onStep),
    });
    return audios[0].toBlob(); // WAV (sync API, wrapped for a uniform promise)
  })();
}

export async function disposePipe(pipe) {
  try { if (pipe && pipe.dispose) await pipe.dispose(); } catch {}
}
