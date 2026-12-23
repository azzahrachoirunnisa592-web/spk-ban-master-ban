const assert = require("node:assert/strict");
const { test } = require("node:test");
const proxy = require("../api/proxy.js");

function mockResponse() {
  return {
    headers: {},
    statusCode: 0,
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    end(body) {
      this.body = body;
    }
  };
}

test("proxy forwards API query, body, CSRF, session, and response cookie", async t => {
  const previousUrl = process.env.MASTER_BAN_PHP_API_URL;
  const previousFetch = global.fetch;
  t.after(() => {
    if (previousUrl === undefined) delete process.env.MASTER_BAN_PHP_API_URL;
    else process.env.MASTER_BAN_PHP_API_URL = previousUrl;
    global.fetch = previousFetch;
  });

  process.env.MASTER_BAN_PHP_API_URL = "https://api.example.test/api/index.php";
  let forwarded;
  global.fetch = async (url, options) => {
    forwarded = { url: String(url), options };
    return new Response('{"csrf":"token"}', {
      status: 200,
      headers: {
        "content-type": "application/json",
        "set-cookie": "MASTER_BAN_SESSION=session; Path=/; Secure"
      }
    });
  };

  const response = mockResponse();
  await proxy({
    method: "POST",
    url: "/api/proxy?route=login",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      cookie: "MASTER_BAN_SESSION=old",
      "x-csrf-token": "csrf"
    },
    body: { username: "test", password: "pass" }
  }, response);

  assert.equal(forwarded.url, "https://api.example.test/api/index.php?route=login");
  assert.equal(forwarded.options.headers.get("cookie"), "MASTER_BAN_SESSION=old");
  assert.equal(forwarded.options.headers.get("x-csrf-token"), "csrf");
  assert.equal(forwarded.options.body, '{"username":"test","password":"pass"}');
  assert.equal(response.statusCode, 200);
  assert.match(response.headers["set-cookie"].join(";"), /MASTER_BAN_SESSION=session/);
});

test("proxy forwards allowlisted controller routes and their query filters", async t => {
  const previousUrl = process.env.MASTER_BAN_PHP_API_URL;
  const previousFetch = global.fetch;
  t.after(() => {
    if (previousUrl === undefined) delete process.env.MASTER_BAN_PHP_API_URL;
    else process.env.MASTER_BAN_PHP_API_URL = previousUrl;
    global.fetch = previousFetch;
  });

  process.env.MASTER_BAN_PHP_API_URL = "https://api.example.test/api/index.php";
  let forwarded;
  global.fetch = async url => {
    forwarded = String(url);
    return new Response('{"products":[]}', { status: 200 });
  };

  const response = mockResponse();
  await proxy({
    method: "GET",
    url: "/api/proxy?controller=products&ring=12",
    headers: { accept: "application/json" }
  }, response);

  assert.equal(forwarded, "https://api.example.test/api/controllers/products.php?ring=12");
  assert.equal(response.statusCode, 200);

  const invalidResponse = mockResponse();
  await proxy({
    method: "GET",
    url: "/api/proxy?controller=database",
    headers: { accept: "application/json" }
  }, invalidResponse);
  assert.equal(invalidResponse.statusCode, 404);
});

test("proxy reports missing backend configuration", async t => {
  const previousUrl = process.env.MASTER_BAN_PHP_API_URL;
  t.after(() => {
    if (previousUrl === undefined) delete process.env.MASTER_BAN_PHP_API_URL;
    else process.env.MASTER_BAN_PHP_API_URL = previousUrl;
  });
  delete process.env.MASTER_BAN_PHP_API_URL;

  const response = mockResponse();
  await proxy({ method: "GET", url: "/api/proxy", headers: {} }, response);

  assert.equal(response.statusCode, 503);
  assert.equal(response.body.code, "BACKEND_NOT_CONFIGURED");
  assert.match(response.body.error, /belum dikonfigurasi/i);
});
