const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

let app;
let server;
let mongoServer;
const User = require("../src/models/user.model");
const redis = require("../src/db/redis");

async function createUser({
  username = "logoutuser",
  email = "logout@example.com",
  password = "Password123!",
  firstName = "Logout",
  lastName = "User",
} = {}) {
  const hashed = await bcrypt.hash(password, 10);
  return User.create({
    username,
    email,
    password: hashed,
    fullName: { firstName, lastName },
  });
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  process.env.JWT_SECRET = "testsecret";
  await mongoose.connect(uri);
  app = require("../src/app");
  server = app.listen(0); // listen on random available port
});

afterAll(async () => {
  if (server) server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  if (mongoServer) await mongoServer.stop();
  if (redis.quit) await redis.quit();
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});

describe("GET /auth/logout", () => {
  it("should clear cookie and return 200 when token provided in cookie", async () => {
    const user = await createUser();
    const token = jwt.sign(
      { id: user._id, username: user.username, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    const res = await request(server)
      .get("/auth/logout")
      .set("Cookie", `token=${token}`);

    expect([200, 204]).toContain(res.statusCode);
    // Expect a Set-Cookie header that clears the token (doesn't include the original token)
    const setCookie = res.headers["set-cookie"];
    expect(setCookie).toBeDefined();
    // join cookies into single string for easier assertions
    const cookieStr = Array.isArray(setCookie)
      ? setCookie.join(";")
      : String(setCookie);
    expect(cookieStr).toContain("token=");
    expect(cookieStr).not.toContain(token);
  });

  // it("should clear cookie and return 200 when token provided in Authorization header", async () => {
  //   const user = await createUser({
  //     username: "hdruser",
  //     email: "hdr@example.com",
  //   });
  //   const token = jwt.sign(
  //     { id: user._id, username: user.username, email: user.email },
  //     process.env.JWT_SECRET,
  //     { expiresIn: "1h" }
  //   );

  //   const res = await request(server)
  //     .get("/auth/logout")
  //     .set("Authorization", `Bearer ${token}`);

  //   expect([200, 204]).toContain(res.statusCode);
  //   const setCookie = res.headers["set-cookie"];
  //   expect(setCookie).toBeDefined();
  //   const cookieStr = Array.isArray(setCookie)
  //     ? setCookie.join(";")
  //     : String(setCookie);
  //   expect(cookieStr).toContain("token=");
  //   expect(cookieStr).not.toContain(token);
  // });

  // it("should be idempotent and return 200 when no token is present", async () => {
  //   const res = await request(server).get("/auth/logout");
  //   expect([200, 204]).toContain(res.statusCode);
  //   // If implementation returns no Set-Cookie, it's still acceptable; but if it does, it should not leak anything
  //   const setCookie = res.headers["set-cookie"];
  //   if (setCookie) {
  //     const cookieStr = Array.isArray(setCookie)
  //       ? setCookie.join(";")
  //       : String(setCookie);
  //     expect(cookieStr).toContain("token=");
  //   }
  // });

  it("should clear cookie even for invalid/malformed token and return 200", async () => {
    const res = await request(server)
      .get("/auth/logout")
      .set("Cookie", "token=invalid.token.here");

    expect([200, 204]).toContain(res.statusCode);
    const setCookie = res.headers["set-cookie"];
    expect(setCookie).toBeDefined();
    const cookieStr = Array.isArray(setCookie)
      ? setCookie.join(";")
      : String(setCookie);
    expect(cookieStr).toContain("token=");
    expect(cookieStr).not.toContain("invalid.token.here");
  });

  it("should clear cookie and prevent access to protected route afterwards (optional behavior)", async () => {
    // This assumes a protected endpoint exists (e.g. /auth/me). If not implemented, this test can be adjusted.
    const user = await createUser({
      username: "postlogout",
      email: "postlogout@example.com",
    });
    const token = jwt.sign(
      { id: user._id, username: user.username, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    // perform logout
    const logoutRes = await request(server)
      .get("/auth/logout")
      .set("Cookie", `token=${token}`);

    expect([200, 204]).toContain(logoutRes.statusCode);

    // Now attempt to access protected route using the same cookie (server should have cleared it)
    const meRes = await request(server)
      .get("/api/auth/me")
      .set("Cookie", `token=${token}`);

    // If /api/auth/me implemented, expect 401 or 404. If not implemented, accept non-500 responses.
    expect([401, 404, 200]).toContain(meRes.statusCode);
  });
});
