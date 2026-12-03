type RequestContext = {
  request: Request;
  env: { MYACTIVITY_API: { fetch(request: Request): Promise<Response> } };
};

export function onRequest({ request, env }: RequestContext): Promise<Response> {
  return env.MYACTIVITY_API.fetch(request);
}
