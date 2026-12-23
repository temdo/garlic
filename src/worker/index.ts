import { handleEnquiry, type EnquiryEnv } from './enquiry.ts';

interface Env extends EnquiryEnv {
  ASSETS: Fetcher;
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/enquiry') return handleEnquiry(request, env);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
