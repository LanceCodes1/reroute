// VOICE_ARI_DISABLED=1: no voice controls, nothing spoken (not even the browser's voice), and the route returns 404.
export const voiceDisabled = (value: string | undefined = process.env.VOICE_ARI_DISABLED): boolean => value === "1";
