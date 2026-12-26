import { createServer } from "node:net";
import { once } from "node:events";
import assert from "node:assert/strict";
export async function testRouter({ get, post, packageId, password }) {
  let code,
    connected = false,
    disabled = false,
    profile = false;
  const server = createServer((socket) => {
    let buffer = Buffer.alloc(0),
      words = [];
    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      // All words in this fixture fit in one length byte.
      while (buffer.length && buffer.length > buffer[0]) {
        const len = buffer[0];
        if (len) words.push(buffer.subarray(1, len + 1).toString());
        buffer = buffer.subarray(1 + len);
        if (len) continue;
        const [path, ...params] = words;
        words = [];
        const tag = params.find((w) => w.startsWith(".tag="));
        function send(...row) {
          socket.write(
            Buffer.concat(
              [...row, tag]
                .map((w) =>
                  Buffer.concat([
                    Buffer.from([Buffer.byteLength(w)]),
                    Buffer.from(w),
                  ]),
                )
                .concat(Buffer.from([0])),
            ),
          );
        }
        if (path === "/login") assert(params.includes("=password=" + password));
        if (path === "/system/identity/print")
          send("!re", "=name=Uji RouterOS");
        if (path === "/system/resource/print")
          send(
            "!re",
            "=cpu-load=9",
            "=total-memory=100",
            "=free-memory=65",
            "=uptime=1h",
          );
        if (path === "/system/health/print")
          send("!re", "=name=voltage", "=value=11.2");
        if (path === "/ip/hotspot/user/profile/add")
          profile = params.includes("=rate-limit=2M/5M");
        if (path === "/ip/hotspot/user/add") {
          assert(params.includes("=limit-uptime=60m"));
          code = params.find((w) => w.startsWith("=name=")).slice(6);
          connected = true;
        }
        if (path === "/ip/hotspot/user/print" && code)
          send(
            "!re",
            "=.id=*8",
            "=name=" + code,
            "=limit-uptime=1h",
            "=uptime=10m",
          );
        if (path === "/ip/hotspot/active/print" && connected)
          send(
            "!re",
            "=.id=*7",
            "=user=" + code,
            "=address=10.1.1.1",
            "=mac-address=02:00:00:00:00:01",
            "=uptime=10m",
            "=session-time-left=50m",
          );
        if (path === "/ip/hotspot/active/remove" && params.includes("=.id=*7"))
          connected = false;
        if (path === "/ip/hotspot/user/disable" && params.includes("=.id=*8"))
          disabled = true;
        send("!done");
      }
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const { data: r } = await (
      await post("routers", {
        name: "MikroTik",
        adapterType: "mikrotik",
        host: "127.0.0.1",
        port: server.address().port,
        username: "local",
        password,
      })
    ).json();
    const path = "routers/" + r.id;
    assert.equal(
      (await (await post(path + "/test")).json()).data.identity,
      "Uji RouterOS",
    );
    assert.equal((await get(path + "/health")).status, "warning");
    const {
      data: [voucher],
    } = await (
      await post("vouchers/generate", { routerId: r.id, packageId, count: 1 })
    ).json();
    assert(profile && code === voucher.code);
    const [session] = await get(path + "/active-users");
    assert.equal(session.sessionTimeLeftSeconds, 3000);
    assert.equal((await get("vouchers?q=" + code))[0].status, "active");
    assert((await post(path + "/kick", { sessionId: session.sessionId })).ok());
    assert(!connected);
    assert((await post("vouchers/" + voucher.id + "/revoke")).ok());
    assert(disabled);
    console.log("RouterOS TCP lokal OK");
  } finally {
    server.close();
  }
}
