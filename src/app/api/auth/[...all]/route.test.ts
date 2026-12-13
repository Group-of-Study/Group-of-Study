import { beforeEach, describe, expect, it, vi } from "vitest";

const { getMock, postMock } = vi.hoisted(() => ({
    getMock: vi.fn(),
    postMock: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
    auth: {},
}));

vi.mock("better-auth/next-js", () => ({
    toNextJsHandler: () => ({
        GET: getMock,
        POST: postMock,
    }),
}));

import { GET, POST } from "./route";

beforeEach(() => {
    vi.clearAllMocks();
    getMock.mockResolvedValue(Response.json({ ok: true }, { status: 200 }));
    postMock.mockResolvedValue(Response.json({ ok: true }, { status: 200 }));
});

describe("Route Handler /api/auth/[...all]", () => {
    it("bloqueia POST direto para /api/auth/change-email com 403", async () => {
        const request = new Request("http://localhost:3000/api/auth/change-email", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ newEmail: "atacante@exemplo.com" }),
        });

        const response = await POST(request);

        expect(response.status).toBe(403);
        await expect(response.json()).resolves.toEqual({
            error: "A troca de e-mail só pode ser feita pelas configurações da conta.",
        });
        expect(postMock).not.toHaveBeenCalled();
    });

    it.each([
        "http://localhost:3000/api/auth/change-email/",
        "http://localhost:3000/api/auth//change-email",
        "http://localhost:3000/api/auth/CHANGE-EMAIL",
        "http://localhost:3000/api/auth/change%2Demail",
        "http://localhost:3000/api/auth/change-email?callbackURL=/dashboard",
    ])("bloqueia variações de caminho (%s) com 403", async (url) => {
        const response = await POST(new Request(url, { method: "POST" }));

        expect(response.status).toBe(403);
        expect(postMock).not.toHaveBeenCalled();
    });

    it("bloqueia GET direto para /api/auth/change-email com 403", async () => {
        const response = await GET(new Request("http://localhost:3000/api/auth/change-email"));

        expect(response.status).toBe(403);
        expect(getMock).not.toHaveBeenCalled();
    });

    it("encaminha outras rotas POST normalmente para o Better Auth", async () => {
        const request = new Request("http://localhost:3000/api/auth/sign-in/email", {
            method: "POST",
        });

        const response = await POST(request);

        expect(response.status).toBe(200);
        expect(postMock).toHaveBeenCalledWith(request);
    });

    it("encaminha outras rotas GET normalmente para o Better Auth", async () => {
        const request = new Request("http://localhost:3000/api/auth/get-session");

        const response = await GET(request);

        expect(response.status).toBe(200);
        expect(getMock).toHaveBeenCalledWith(request);
    });
});
