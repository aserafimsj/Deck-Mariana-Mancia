import { randomBytes, randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { GameAction } from "@/engine";
import { createAdminStore } from "@/server/admin-store";
import { act, createRoom, joinRoom, viewRoom, type Deps, type RoomResponse, type ServiceResult } from "@/server/game-service";
import { createPgStore } from "@/server/store";
import { ADMIN_URL, createTestDb, createUser, expectPgError, type TestDb } from "./helpers";

/**
 * O servidor em produção conecta com o usuário restrito "scragbadum_app" (sem acesso ao esquema auth,
 * como no Supabase). Este teste roda o jogo e o painel com esse usuário, para pegar qualquer consulta
 * que só funcionaria como superusuário.
 */

function data(r: ServiceResult): RoomResponse {
  if (!r.ok) throw new Error(`falhou: ${r.error.code} ${r.error.message}`);
  return r.data;
}

describe.skipIf(!ADMIN_URL)("usuário restrito do servidor (como em produção)", () => {
  let db: TestDb;
  let appPool: pg.Pool;
  let deps: Deps;
  const users: string[] = [];

  beforeAll(async () => {
    db = await createTestDb();
    await db.pool.query("alter role scragbadum_app login password 'senha-de-teste-local'");
    const url = new URL(ADMIN_URL!);
    url.username = "scragbadum_app";
    url.password = "senha-de-teste-local";
    url.pathname = `/${db.name}`;
    appPool = new pg.Pool({ connectionString: url.toString(), max: 3 });
    // Contas criadas "pelo Supabase" (superusuário), como acontece com o login anônimo.
    for (let i = 0; i < 3; i++) users.push(await createUser(db.pool));
    deps = { store: createPgStore(appPool), notify: async () => {}, now: () => Date.now(), randomBytes: (n) => new Uint8Array(randomBytes(n)) };
  });

  afterAll(async () => {
    await appPool?.end();
    await db?.drop();
  });

  it("não lê o esquema auth diretamente (igual ao Supabase)", async () => {
    await expectPgError(appPool.query("select id from auth.users limit 1"), /permission denied/);
  });

  it("joga uma rodada completa: criar, entrar, começar, responder, julgar, histórico", async () => {
    const [ana, beto, cris] = users as [string, string, string];
    const code = data(await createRoom(deps, ana, { nickname: "Ana" })).code;
    data(await joinRoom(deps, beto, code, { nickname: "Beto" }));
    data(await joinRoom(deps, cris, code, { nickname: "Cris" }));
    const send = (u: string, a: GameAction) => act(deps, u, code, a, randomUUID());
    let v = data(await send(ana, { type: "START_GAME" })).view;
    const judge = v.round!.judgeId;
    for (const u of [ana, beto, cris].filter((x) => x !== judge)) {
      const me = data(await viewRoom(deps, u, code)).view;
      v = data(await send(u, { type: "SUBMIT", cardIds: me.you!.hand.slice(0, me.round!.blackCard.pick).map((c) => c.id) })).view;
    }
    for (let i = 0; i < 2; i++) data(await send(judge, { type: "REVEAL_NEXT" }));
    v = data(await send(judge, { type: "PICK_WINNER", answerIndex: 0 })).view;
    expect(v.phase).toBe("round_result");
    const { rows } = await db.pool.query("select count(*)::int as n from public.rounds");
    expect(rows[0].n).toBe(1); // histórico gravado pelo usuário restrito
  });

  it("limite de requisições e limpeza de salas funcionam", async () => {
    const { rows } = await appPool.query("select public.hit_rate_limit('teste', 2, 60) as ok");
    expect(rows[0].ok).toBe(true);
    await appPool.query("select public.close_inactive_rooms()");
    await appPool.query("select public.purge_rate_limits()");
  });

  it("painel: cartas, estatísticas e equipe (e-mails via função segura)", async () => {
    const admin = createAdminStore(appPool);
    expect((await admin.listCards("white", {})).total).toBeGreaterThan(300);
    expect((await admin.stats()).roundsWeek).toBeGreaterThanOrEqual(1);
    const boss = await createUser(db.pool, { anonymous: false, role: "admin" });
    await db.pool.query("update auth.users set email = 'chefe@teste.local' where id = $1", [boss]);
    const other = await createUser(db.pool, { anonymous: false });
    await db.pool.query("update auth.users set email = 'nova@teste.local' where id = $1", [other]);
    await admin.grantRole("NOVA@teste.local", "editor");
    const staff = await admin.listStaff();
    expect(staff.map((s) => s.email).sort()).toEqual(["chefe@teste.local", "nova@teste.local"]);
    const { id } = await admin.createCard("white", { text: "Carta criada pelo usuário restrito.", humorLevel: 1, categorySlug: null, status: "active" }, boss);
    expect(id).toBeTruthy();
  });

  it("jogadores comuns não executam as funções da equipe", async () => {
    const client = await db.pool.connect();
    try {
      await client.query("begin; set local role authenticated");
      await expectPgError(client.query("select * from public.staff_members()"), /permission denied/);
    } finally {
      await client.query("rollback");
      client.release();
    }
  });
});
