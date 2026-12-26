import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import {
  ChatPendingState,
  ChatTurnMessage,
  runGenieChat,
} from "@/lib/ai/genie-engine";

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateUser(
      request.headers.get("authorization")
    );

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Valid Bearer token required." },
        { status: 401 }
      );
    }

    let body: {
      message?: unknown;
      history?: unknown;
      pendingState?: unknown;
      stream?: unknown;
    };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const message =
      typeof body.message === "string" ? body.message.trim() : "";

    if (!message) {
      return NextResponse.json(
        { success: false, error: "Message is required" },
        { status: 400 }
      );
    }

    const history: ChatTurnMessage[] = Array.isArray(body.history)
      ? body.history
          .filter(
            (m): m is ChatTurnMessage =>
              Boolean(m) &&
              typeof m === "object" &&
              (m.role === "user" || m.role === "assistant") &&
              typeof m.content === "string"
          )
          .slice(-10)
      : [];

    const pendingState: ChatPendingState =
      body.pendingState &&
      typeof body.pendingState === "object" &&
      !Array.isArray(body.pendingState)
        ? (body.pendingState as ChatPendingState)
        : {};

    const result = await runGenieChat({
      user,
      message,
      history,
      pendingState,
    });

    const wantsStream =
      body.stream === true ||
      request.headers.get("accept")?.includes("text/event-stream");

    if (!wantsStream) {
      return NextResponse.json({
        success: true,
        ...result,
      });
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        for (const trace of result.traces) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: "trace", trace })}\n\n`
            )
          );
        }

        const words = result.reply.split(/(\s+)/);
        for (let i = 0; i < words.length; i += 4) {
          const chunk = words.slice(i, i + 4).join("");
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: "delta", delta: chunk })}\n\n`
            )
          );
        }

        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: "done", result })}\n\n`
          )
        );
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("Chat API error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to process Genie chat request" },
      { status: 500 }
    );
  }
}
