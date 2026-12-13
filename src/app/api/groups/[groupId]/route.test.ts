import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getSessionMock, findUniqueMock } = vi.hoisted(() => ({
  getSessionMock: vi.fn(),
  findUniqueMock: vi.fn(),
}));

vi.mock("@/lib/session", () => ({
  getSession: getSessionMock,
  unauthorized: () =>
    Response.json(
      { error: "Autenticação necessária." },
      { status: 401 },
    ),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    group: {
      findUnique: findUniqueMock,
    },
  },
}));

import { GET } from "./route";

const user = {
  id: "user-1",
  name: "Miguel",
  email: "miguel@exemplo.com",
};

function createRequest(groupId = "group-1") {
  return new NextRequest(`http://localhost:3000/api/groups/${groupId}`);
}

function createContext(groupId = "group-1") {
  return { params: Promise.resolve({ groupId }) };
}

function buildGroup(overrides: Record<string, unknown> = {}) {
  return {
    id: "group-1",
    name: "Grupo de Cálculo",
    description: "Estudos semanais",
    createdAt: new Date("2026-10-01T10:00:00.000Z"),
    status: "ACTIVE",
    visibility: "PRIVATE",
    creator: { id: "user-1", name: "Miguel" },
    leader: { id: "user-2", name: "Ana" },
    members: [
      {
        id: "member-2",
        userId: "user-2",
        joinedAt: new Date("2026-10-02T10:00:00.000Z"),
        user: { id: "user-2", name: "Ana" },
      },
    ],
    _count: { members: 1 },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  getSessionMock.mockResolvedValue({ user });
});

describe("GET /api/groups/[groupId]", () => {
  it("devolve 401 sem sessão", async () => {
    getSessionMock.mockResolvedValue(null);

    const response = await GET(createRequest(), createContext());

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Autenticação necessária.",
    });
    expect(findUniqueMock).not.toHaveBeenCalled();
  });

  it("devolve 400 quando groupId está vazio", async () => {
    const response = await GET(createRequest(" "), createContext("   "));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Identificador do grupo inválido.",
    });
    expect(findUniqueMock).not.toHaveBeenCalled();
  });

  it("devolve 404 quando o grupo não existe", async () => {
    findUniqueMock.mockResolvedValue(null);

    const response = await GET(createRequest(), createContext());

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Grupo não encontrado.",
    });
  });

  it("bloqueia com 404 ex-criador que não é mais membro de grupo privado", async () => {
    findUniqueMock.mockResolvedValue(
      buildGroup({
        visibility: "PRIVATE",
        creator: { id: user.id, name: user.name },
        leader: { id: "user-2", name: "Ana" },
        members: [
          {
            id: "member-2",
            userId: "user-2",
            joinedAt: new Date("2026-10-02T10:00:00.000Z"),
            user: { id: "user-2", name: "Ana" },
          },
        ],
      }),
    );

    const response = await GET(createRequest(), createContext());

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Grupo não encontrado.",
    });
  });

  it("bloqueia com 404 usuário que não é membro de grupo privado", async () => {
    findUniqueMock.mockResolvedValue(
      buildGroup({
        visibility: "PRIVATE",
        creator: { id: "user-2", name: "Ana" },
      }),
    );

    const response = await GET(createRequest(), createContext());

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Grupo não encontrado.",
    });
  });

  it("permite leitura de grupo privado para membro atual", async () => {
    findUniqueMock.mockResolvedValue(
      buildGroup({
        visibility: "PRIVATE",
        members: [
          {
            id: "member-1",
            userId: user.id,
            joinedAt: new Date("2026-10-01T10:00:00.000Z"),
            user: { id: user.id, name: user.name },
          },
        ],
      }),
    );

    const response = await GET(createRequest(), createContext());

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.id).toBe("group-1");
    expect(body.data.currentUserId).toBe(user.id);
    expect(body.data.members).toHaveLength(1);
  });

  it("permite leitura de grupo público para não-membro", async () => {
    findUniqueMock.mockResolvedValue(
      buildGroup({
        visibility: "PUBLIC",
        creator: { id: "user-2", name: "Ana" },
      }),
    );

    const response = await GET(createRequest(), createContext());

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.visibility).toBe("PUBLIC");
  });
});
