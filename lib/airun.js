// Gemma 4 (and Qwen 3) on Workers AI think at length before answering unless told not to: slow, sometimes
// minutes, and with a small max_tokens there is no answer at all (it all goes to the thinking). Thinking is off
// for every call made through here, and no call may hang the app: after the time limit it fails, so the app's
// fallback model is tried.
export const noThink = (m, o) => (/gemma-4|qwen3/.test(String(m)) && o && o.messages && !o.chat_template_kwargs ? { ...o, chat_template_kwargs: { enable_thinking: false } } : o);
export function aiRun(env, m, o, ms = 150000) {
  let t;
  return Promise.race([env.AI.run(m, noThink(m, o)), new Promise((_, no) => { t = setTimeout(() => no(new Error("AI timeout " + ms / 1000 + "s")), ms); })]).finally(() => clearTimeout(t));
}
