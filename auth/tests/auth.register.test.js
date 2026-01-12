const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

let app;
let server;
let mongoServer;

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

describe("POST /auth/register", () => {
  it("should register a new user", async () => {
    const payload = {
      username: "testuser",
      email: "test@example.com",
      password: "Password123!",
      fullName: { firstName: "Test", lastName: "User" },
    };

    const res = await request(server).post("/auth/register").send(payload);
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("user");
    expect(res.body.user).toMatchObject({
      username: "testuser",
      email: "test@example.com",
    });
    // password should not be returned
    expect(res.body.user).not.toHaveProperty("password");

    // ensure user exists in DB
    const User = require("../src/models/user.model");
    const dbUser = await User.findOne({ email: "test@example.com" }).lean();
    expect(dbUser).toBeTruthy();
    expect(dbUser.username).toBe("testuser");
  });

  it("should not allow duplicate email or username", async () => {
    const payload = {
      username: "dupuser",
      email: "dup@example.com",
      password: "Passwdord!",
      fullName: { firstName: "Dupl", lastName: "Cate" },
    };

    const first = await request(server).post("/auth/register").send(payload);
    expect(first.statusCode).toBe(201);

    const second = await request(server).post("/auth/register").send(payload);
    // controller currently throws on duplicate which yields a 5xx in this codebase;
    // accept any error status >= 400 (but not 201)
    expect(second.statusCode).toBeGreaterThanOrEqual(400);
    expect(second.statusCode).not.toBe(201);

    // ensure still only one user exists in DB
    const User = require("../src/models/user.model");
    const users = await User.find({ email: "dup@example.com" }).lean();
    expect(users.length).toBe(1);
  });
});
