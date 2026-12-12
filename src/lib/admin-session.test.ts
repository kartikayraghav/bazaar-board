import assert from "node:assert/strict"
import test from "node:test"
import { adminTokenValid, signAdminToken } from "./admin-session"
import { parseSiteSettings } from "./site-settings"

test("admin token accepts a current seal and rejects a tampered one", () => {
  const secret = "test-secret"
  const now = 1_700_000_000_000
  const token = signAdminToken(secret, now)
  assert.equal(adminTokenValid(token, secret, now + 1000), true)
  assert.equal(adminTokenValid(token, "other-secret", now + 1000), false)
  assert.equal(adminTokenValid(`${token}x`, secret, now + 1000), false)
  assert.equal(adminTokenValid(token, secret, now + 1000 * 60 * 60 * 24 * 15), false)
})

test("login setting defaults to required unless the file says otherwise", () => {
  assert.equal(parseSiteSettings('{"loginRequired":false}').loginRequired, false)
  assert.equal(parseSiteSettings('{"loginRequired":true}').loginRequired, true)
  assert.equal(parseSiteSettings("").loginRequired, true)
  assert.equal(parseSiteSettings("{}").loginRequired, true)
})
