import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const startup = await readFile(new URL("../startup-splash.js", import.meta.url), "utf8");
const serviceWorker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
const registration = await readFile(new URL("../open-access.js", import.meta.url), "utf8");

for (const required of [
  'id="cloudAuthForm"',
  'id="cloudEmail"',
  'id="cloudPassword"',
  'id="cloudSignup"',
  "cloudClient.auth.signUp({email,password"
]) {
  if (!html.includes(required)) throw new Error("Open registration markup or Supabase sign-up flow is missing: " + required);
}
const loader = startup.indexOf("open-access.js");
const earlyReturn = startup.indexOf("if (!splash) return;");
if (loader < 0 || (earlyReturn >= 0 && loader > earlyReturn)) {
  throw new Error("Open registration enhancement must load even if the startup splash is absent.");
}
for (const required of [
  "cloudPasswordConfirm",
  "confirmation.required = true",
  "passwordValue !== confirmation.value",
  "event.stopImmediatePropagation()",
  "email.checkValidity()",
  "originalSignupClick()",
  "resultMessage.includes('Registrierung gestartet')",
  "resetRegistrationMode();"
  "autocomplete = 'new-password'",
  "Nach der Registrierung erhältst du einen Bestätigungslink per E-Mail."
]) {
  if (!registration.includes(required)) throw new Error("Open registration validation is missing: " + required);
}
if (!serviceWorker.includes("'./open-access.js'")) {
  throw new Error("Open registration enhancement must be included in the offline app shell.");
}

console.log("Open registration flow and password-confirmation checks passed.");
