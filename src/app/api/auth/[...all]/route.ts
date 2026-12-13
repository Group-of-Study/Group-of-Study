import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

const handler = toNextJsHandler(auth);

// A troca de e-mail está configurada com updateEmailWithoutVerification (ainda sem
// envio de e-mail) e depende da verificação da senha atual feita em changeEmailAction.
// Bloqueamos o endpoint HTTP direto para impedir troca de e-mail sem senha.
const BLOCKED_AUTH_PATHS = new Set(["/api/auth/change-email"]);

function isBlockedAuthPath(request: Request): boolean {
    const rawPathname = new URL(request.url).pathname;
    let decodedPathname = rawPathname;
    try {
        decodedPathname = decodeURIComponent(rawPathname);
    } catch {
        // Mantém o pathname bruto se houver sequência percent-encoded inválida.
    }
    const normalized = decodedPathname.replace(/\/{2,}/g, "/").replace(/\/+$/, "").toLowerCase();
    return BLOCKED_AUTH_PATHS.has(normalized);
}

function blockedAuthPathResponse(): Response {
    return Response.json(
        { error: "A troca de e-mail só pode ser feita pelas configurações da conta." },
        { status: 403 },
    );
}

export async function GET(request: Request) {
    if (isBlockedAuthPath(request)) {
        return blockedAuthPathResponse();
    }
    return handler.GET(request);
}

export async function POST(request: Request) {
    if (isBlockedAuthPath(request)) {
        return blockedAuthPathResponse();
    }
    return handler.POST(request);
}
