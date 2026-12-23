export interface EnquiryEnv {
  RESEND_API_KEY?: string;
  ENQUIRY_TO?: string;
  ENQUIRY_FROM?: string;
}

const FIELDS = {
  firstName: { label: 'First name', max: 100 },
  lastName: { label: 'Last name', max: 100 },
  phone: { label: 'Phone number', max: 40 },
  email: { label: 'Email', max: 254 },
  question: { label: 'Your question', max: 5000 },
} as const;

type Field = keyof typeof FIELDS;

const json = (status: number, body: object) => Response.json(body, { status });

export async function handleEnquiry(request: Request, env: EnquiryEnv): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
  }

  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) {
    return json(403, { error: 'Forbidden' });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(400, { error: 'Invalid form data' });
  }

  // Hidden field that people never see. Bots fill it in, so pretend that it worked.
  if (form.get('website')) return json(200, { ok: true });

  const values = {} as Record<Field, string>;
  for (const [name, { label, max }] of Object.entries(FIELDS) as [Field, { label: string; max: number }][]) {
    const raw = form.get(name);
    let value = typeof raw === 'string' ? raw.replace(/\r\n/g, '\n').trim() : '';
    // Only the question may hold line breaks: the name goes into the subject.
    if (name !== 'question') value = value.replace(/\s+/g, ' ');
    if (!value) return json(400, { error: `${label} is required` });
    if (value.length > max) return json(400, { error: `${label} is too long` });
    values[name] = value;
  }
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(values.email)) {
    return json(400, { error: 'Email is not valid' });
  }

  const { RESEND_API_KEY, ENQUIRY_TO, ENQUIRY_FROM } = env;
  if (!RESEND_API_KEY || !ENQUIRY_TO || !ENQUIRY_FROM) {
    console.error('Enquiry form is not configured: a Resend variable is missing');
    return json(500, { error: 'The form is not available right now' });
  }

  const text = (Object.keys(FIELDS) as Field[])
    .map((name) => `${FIELDS[name].label}: ${name === 'question' ? '\n' : ''}${values[name]}`)
    .join('\n');

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'User-Agent': 'garlic-website/1.0',
      },
      body: JSON.stringify({
        from: ENQUIRY_FROM,
        to: ENQUIRY_TO.split(',').map((address) => address.trim()),
        reply_to: values.email,
        subject: `G.A.R.L.I.C. enquiry from ${values.firstName} ${values.lastName}`,
        text,
      }),
    });
    if (response.ok) return json(200, { ok: true });
    console.error('Resend refused the enquiry', response.status, await response.text());
  } catch (error) {
    console.error('Resend request failed', error);
  }
  return json(502, { error: 'The message could not be sent' });
}
