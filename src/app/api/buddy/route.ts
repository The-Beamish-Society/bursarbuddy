import { questionSchema } from "@/apartment/intents";
import { interpret } from "@/buddy/interpreter";

export async function POST(request: Request) {
  if (process.env.BUDDY_MODEL !== "1") return new Response(null, { status: 404 });
  const input = questionSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400 });
  try {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(8000)]);
    const match = await interpret(input.data.question, signal);
    return Response.json(match, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}
