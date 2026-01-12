const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const bcrypt = require("bcryptjs");

let app;
let server;
let mongoServer;
const User = require("../src/models/user.model");

async function createUser({
  username = "loginuser",
  email = "login@example.com",
  password = "Password123!",
  firstName = "Login",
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

describe("POST /auth/login", () => {
  it("should login successfully with email and set cookie", async () => {
    await createUser();

    const res = await request(server)
      .post("/auth/login")
      .send({ email: "login@example.com", password: "Password123!" });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("user");
    expect(res.body.user).toMatchObject({
      username: "loginuser",
      email: "login@example.com",
    });
    expect(res.body.user).not.toHaveProperty("password");
    expect(res.headers["set-cookie"]).toBeDefined();
  });

  it("should login successfully with username", async () => {
    await createUser({ username: "byname", email: "byname@example.com" });

    const res = await request(server)
      .post("/auth/login")
      .send({ username: "byname", password: "Password123!" });
    expect(res.statusCode).toBe(200);
    expect(res.body.user.username).toBe("byname");
  });

  it("should return 400 when missing identifier or password", async () => {
    const res1 = await request(server)
      .post("/auth/login")
      .send({ password: "Password123!" });
    expect(res1.statusCode).toBe(400);

    const res2 = await request(server)
      .post("/auth/login")
      .send({ email: "login@example.com" });
    expect(res2.statusCode).toBe(400);
  });

  it("should return 404 when user does not exist", async () => {
    const res = await request(server)
      .post("/auth/login")
      .send({ username: "nope", password: "whatever" });
    expect(res.statusCode).toBe(404);
  });

  it("should return 401 for wrong password", async () => {
    await createUser({ username: "wrongpass", email: "wp@example.com" });
    const res = await request(server)
      .post("/auth/login")
      .send({ email: "wp@example.com", password: "BadPassword" });
    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty("message");
  });

  it("should not leak password in response for successful login", async () => {
    await createUser({ username: "secure", email: "secure@example.com" });
    const res = await request(server)
      .post("/auth/login")
      .send({ email: "secure@example.com", password: "Password123!" });
    expect(res.statusCode).toBe(200);
    expect(res.body.user).not.toHaveProperty("password");
  });
});
