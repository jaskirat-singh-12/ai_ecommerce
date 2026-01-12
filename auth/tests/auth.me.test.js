const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

let app;
let server;
let mongoServer;
const User = require("../src/models/user.model");

async function createUser({
  username = "testuser",
  email = "test@example.com",
  password = "Password123!",
  firstName = "Test",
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
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});

describe("GET /auth/me", () => {
  // it("should return authenticated user profile with valid token", async () => {
  //   const user = await createUser({
  //     username: "authuser",
  //     email: "auth@example.com",
  //   });
  //   const token = jwt.sign(
  //     {
  //       id: user._id,
  //       username: user.username,
  //       email: user.email,
  //       role: user.role,
  //     },
  //     process.env.JWT_SECRET,
  //     { expiresIn: "1h" }
  //   );

  //   const res = await request(app)
  //     .get("/auth/me")
  //     .set("Authorization", `Bearer ${token}`);

  //   expect(res.statusCode).toBe(200);
  //   expect(res.body).toHaveProperty("user");
  //   expect(res.body.user).toMatchObject({
  //     username: "authuser",
  //     email: "auth@example.com",
  //   });
  //   expect(res.body.user).not.toHaveProperty("password");
  // });

  // it("should return user profile from cookie if token is in cookie", async () => {
  //   const user = await createUser({
  //     username: "cookieuser",
  //     email: "cookie@example.com",
  //   });
  //   const token = jwt.sign(
  //     {
  //       id: user._id,
  //       username: user.username,
  //       email: user.email,
  //       role: user.role,
  //     },
  //     process.env.JWT_SECRET,
  //     { expiresIn: "1h" }
  //   );

  //   const res = await request(app)
  //     .get("/auth/me")
  //     .set("Cookie", `token=${token}`);

  //   expect(res.statusCode).toBe(200);
  //   expect(res.body.user).toMatchObject({ username: "cookieuser" });
  // });

  it("should return 401 when no token is provided", async () => {
    const res = await request(server).get("/auth/me");

    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty("message");
  });

  it("should return 401 when Bearer token is missing from Authorization header", async () => {
    const res = await request(server)
      .get("/auth/me")
      .set("Authorization", "InvalidFormat");

    expect(res.statusCode).toBe(401);
  });

  it("should return 401 with malformed/invalid token", async () => {
    const res = await request(server)
      .get("/auth/me")
      .set("Authorization", "Bearer invalid.token.here");

    expect(res.statusCode).toBe(401);
  });

  it("should return 401 with expired token", async () => {
    const user = await createUser({
      username: "expireduser",
      email: "expired@example.com",
    });
    const expiredToken = jwt.sign(
      { id: user._id, username: user.username, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "0s" }
    );

    // wait a bit to ensure token is expired
    await new Promise((resolve) => setTimeout(resolve, 100));

    const res = await request(server)
      .get("/auth/me")
      .set("Authorization", `Bearer ${expiredToken}`);

    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty("message");
  });

  it("should return 401 when token is signed with wrong secret", async () => {
    const user = await createUser();
    const wrongToken = jwt.sign(
      { id: user._id, username: user.username, email: user.email },
      "wrong-secret",
      { expiresIn: "1h" }
    );

    const res = await request(server)
      .get("/auth/me")
      .set("Authorization", `Bearer ${wrongToken}`);

    expect(res.statusCode).toBe(401);
  });

  it("should return 404 when user in token does not exist in DB", async () => {
    const fakeId = new mongoose.Types.ObjectId();
    const token = jwt.sign(
      {
        id: fakeId,
        username: "nonexistent",
        email: "none@example.com",
        role: "user",
      },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    const res = await request(server)
      .get("/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(res.statusCode).toBe(404);
    expect(res.body).toHaveProperty("message");
  });

  // it("should include user role in response", async () => {
  //   const user = await createUser({
  //     username: "roleuser",
  //     email: "role@example.com",
  //   });
  //   const token = jwt.sign(
  //     {
  //       id: user._id,
  //       username: user.username,
  //       email: user.email,
  //       role: user.role,
  //     },
  //     process.env.JWT_SECRET,
  //     { expiresIn: "1h" }
  //   );

  //   const res = await request(app)
  //     .get("/auth/me")
  //     .set("Authorization", `Bearer ${token}`);

  //   expect(res.statusCode).toBe(200);
  //   expect(res.body.user).toHaveProperty("role");
  //   expect(res.body.user.role).toBe("user");
  // });

  // it("should include fullName in response", async () => {
  //   const user = await createUser({ firstName: "John", lastName: "Doe" });
  //   const token = jwt.sign(
  //     {
  //       id: user._id,
  //       username: user.username,
  //       email: user.email,
  //       role: user.role,
  //     },
  //     process.env.JWT_SECRET,
  //     { expiresIn: "1h" }
  //   );

  //   const res = await request(app)
  //     .get("/auth/me")
  //     .set("Authorization", `Bearer ${token}`);

  //   expect(res.statusCode).toBe(200);
  //   expect(res.body.user).toHaveProperty("fullName");
  //   expect(res.body.user.fullName).toMatchObject({
  //     firstName: "John",
  //     lastName: "Doe",
  //   });
  // });

  // it("should not include password in response", async () => {
  //   const user = await createUser();
  //   const token = jwt.sign(
  //     {
  //       id: user._id,
  //       username: user.username,
  //       email: user.email,
  //       role: user.role,
  //     },
  //     process.env.JWT_SECRET,
  //     { expiresIn: "1h" }
  //   );

  //   const res = await request(app)
  //     .get("/auth/me")
  //     .set("Authorization", `Bearer ${token}`);

  //   expect(res.statusCode).toBe(200);
  //   expect(res.body.user).not.toHaveProperty("password");
  // });

  // it("should handle empty Authorization header gracefully", async () => {
  //   const res = await request(app).get("/auth/me").set("Authorization", "");

  //   expect(res.statusCode).toBe(401);
  // });

  // it("should prioritize Authorization header over cookie", async () => {
  //   const user1 = await createUser({
  //     username: "headeruser",
  //     email: "header@example.com",
  //   });
  //   const user2 = await createUser({
  //     username: "cookieuser2",
  //     email: "cookie2@example.com",
  //   });

  //   const headerToken = jwt.sign(
  //     {
  //       id: user1._id,
  //       username: user1.username,
  //       email: user1.email,
  //       role: user1.role,
  //     },
  //     process.env.JWT_SECRET,
  //     { expiresIn: "1h" }
  //   );

  //   const cookieToken = jwt.sign(
  //     {
  //       id: user2._id,
  //       username: user2.username,
  //       email: user2.email,
  //       role: user2.role,
  //     },
  //     process.env.JWT_SECRET,
  //     { expiresIn: "1h" }
  //   );

  //   const res = await request(app)
  //     .get("/auth/me")
  //     .set("Authorization", `Bearer ${headerToken}`)
  //     .set("Cookie", `token=${cookieToken}`);

  //   expect(res.statusCode).toBe(200);
  //   expect(res.body.user.username).toBe("headeruser");
  // });

  // it("should return 401 for token without required claims (id field)", async () => {
  //   const invalidToken = jwt.sign(
  //     { username: "nouser" },
  //     process.env.JWT_SECRET,
  //     { expiresIn: "1h" }
  //   );

  //   const res = await request(app)
  //     .get("/auth/me")
  //     .set("Authorization", `Bearer ${invalidToken}`);

  //   expect(res.statusCode).toBe(401);
  // });

  // it("should return 500 on unexpected server error", async () => {
  //   // This test assumes the endpoint tries to access something that causes an error
  //   // For now, we just verify 5xx is returned for server-side failures
  //   const user = await createUser();
  //   const token = jwt.sign(
  //     {
  //       id: user._id,
  //       username: user.username,
  //       email: user.email,
  //       role: user.role,
  //     },
  //     process.env.JWT_SECRET,
  //     { expiresIn: "1h" }
  //   );

  //   // Simulate a case where DB is disconnected (already connected, so this is just example)
  //   // In actual implementation, middleware should catch unexpected errors and return 500
  //   // For now just verify token structure works
  //   const res = await request(app)
  //     .get("/auth/me")
  //     .set("Authorization", `Bearer ${token}`);

  //   // Should be 200 if endpoint is implemented, or 404 if not
  //   // The point is: no unhandled exceptions
  //   expect([200, 404]).toContain(res.statusCode);
  // });
});
