/* global __APP_VERSION__ */
// Set at build time from package.json ("0.1.0-beta").
export const VERSION = __APP_VERSION__;

// "0.1.0-beta" -> "Beta 0.1", "0.4.2-rc.1" -> "RC 0.4.2", "1.0.0" -> "1.0"
export function versionLabel(v = VERSION) {
  const [core, pre] = v.split("-");
  const [major, minor, patch] = core.split(".");
  const num = patch && patch !== "0" ? `${major}.${minor}.${patch}` : `${major}.${minor}`;
  if (!pre) return num;
  const stage = pre.split(".")[0];
  const name = stage === "rc" ? "RC" : stage.charAt(0).toUpperCase() + stage.slice(1);
  return `${name} ${num}`;
}
