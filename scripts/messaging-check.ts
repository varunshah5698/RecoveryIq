/**
 * Live-messaging diagnostics.
 *
 *   pnpm messaging:check          # validate configuration, send nothing
 *   pnpm messaging:check --send   # send one test email / WhatsApp template
 *
 * Reads credentials only from the environment. Never prints secret values.
 * Campaigns stay in sandbox mode until the sender domain / WhatsApp template
 * and opt-in process are confirmed.
 */
import "dotenv/config";

const shouldSend = process.argv.includes("--send");

const resendKey = process.env.RESEND_API_KEY;
const emailFrom = process.env.EMAIL_FROM;
const emailTo = process.env.EMAIL_TEST_TO;

const whatsappToken = process.env.WHATSAPP_TOKEN;
const whatsappPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
const whatsappTo = process.env.WHATSAPP_TEST_TO;
const whatsappTemplate = process.env.WHATSAPP_TEMPLATE_NAME;
const whatsappLanguage = process.env.WHATSAPP_TEMPLATE_LANG ?? "en";
const whatsappParams = (process.env.WHATSAPP_TEMPLATE_PARAMS ?? "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

function status(label: string, value: string | undefined) {
  console.log(`${value ? "✓" : "·"} ${label}: ${value ? "configured" : "missing"}`);
}

function emailReady() {
  return Boolean(resendKey && emailFrom && emailTo);
}

function whatsappReady() {
  return Boolean(whatsappToken && whatsappPhoneId && whatsappTo && whatsappTemplate);
}

async function sendEmail() {
  if (!resendKey || !emailFrom || !emailTo) {
    console.log("Email skipped — set RESEND_API_KEY, EMAIL_FROM and EMAIL_TEST_TO.");
    return false;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: emailFrom,
      to: [emailTo],
      subject: "RecoverIQ messaging check",
      html: "<p>This is a test from RecoverIQ. If you received it, Resend is configured correctly.</p>",
    }),
  });
  const payload = (await response.json().catch(() => null)) as { id?: string; message?: string } | null;

  if (!response.ok) {
    console.error(`Email failed (${response.status}): ${payload?.message ?? "unknown error"}`);
    return false;
  }
  console.log(`Email sent to ${emailTo} (id ${payload?.id ?? "unknown"}).`);
  return true;
}

async function sendWhatsApp() {
  if (!whatsappToken || !whatsappPhoneId || !whatsappTo || !whatsappTemplate) {
    console.log(
      "WhatsApp skipped — set WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TEST_TO and WHATSAPP_TEMPLATE_NAME."
    );
    return false;
  }

  const body = {
    messaging_product: "whatsapp",
    to: whatsappTo.replace(/\D/g, ""),
    type: "template",
    template: {
      name: whatsappTemplate,
      language: { code: whatsappLanguage },
      ...(whatsappParams.length
        ? {
            components: [
              {
                type: "body",
                parameters: whatsappParams.map((text) => ({ type: "text", text })),
              },
            ],
          }
        : {}),
    },
  };

  const response = await fetch(`https://graph.facebook.com/v23.0/${whatsappPhoneId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${whatsappToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => null)) as
    | { messages?: { id?: string }[]; error?: { message?: string } }
    | null;

  if (!response.ok) {
    console.error(`WhatsApp failed (${response.status}): ${payload?.error?.message ?? "unknown error"}`);
    return false;
  }
  console.log(`WhatsApp template accepted (id ${payload?.messages?.[0]?.id ?? "unknown"}).`);
  return true;
}

async function main() {
  console.log("RecoverIQ live-messaging check");
  status("RESEND_API_KEY", resendKey);
  status("EMAIL_FROM", emailFrom);
  status("EMAIL_TEST_TO", emailTo);
  status("WHATSAPP_TOKEN", whatsappToken);
  status("WHATSAPP_PHONE_NUMBER_ID", whatsappPhoneId);
  status("WHATSAPP_TEST_TO", whatsappTo);
  status("WHATSAPP_TEMPLATE_NAME", whatsappTemplate);

  if (!shouldSend) {
    console.log("\nDry run. Add --send to deliver the configured test messages.");
    return;
  }

  let ok = true;
  if (emailReady()) ok = (await sendEmail()) && ok;
  else console.log("Email skipped (configuration incomplete).");

  if (whatsappReady()) ok = (await sendWhatsApp()) && ok;
  else console.log("WhatsApp skipped (configuration incomplete).");

  if (!emailReady() && !whatsappReady()) {
    console.log("Nothing was sent — no provider is fully configured.");
  } else if (!ok) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("Messaging check failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
