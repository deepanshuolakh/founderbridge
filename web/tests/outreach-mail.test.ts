import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer, type Socket } from "node:net";
import nodemailer from "nodemailer";
import type { SendAttempt } from "../src/generated/prisma/client";
import { readGmailConfig, sendingStatus } from "../src/lib/outreach/config";
import {
  classifyMailError,
  createGmailTransport,
  selfTestMessage,
} from "../src/lib/outreach/mail";

const config = { user: "test-inbox@gmail.com", password: "abcdefghijklmnop" };
const attempt = {
  id: "e0649952-09fd-4da0-a39e-e392dd6a677d",
  sender: config.user,
  recipient: config.user,
  subject: "[Proofr self-test] A reviewed introduction",
  body: "Hi Example Founder,\n\nMy project link is https://example.com.\nBcc: not-a-recipient@example.com\n\nBest regards,\nTest learner",
  messageId: "<proofr-e0649952-09fd-4da0-a39e-e392dd6a677d@gmail.com>",
} as SendAttempt;

test("Gmail configuration validates a single address and never exposes the password in readiness", () => {
  assert.deepEqual(
    readGmailConfig({
      GMAIL_USER: "  TEST-INBOX@gmail.com ",
      GMAIL_APP_PASSWORD: "abcd efgh ijkl mnop",
    }),
    config,
  );
  for (const user of [
    "Display Name <me@gmail.com>",
    "a@gmail.com,b@gmail.com",
    "a@gmail.com\nBcc: b@gmail.com",
  ])
    assert.throws(() =>
      readGmailConfig({
        GMAIL_USER: user,
        GMAIL_APP_PASSWORD: config.password,
      }),
    );
  assert.throws(() =>
    readGmailConfig({
      GMAIL_USER: config.user,
      GMAIL_APP_PASSWORD: "normal-password",
    }),
  );
  const ready = sendingStatus({
    GMAIL_USER: config.user,
    GMAIL_APP_PASSWORD: config.password,
  });
  assert.equal(ready.configured, true);
  assert.ok(!JSON.stringify(ready).includes(config.password));
  assert.equal(sendingStatus({}).configured, false);
});
test("production transport is pinned to Gmail TLS and disables content fetches and protocol logging", () => {
  const transport = createGmailTransport(config);
  const options = transport.options as {
    host: string;
    port: number;
    secure: boolean;
    tls: { rejectUnauthorized: boolean };
    disableFileAccess: boolean;
    disableUrlAccess: boolean;
    debug: boolean;
    maxRecipients: number;
  };
  assert.equal(options.host, "smtp.gmail.com");
  assert.equal(options.port, 465);
  assert.equal(options.secure, true);
  assert.equal(options.tls.rejectUnauthorized, true);
  assert.equal(options.disableFileAccess, true);
  assert.equal(options.disableUrlAccess, true);
  assert.equal(options.debug, false);
  assert.equal(options.maxRecipients, 1);
  transport.close();
});
test("MIME message and SMTP envelope have only the authenticated self address", async () => {
  const message = selfTestMessage(attempt, config);
  assert.deepEqual(message.envelope, { from: config.user, to: [config.user] });
  assert.equal("cc" in message, false);
  assert.equal("bcc" in message, false);
  assert.equal("html" in message, false);
  assert.equal("attachments" in message, false);
  const transport = nodemailer.createTransport({ jsonTransport: true });
  const result = await transport.sendMail(message),
    mime = JSON.parse(result.message);
  assert.equal(mime.to.length, 1);
  assert.equal(mime.to[0].address, config.user);
  assert.equal(mime.cc, undefined);
  assert.equal(mime.bcc, undefined);
  assert.equal(mime.text, attempt.body);
  assert.throws(
    () =>
      selfTestMessage({ ...attempt, recipient: "founder@example.com" }, config),
    /SELF_ONLY_POLICY/,
  );
});
test("SMTP rejection is distinct from ambiguous disconnects and raw provider errors are never returned", () => {
  assert.deepEqual(
    classifyMailError({ code: "EAUTH", response: "password and mailbox here" }),
    { status: "FAILED", errorCode: "AUTH_FAILED" },
  );
  assert.equal(classifyMailError({ responseCode: 550 }).status, "FAILED");
  assert.equal(classifyMailError({ code: "EDNS" }).status, "FAILED");
  for (const code of ["ETIMEDOUT", "ESOCKET", "ECONNRESET", "unexpected"])
    assert.deepEqual(classifyMailError({ code, response: "private content" }), {
      status: "UNKNOWN",
      errorCode: "DELIVERY_UNCERTAIN",
    });
});
test("real SMTP protocol round-trip delivers MIME only to the isolated loopback test inbox", async () => {
  const recipients: string[] = [],
    mails: string[] = [],
    sockets = new Set<Socket>();
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.setEncoding("utf8");
    socket.write("220 localhost test-only SMTP\r\n");
    let buffer = "",
      inData = false,
      lines: string[] = [];
    socket.on("data", (chunk) => {
      buffer += chunk;
      let end: number;
      while ((end = buffer.indexOf("\r\n")) >= 0) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (inData) {
          if (line === ".") {
            mails.push(lines.join("\r\n"));
            lines = [];
            inData = false;
            socket.write("250 2.0.0 accepted locally\r\n");
          } else lines.push(line.startsWith("..") ? line.slice(1) : line);
        } else if (/^EHLO|^HELO/.test(line))
          socket.write("250-localhost\r\n250 AUTH PLAIN\r\n");
        else if (line.startsWith("AUTH PLAIN"))
          socket.write("235 2.7.0 test auth accepted\r\n");
        else if (line.startsWith("MAIL FROM:")) socket.write("250 OK\r\n");
        else if (line.startsWith("RCPT TO:")) {
          recipients.push(line);
          socket.write("250 OK\r\n");
        } else if (line === "DATA") {
          inData = true;
          socket.write("354 End with a dot\r\n");
        } else if (line === "QUIT") socket.end("221 Goodbye\r\n");
        else socket.write("250 OK\r\n");
      }
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  // Only the disposable test SMTP server uses plaintext. Production is TLS-pinned above.
  const transport = nodemailer.createTransport({
    host: "127.0.0.1",
    port: address.port,
    secure: false,
    ignoreTLS: true,
    auth: { user: config.user, pass: config.password },
    connectionTimeout: 2000,
    socketTimeout: 2000,
  });
  try {
    const result = await transport.sendMail(selfTestMessage(attempt, config));
    assert.deepEqual(result.accepted, [config.user]);
    assert.equal(mails.length, 1);
    assert.deepEqual(recipients, [`RCPT TO:<${config.user}>`]);
    assert.match(mails[0], /^To: test-inbox@gmail.com$/m);
    assert.ok(!/^Bcc:/m.test(mails[0].split("\r\n\r\n")[0]));
    assert.match(mails[0], /not-a-recipient@example.com/);
  } finally {
    transport.close();
    for (const socket of sockets) socket.destroy();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
