/* Cloudflare Pages Function: POST /api/waitlist { email }
 * Forwards the signup to FormSubmit's ajax endpoint, which emails it to
 * the site owner. First-ever submission triggers a one-time activation
 * email from FormSubmit that the owner must confirm before mail flows.
 * Returns ok/failure honestly — never claims success it did not get.
 */

const OWNER_EMAIL = "fabulousgreg575@gmail.com";

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { "Content-Type": "application/json" },
  });
}

export async function onRequestPost(context) {
  let body;
  try {
    body = await context.request.json();
  } catch {
    return json({ ok: false, error: "Send JSON with an email." }, 400);
  }
  const email = String(body.email || "").trim().slice(0, 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ ok: false, error: "That email does not look right." }, 400);
  }

  try {
    const res = await fetch("https://formsubmit.co/ajax/" + OWNER_EMAIL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        email: email,
        _subject: "GridRank waitlist",
        _template: "table",
        message: "New GridRank waitlist signup: " + email,
      }),
    });
    const data = await res.json().catch(() => ({}));
    const success = res.ok && (data.success === true || data.success === "true");
    if (!success) {
      return json(
        { ok: false, error: "Waitlist service did not accept the signup." },
        502
      );
    }
    return json({ ok: true });
  } catch {
    return json({ ok: false, error: "Waitlist service unreachable." }, 502);
  }
}
